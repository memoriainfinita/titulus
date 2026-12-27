import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { createTabLock } from "./tabLock"

// The part of the Web Locks API the app uses, for one lock name.
function fakeLocks() {
  type Request = { grant: () => void; signal?: AbortSignal }
  let holder: { reject: (e: Error) => void } | null = null
  const queue: Request[] = []
  const next = () => {
    if (holder) return
    queue.shift()?.grant()
  }
  const request = (_name: string, options: LockOptions, cb: (lock: Lock | null) => unknown) =>
    new Promise<unknown>((resolve, reject) => {
      const grant = () => {
        const me = { reject }
        holder = me
        Promise.resolve(cb({} as Lock)).then((v) => {
          if (holder === me) holder = null
          resolve(v)
          next()
        })
      }
      if (options.ifAvailable && holder) return resolve(cb(null))
      if (options.steal) {
        holder?.reject(new Error("AbortError"))
        holder = null
        return grant()
      }
      const entry: Request = { grant }
      options.signal?.addEventListener("abort", () => {
        const i = queue.indexOf(entry)
        if (i >= 0) { queue.splice(i, 1); reject(new Error("AbortError")) }
      })
      queue.push(entry)
      next()
    })
  return { request } as unknown as Pick<LockManager, "request">
}

function fakeChannels() {
  const all: { postMessage: (d: unknown) => void; onmessage: ((e: MessageEvent) => unknown) | null }[] = []
  return () => {
    const channel = {
      onmessage: null as ((e: MessageEvent) => unknown) | null,
      postMessage: (data: unknown) => all.forEach((c) => { if (c !== channel) void c.onmessage?.({ data } as MessageEvent) }),
    }
    all.push(channel)
    return channel as unknown as BroadcastChannel
  }
}

describe("createTabLock", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  function tabs(n: number) {
    const locks = fakeLocks()
    const channel = fakeChannels()
    return Array.from({ length: n }, () => {
      const log: string[] = []
      const lock = createTabLock({
        name: "p", locks, channel: channel(),
        onOwned: (first) => { log.push(first ? "first" : "owned") },
        onOther: () => { log.push("other") },
        beforeRelease: async () => { log.push("flush") },
      })
      return { log, lock }
    })
  }

  it("the second tab is told that another one has the project", async () => {
    const [a, b] = tabs(2)
    a.lock.start()
    b.lock.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(a.log).toEqual(["first"])
    expect(b.log).toEqual(["other"])
  })

  it("taking over makes the owner save first, and is not taken twice", async () => {
    const [a, b] = tabs(2)
    a.lock.start()
    b.lock.start()
    b.lock.takeOver()
    await vi.advanceTimersByTimeAsync(5000)
    expect(a.log).toEqual(["first", "flush", "other"])
    expect(b.log).toEqual(["other", "owned"])
    a.lock.takeOver()
    await vi.advanceTimersByTimeAsync(5000)
    expect(b.log).toEqual(["other", "owned", "flush", "other"])
    expect(a.log).toEqual(["first", "flush", "other", "owned"])
  })

  it("with a third tab in line, the one that asked gets it", async () => {
    const [a, b, c] = tabs(3)
    a.lock.start()
    b.lock.start()
    c.lock.start()
    c.lock.takeOver()
    await vi.advanceTimersByTimeAsync(5000)
    expect(c.log.at(-1)).toBe("owned")
    expect(a.log.at(-1)).toBe("other")
    expect(b.log.at(-1)).toBe("other")
  })

  it("without Web Locks every tab saves", () => {
    const onOwned = vi.fn()
    createTabLock({ name: "p", locks: null, channel: null, onOwned, onOther: vi.fn(), beforeRelease: async () => {} }).start()
    expect(onOwned).toHaveBeenCalledWith(true)
  })
})
