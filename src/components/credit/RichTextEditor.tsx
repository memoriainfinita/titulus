"use client"

import * as React from "react"
import { useEditor, EditorContent } from "@tiptap/react"
import { Fragment, Slice } from "@tiptap/pm/model"
import { TextSelection } from "@tiptap/pm/state"
import type { EditorView } from "@tiptap/pm/view"
import Document from "@tiptap/extension-document"
import Paragraph from "@tiptap/extension-paragraph"
import Text from "@tiptap/extension-text"
import Bold from "@tiptap/extension-bold"
import Italic from "@tiptap/extension-italic"
import { TextStyleKit } from "@tiptap/extension-text-style"
import { Bold as BoldIcon, Italic as ItalicIcon, RemoveFormatting } from "lucide-react"
import { Rich } from "@/lib/credit/types"
import { LINE_BREAK } from "@/lib/credit/rich"
import { richToTiptap, tiptapToRich, TiptapDoc } from "@/lib/credit/tiptapRich"
import { useCreditStore } from "@/lib/credit/store"
import { useMessages } from "@/lib/i18n"
import { ColorSwatch } from "./ColorField"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

// Text from outside goes in plain, each line as a line of the credit, with the
// format of the place where it lands.
function insertPlainText(view: EditorView, text: string) {
  const { state } = view
  const marks = state.storedMarks ?? state.selection.$from.marks()
  const paragraphs = text.split(LINE_BREAK).map((line) =>
    state.schema.nodes.paragraph.create(null, line ? state.schema.text(line, marks) : null),
  )
  view.dispatch(state.tr.replaceSelection(new Slice(Fragment.from(paragraphs), 1, 1)).scrollIntoView())
}

export function RichTextEditor({
  itemId,
  rich,
  onChange,
}: {
  itemId: string
  rich: Rich
  onChange: (rich: Rich) => void
}) {
  const m = useMessages()
  const fonts = useCreditStore((s) => s.fonts)
  // Track selection-dependent toolbar state via a render tick.
  const [, setTick] = React.useState(0)
  // The editor is made once: it calls the change handler of the item shown now.
  const onChangeRef = React.useRef(onChange)
  React.useLayoutEffect(() => { onChangeRef.current = onChange }, [onChange])
  // What the editor holds, as sent to the store.
  const shownRef = React.useRef({ itemId, rich })

  // No undo of its own: the project's history covers the text too, and this
  // editor goes from one item to the next.
  const editor = useEditor({
    immediatelyRender: false, // SSR-safe (Next.js)
    extensions: [
      Document,
      Paragraph,
      Text,
      Bold,
      Italic,
      TextStyleKit.configure({ backgroundColor: false, lineHeight: false }),
    ],
    content: richToTiptap(rich) as object,
    editorProps: {
      attributes: {
        class: "min-h-20 rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        role: "textbox",
        "aria-multiline": "true",
      },
      // External HTML formatting never enters the model.
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData("text/plain")
        if (text) insertPlainText(view, text)
        return true
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false
        event.preventDefault()
        const text = event.dataTransfer?.getData("text/plain")
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })
        if (!text || !at) return true
        view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(at.pos))))
        insertPlainText(view, text)
        return true
      },
    },
    onUpdate: ({ editor }) => {
      const next = tiptapToRich(editor.getJSON() as TiptapDoc)
      shownRef.current = { ...shownRef.current, rich: next }
      onChangeRef.current(next)
    },
    onSelectionUpdate: () => setTick((t) => t + 1),
    onTransaction: () => setTick((t) => t + 1),
  })

  React.useEffect(() => {
    editor?.view.dom.setAttribute("aria-label", m.creditText)
  }, [editor, m])

  // Another item, or the same one changed from outside (undo, redo). What comes
  // back from typing is what the editor already has.
  React.useEffect(() => {
    if (!editor) return
    const shown = shownRef.current
    if (shown.itemId === itemId && (shown.rich === rich || JSON.stringify(shown.rich) === JSON.stringify(rich))) return
    const { from } = editor.state.selection
    editor.commands.setContent(richToTiptap(rich) as object, { emitUpdate: false })
    // Undoing keeps the caret where it was, as far as the text allows.
    if (shown.itemId === itemId) editor.commands.setTextSelection(Math.min(from, editor.state.doc.content.size - 1))
    shownRef.current = { itemId, rich }
  }, [itemId, rich, editor])

  if (!editor) return null

  const attrs = editor.getAttributes("textStyle") as { fontFamily?: string; fontSize?: string; color?: string }
  const currentFamily = attrs.fontFamily ?? "__global"
  const currentSize = attrs.fontSize ? String(parseFloat(attrs.fontSize)) : ""
  const currentColor = attrs.color ?? ""

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1 flex-wrap">
        <Select
          value={currentFamily}
          onValueChange={(v) => {
            if (v === "__global") editor.chain().focus().unsetFontFamily().run()
            else editor.chain().focus().setFontFamily(v).run()
          }}
        >
          <SelectTrigger className="h-7 text-xs w-32" aria-label={m.font}><SelectValue placeholder={m.font} /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__global">{m.globalOption}</SelectItem>
            {fonts.map((f) => (
              <SelectItem key={f.id} value={f.family}>{f.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="number" min={1} step={1}
          value={currentSize}
          placeholder="px"
          aria-label={m.sizePx}
          title={m.sizePx}
          onChange={(e) => {
            const raw = e.target.value
            if (raw === "") { editor.chain().unsetFontSize().run(); return }
            const n = Number(raw)
            if (Number.isNaN(n) || n <= 0) return
            editor.chain().setFontSize(`${n}px`).run()
          }}
          className="h-7 w-16 text-xs"
        />
        <Button
          size="sm"
          variant={editor.isActive("bold") ? "secondary" : "ghost"}
          className="h-7 w-7 p-0"
          title={m.bold}
          aria-label={m.bold}
          aria-pressed={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <BoldIcon className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="sm"
          variant={editor.isActive("italic") ? "secondary" : "ghost"}
          className="h-7 w-7 p-0"
          title={m.italic}
          aria-label={m.italic}
          aria-pressed={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <ItalicIcon className="h-3.5 w-3.5" />
        </Button>
        <ColorSwatch
          value={currentColor || "#ffffff"}
          shown={currentColor || "transparent"}
          aria-label={m.textColor}
          title={m.textColor}
          onChange={(v) => editor.chain().focus().setColor(v).run()}
        />
        <Button
          size="sm" variant="ghost" className="h-7 w-7 p-0"
          title={m.clearFormat}
          aria-label={m.clearFormat}
          onClick={() => editor.chain().focus().unsetAllMarks().run()}
        >
          <RemoveFormatting className="h-3.5 w-3.5" />
        </Button>
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}
