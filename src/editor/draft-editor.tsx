'use client'

import { EditorContent } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { HintBar } from '@/ui/hint-bar'
import { EditorToolbar } from './editor-toolbar'

type DraftEditorProps = {
  editor: Editor | null
  hint: string | null
  onComment: () => void
}

/**
 * Die Textfläche im Korrekturfahnen-Bild: die Leiste über der Lesespalte, darunter das
 * Papier. Der Grund einer abgelehnten Eingabe steht zwischen beiden — dort, wo die Eingabe
 * gerade stattfand, und nicht am Rand der Seite.
 */
export function DraftEditor({ editor, hint, onComment }: DraftEditorProps) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {editor ? <EditorToolbar editor={editor} onComment={onComment} /> : null}
      {hint ? (
        <div className="border-rule bg-paper-raised/60 border-b px-6 py-2">
          <HintBar role="alert">{hint}</HintBar>
        </div>
      ) : null}
      <div className="flex-1 overflow-y-auto px-6 py-11">
        <EditorContent editor={editor} className="max-w-reading mx-auto" />
      </div>
    </div>
  )
}
