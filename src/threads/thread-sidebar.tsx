'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import type { AskAiState } from '@/ai/ask-ai-state'
import type { SuggestionDecision } from '@/suggestions/decide-suggestion'
import { EmptyState } from '@/ui/empty-state'
import { ThreadCard } from './thread-card'
import type { ThreadOnCard } from './thread'

/** Der Name der Spalte steht einmal: als Überschrift und als Name des Bereichs. */
const sidebarHeadingId = 'thread-sidebar-heading'

type ThreadSidebarProps = {
  threads: ThreadOnCard[]
  /** Je Thread eigen: der eine hat noch einen Anker, der andere nicht mehr. */
  askAiState: (threadId: string) => AskAiState
  onReply: (threadId: string, body: string) => void
  onDelete: (threadId: string) => void
  onAskAi: (threadId: string) => void
  /** Gibt zurück, ob wirklich entschieden wurde — nur dann wandert der Fokus weiter. */
  onDecide: (threadId: string, suggestionId: string, decision: SuggestionDecision) => boolean
}

/**
 * Die zweite Spalte der Editor-Seite. Sie zeigt die Threads in der Reihenfolge, in der sie
 * hereinkommen — welche das ist, entscheidet ihre Stelle im Text, und das weiß der Aufrufer.
 *
 * Sie führt den Fokus: eine Entscheidung nimmt die Schaltfläche mit, auf der sie getroffen
 * wurde, und ohne Nachführung fiele er auf den Seitenanfang zurück.
 */
export function ThreadSidebar({
  threads,
  askAiState,
  onReply,
  onDelete,
  onAskAi,
  onDecide,
}: ThreadSidebarProps) {
  const sidebar = useRef<HTMLElement>(null)

  /**
   * Als Objekt und nicht als Kennung: zwei Entscheidungen hintereinander in derselben Karte
   * ergäben denselben Wert, und die zweite bewegte den Fokus nicht mehr.
   */
  const [decided, setDecided] = useState<{ threadId: string; suggestionId: string } | null>(null)

  // Vor dem Zeichnen, nicht danach: dazwischen stünde der Fokus für ein Bild lang am Anfang
  // der Seite, und ein Vorleser sagte das an.
  useLayoutEffect(() => {
    if (!decided || !sidebar.current) return

    setDecided(null)
    nextFocusTarget(sidebar.current, decided)?.focus()
  }, [decided])

  return (
    <aside
      ref={sidebar}
      aria-labelledby={sidebarHeadingId}
      // `relative` trägt: die Spalte scrollt für sich, und ohne Positionsbezug bezöge sich ein
      // absolut positionierter Nachfahne — die nur hörbaren Texte an den Diff-Zeilen sind
      // welche — auf den Seitenkörper, entkäme dem Zuschnitt und machte die ganze Seite
      // scrollbar, sodass der Kopfbereich aus dem Bild schöbe.
      className="border-rule bg-paper-sunken/40 relative flex w-88 shrink-0 flex-col overflow-y-auto border-l"
    >
      <h2
        id={sidebarHeadingId}
        tabIndex={-1}
        // Deckend und nicht im Ton der Spalte geerbt: die Überschrift bleibt beim Scrollen
        // stehen, und der Ton der Spalte ist durchscheinend — der Text der Karten stünde
        // sonst durch sie hindurch. `bg-paper` liegt dem Ton der Spalte so nah, dass keine
        // Kante entsteht.
        className="border-rule bg-paper text-muted text-label focus-visible:outline-ink sticky top-0 z-10 border-b px-4 py-3.5 font-semibold tracking-[0.11em] uppercase focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        Threads
      </h2>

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
              onDecide={(threadId, suggestionId, decision) => {
                // Ein Kommando kann ablehnen; dann ist nichts geschehen, was den Fokus
                // weitertrüge, und die Karte sagte sonst das Gegenteil des Dokuments.
                if (onDecide(threadId, suggestionId, decision)) {
                  setDecided({ threadId, suggestionId })
                }
              }}
            />
          ))}
        </div>
      )}
    </aside>
  )
}

/**
 * Wohin der Fokus nach einer Entscheidung geht: der nächste offene Vorschlag derselben Karte,
 * sonst die nächste Karte, sonst die Überschrift. Gefragt wird der Baum und nicht die Liste,
 * weil die Frage eine nach der Reihenfolge ist, in der die Karten wirklich stehen.
 *
 * Gesucht wird ausschließlich **hinter** dem entschiedenen Vorschlag. Ein offener darüber ist
 * einer, der nur noch verworfen werden kann — der Fokus käme bei jeder Entscheidung dorthin
 * zurück, und die Karte wäre per Tastatur nicht zu Ende zu bringen.
 *
 * Die Marken an Karte und Vorschlag sind die Wegpunkte dieses Wegs und haben sonst keinen
 * Zweck; die Überschrift trägt ohnehin eine Kennung.
 */
function nextFocusTarget(
  sidebar: HTMLElement,
  decided: { threadId: string; suggestionId: string },
): HTMLElement | null {
  const cards = [...sidebar.querySelectorAll<HTMLElement>('[data-thread]')]
  const card = cards.find((candidate) => candidate.dataset.thread === decided.threadId)

  const entries = [...(card?.querySelectorAll<HTMLElement>('[data-suggestion]') ?? [])]
  const at = entries.findIndex((entry) => entry.dataset.suggestion === decided.suggestionId)

  // Steht der entschiedene Eintrag nicht mehr da, gibt es kein „dahinter" — der Sprung geht
  // dann gleich zur nächsten Karte. Die Frage gehört vor die Suche und nicht in sie hinein:
  // in ihr läse sie sich, als hinge sie am einzelnen Eintrag.
  const openBehind =
    at < 0
      ? undefined
      : entries.slice(at + 1).find((entry) => entry.dataset.open !== undefined)
  if (openBehind) return openBehind

  const nextCard = card ? cards[cards.indexOf(card) + 1] : undefined

  return nextCard ?? sidebar.querySelector<HTMLElement>(`#${sidebarHeadingId}`)
}
