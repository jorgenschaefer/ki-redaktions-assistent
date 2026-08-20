'use client'

import type { ReactNode } from 'react'
import { useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { canAnchorThread } from '@/threads/anchor-thread'
import { cn } from '@/ui/cn'
import { HintBar } from '@/ui/hint-bar'

type ToolbarAction = {
  label: string
  glyph: ReactNode
  isActive: (editor: Editor) => boolean
  apply: (editor: Editor) => void
}

type EditorToolbarProps = {
  editor: Editor
  onComment: () => void
}

/**
 * Zeichenformat und Blockart, in zwei Gruppen wie im Entwurf. Was der Redakteur hier wählt,
 * gilt sofort — vorgeschlagen wird eine Blockart nur von der KI, und die geht einen anderen Weg.
 */
const toolbarGroups: ToolbarAction[][] = [
  [
    {
      label: 'Fett',
      glyph: <span className="font-serif text-[15px] font-semibold">F</span>,
      isActive: (editor) => editor.isActive('bold'),
      apply: (editor) => editor.chain().focus().toggleBold().run(),
    },
    {
      label: 'Kursiv',
      glyph: <span className="font-serif text-[15px] italic">K</span>,
      isActive: (editor) => editor.isActive('italic'),
      apply: (editor) => editor.chain().focus().toggleItalic().run(),
    },
  ],
  [
    {
      label: 'Überschrift 2',
      glyph: 'H2',
      isActive: (editor) => editor.isActive('heading', { level: 2 }),
      apply: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: 'Überschrift 3',
      glyph: 'H3',
      isActive: (editor) => editor.isActive('heading', { level: 3 }),
      apply: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      label: 'Aufzählung',
      glyph: <BulletListGlyph />,
      isActive: (editor) => editor.isActive('bulletList'),
      apply: (editor) => editor.chain().focus().toggleBulletList().run(),
    },
  ],
]

/** Was das Kommentieren an der Auswahl gerade zulässt — und woran es sonst liegt. */
type CommentAvailability = 'ready' | 'empty-selection' | 'without-committed-text'

/**
 * Warum das Kommentieren gerade nicht geht, in einem Satz. Die leere Auswahl schweigt: dass
 * ohne Markierung nichts zu kommentieren ist, sagt die stille Schaltfläche schon. Die Auswahl
 * ohne festgeschriebenen Text sagt es nicht — dort steht sehr wohl etwas markiert vor dem
 * Redakteur, und ohne den Satz bliebe die Sperre unerklärlich.
 *
 * Der Satz nennt, was fehlt, und nicht, warum es fehlt: vorgeschlagener Text ist der eine
 * Grund, der leere Absatz der andere, und eine Ansage über Vorschläge wäre an ihm falsch.
 */
const commentHints: Record<CommentAvailability, string | null> = {
  ready: null,
  'empty-selection': null,
  'without-committed-text':
    'Diese Auswahl hält keinen festgeschriebenen Text, über den sich reden ließe.',
}

export function EditorToolbar({ editor, onComment }: EditorToolbarProps) {
  const activeLabels = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      toolbarGroups
        .flat()
        .filter((action) => action.isActive(current))
        .map((action) => action.label),
  })

  const commentAvailability = useEditorState({
    editor,
    selector: ({ editor: current }) => commentAvailabilityOf(current),
  })

  return (
    <div className="border-rule bg-paper-raised/80 border-b">
      <div
        role="toolbar"
        aria-label="Textgestaltung und Kommentare"
        className="flex items-center gap-1.5 px-6 py-2"
      >
        {toolbarGroups.map((group, index) => (
          <div key={group[0].label} className="flex items-center gap-1.5">
            {index > 0 ? <span className="bg-rule mx-1.5 h-5 w-px" aria-hidden="true" /> : null}
            {group.map((action) => (
              <button
                key={action.label}
                type="button"
                aria-label={action.label}
                aria-pressed={activeLabels.includes(action.label)}
                // Ohne das nähme der Griff zur Leiste dem Textfeld den Fokus: die Schreibmarke
                // spränge an den Anfang, und der Fokusverlust löste einen Speichervorgang aus.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => action.apply(editor)}
                className={cn(
                  'text-control text-ink-soft rounded-control inline-flex h-7 min-w-7 items-center justify-center border px-2 font-medium transition-colors',
                  'focus-visible:outline-ink focus-visible:outline-2 focus-visible:outline-offset-2',
                  activeLabels.includes(action.label)
                    ? 'border-rule bg-paper-sunken text-ink'
                    : 'hover:border-rule border-transparent hover:bg-black/[0.04]',
                )}
              >
                {action.glyph}
              </button>
            ))}
          </div>
        ))}

        <span className="bg-rule mx-1.5 h-5 w-px" aria-hidden="true" />
        <button
          type="button"
          disabled={commentAvailability !== 'ready'}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onComment}
          className={cn(
            'text-control text-ink-soft rounded-control inline-flex h-7 items-center gap-1.5 border border-transparent px-2 font-medium transition-colors',
            'focus-visible:outline-ink focus-visible:outline-2 focus-visible:outline-offset-2',
            'disabled:text-muted disabled:hover:border-transparent disabled:hover:bg-transparent',
            'hover:border-rule hover:bg-black/[0.04]',
          )}
        >
          <CommentGlyph />
          Kommentieren
        </button>
      </div>

      {/*
        Was gerade nicht geht und warum, steht dort, wo die Schaltfläche steht — aber in einer
        eigenen Zeile unter ihr: in der Leiste selbst rückte der Satz die Schaltflächen beiseite,
        und ein angesagter Streifen gehört nicht zwischen die Bedienelemente einer Werkzeugleiste.
      */}
      {commentHints[commentAvailability] ? (
        <div className="px-6 pb-2">
          <HintBar>{commentHints[commentAvailability]}</HintBar>
        </div>
      ) : null}
    </div>
  )
}

/**
 * Kommentiert wird eine Stelle, an der festgeschriebener Text steht. Eine Auswahl ganz unter
 * einer offenen Einfügung hat keinen — ihr Wortlaut bliebe leer, und der Thread stünde von
 * seinem ersten Augenblick an ohne Kopf und ohne markierte Stelle da, in der ein Zitat aufginge.
 */
function commentAvailabilityOf(editor: Editor): CommentAvailability {
  const { empty, from, to } = editor.state.selection

  if (empty) return 'empty-selection'

  return canAnchorThread(editor.state, { from, to }) ? 'ready' : 'without-committed-text'
}

function CommentGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 3.5h11v7.5h-6l-3 2.5v-2.5h-2z" />
    </svg>
  )
}

function BulletListGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 4h7M6 8h7M6 12h7" />
      <circle cx="3" cy="4" r="1" fill="currentColor" stroke="none" />
      <circle cx="3" cy="8" r="1" fill="currentColor" stroke="none" />
      <circle cx="3" cy="12" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}
