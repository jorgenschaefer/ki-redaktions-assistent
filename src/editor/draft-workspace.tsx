'use client'

import { useState } from 'react'
import { DraftHeader } from '@/drafts/draft-header'
import type { Draft } from '@/drafts/draft'
import { CommentDialog } from '@/threads/comment-dialog'
import { ThreadSidebar } from '@/threads/thread-sidebar'
import { DraftEditor } from './draft-editor'
import { useDraft } from './use-draft'

/**
 * Die Arbeitsfläche der Editor-Seite: der Kopfbereich über zwei Spalten — links der Text,
 * rechts die Threads dazu. Der Speicherstand entsteht beim Schreiben und wird oben angesagt,
 * deshalb liegt er hier und nicht im Kopfbereich selbst, der ihn nur zeigt.
 */
export function DraftWorkspace({ draft }: { draft: Draft }) {
  const { editor, saveState, hint, threads, commentOnSelection, replyToThread, deleteThread } =
    useDraft(draft)

  const [commenting, setCommenting] = useState(false)

  return (
    <div className="flex h-screen flex-col">
      <DraftHeader draft={draft} saveState={saveState} />
      <main className="flex min-h-0 flex-1">
        <DraftEditor editor={editor} hint={hint} onComment={() => setCommenting(true)} />
        <ThreadSidebar threads={threads} onReply={replyToThread} onDelete={deleteThread} />
      </main>

      <CommentDialog
        open={commenting}
        onOpenChange={setCommenting}
        onComment={commentOnSelection}
      />
    </div>
  )
}
