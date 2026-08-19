'use client'

import { DraftHeader } from '@/drafts/draft-header'
import type { Draft } from '@/drafts/draft'
import { DraftEditor } from './draft-editor'
import { useDraftDocument } from './use-draft-document'

/**
 * Die Arbeitsfläche der Editor-Seite: der Kopfbereich über dem Text. Der Speicherstand
 * entsteht beim Schreiben und wird oben angesagt — deshalb liegt er hier und nicht im
 * Kopfbereich selbst, der ihn nur zeigt.
 */
export function DraftWorkspace({ draft }: { draft: Draft }) {
  const { editor, saveState, hint } = useDraftDocument(draft)

  return (
    <div className="flex h-screen flex-col">
      <DraftHeader draft={draft} saveState={saveState} />
      <main className="flex min-h-0 flex-1 flex-col">
        <DraftEditor editor={editor} hint={hint} />
      </main>
    </div>
  )
}
