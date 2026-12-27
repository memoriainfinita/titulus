// One tab owns the project: the only one that saves it. Two tabs saving would
// each write the whole project over what the other one added.

interface Options {
  name: string
  // null where the browser has no Web Locks: every tab saves, as before.
  locks: Pick<LockManager, "request"> | null
  channel: Pick<BroadcastChannel, "postMessage" | "onmessage"> | null
  // The tab got the project. `first` when it got it at start, with nobody before.
  onOwned: (first: boolean) => void
  // Another tab has it.
  onOther: () => void
  // Asked by another tab for the project: save what is pending, then it goes.
  beforeRelease: () => Promise<void>
  // How long the owner has to answer before the project is taken from it.
  patienceMs?: number
}

export function createTabLock({ name, locks, channel, onOwned, onOther, beforeRelease, patienceMs = 1000 }: Options) {
  let release: (() => void) | null = null
  let queued: AbortController | null = null

  // Keeps the lock until `release` is called.
  const hold = (first: boolean) => {
    queued = null
    return new Promise<void>((resolve) => {
      release = () => { release = null; resolve() }
      onOwned(first)
    })
  }

  // Taken by another tab: the lock is gone without having released it.
  const lost = () => {
    if (!release) return
    release = null
    onOther()
    queue()
  }

  // Wait for the owner to close, or to let go.
  const queue = () => {
    const controller = new AbortController()
    queued = controller
    locks!.request(name, { signal: controller.signal }, () => hold(false)).catch(() => {
      if (!controller.signal.aborted) lost()
    })
  }

  if (channel) {
    channel.onmessage = async (e: MessageEvent) => {
      if (e.data !== "release" || !release) return
      await beforeRelease()
      if (!release) return
      release()
      onOther()
      queue()
    }
  }

  return {
    start() {
      if (!locks) return onOwned(true)
      locks
        .request(name, { ifAvailable: true }, (lock) => {
          if (lock) return hold(true)
          onOther()
          queue()
        })
        .catch(lost)
    },
    // Bring the project to this tab.
    takeOver() {
      if (release || !locks) return
      channel?.postMessage("release")
      setTimeout(() => {
        if (release) return
        queued?.abort()
        locks.request(name, { steal: true }, () => hold(false)).catch(lost)
      }, patienceMs)
    },
  }
}
