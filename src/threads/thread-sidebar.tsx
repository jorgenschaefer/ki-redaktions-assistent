'use client'

import type { AskAiState } from '@/ai/ask-ai-state'
import { EmptyState } from '@/ui/empty-state'
import { ThreadCard } from './thread-card'
import type { Thread } from './thread'

type ThreadSidebarProps = {
  threads: Thread[]
  /** Je Thread eigen: der eine hat noch einen Anker, der andere nicht mehr. */
  askAiState: (threadId: string) => AskAiState
  onReply: (threadId: string, body: string) => void
  onDelete: (threadId: string) => void
  onAskAi: (threadId: string) => void
}

/**
 * Die zweite Spalte der Editor-Seite. Sie zeigt die Threads in der Reihenfolge, in der sie
 * hereinkommen — welche das ist, entscheidet ihre Stelle im Text, und das weiß der Aufrufer.
 */
export function ThreadSidebar({
  threads,
  askAiState,
  onReply,
  onDelete,
  onAskAi,
}: ThreadSidebarProps) {
  return (
    <aside
      aria-label="Threads"
      className="border-rule bg-paper-sunken/40 w-88 shrink-0 overflow-y-auto border-l"
    >
      {threads.length === 0 ? (
        <EmptyState
          title="Noch keine Threads"
          description="Markieren Sie eine Textstelle und kommentieren Sie sie — hier steht dann Ihr Gespräch dazu."
        />
      ) : (
        <div className="flex flex-col gap-3 p-4">
          {threads.map((thread) => (
            <ThreadCard
              key={thread.id}
              thread={thread}
              askAiState={askAiState(thread.id)}
              onReply={onReply}
              onDelete={onDelete}
              onAskAi={onAskAi}
            />
          ))}
        </div>
      )}
    </aside>
  )
}
