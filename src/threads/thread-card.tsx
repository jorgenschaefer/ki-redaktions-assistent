'use client'

import type { FormEvent, MouseEvent } from 'react'
import { Button } from '@/ui/button'
import { HintBar } from '@/ui/hint-bar'
import { messageFieldStyles } from './message-field-styles'
import { askAiHints, canAskAi, type AskAiState } from '@/ai/ask-ai-state'
import type { SuggestionDecision } from '@/suggestions/decide-suggestion'
import { SuggestionEntry } from '@/suggestions/suggestion-entry'
import type { Message, ThreadOnCard } from './thread'

const messageAuthorLabels: Record<Message['author'], string> = {
  redakteur: 'Redakteur',
  ki: 'KI',
}

/** Der Satz zur verlorenen Textstelle steht einmal, hier — nicht auch noch an „KI fragen“. */
const withoutAnchorHint =
  'Diese Textstelle gibt es nicht mehr — oben steht der gespeicherte Wortlaut, und die KI hätte kein Ziel.'

type ThreadCardProps = {
  thread: ThreadOnCard
  askAiState: AskAiState
  onReply: (threadId: string, body: string) => void
  onDelete: (threadId: string) => void
  onAskAi: (threadId: string) => void
  onDecide: (threadId: string, suggestionId: string, decision: SuggestionDecision) => void
}

/**
 * Eine Karte der Seitenleiste: der verankerte Wortlaut als Kopf, darunter der Verlauf,
 * darunter je Vorschlag eine Zeile mit Begründung und Entscheidung.
 *
 * Der Wortlaut ist der beim Anlegen festgehaltene und nicht der Text unter dem Anker: er wird
 * gerade dann noch gebraucht, wenn es die Stelle nicht mehr gibt.
 *
 * Die Karte ist anfahrbar, ohne in der Tabulatorreihenfolge zu stehen: nach einer Entscheidung
 * wandert der Fokus auf die nächste, wenn diese hier keinen offenen Vorschlag mehr hat.
 */
export function ThreadCard({
  thread,
  askAiState,
  onReply,
  onDelete,
  onAskAi,
  onDecide,
}: ThreadCardProps) {
  /** Der eine Weg, auf dem Geschriebenes die Karte verlässt — von „Antworten“ wie von „KI fragen“. */
  function reply(form: HTMLFormElement) {
    const body = new FormData(form).get('body')

    if (typeof body !== 'string' || !body.trim()) return

    onReply(thread.id, body.trim())
    form.reset()
  }

  function replyFromForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    reply(event.currentTarget)
  }

  /**
   * „KI fragen“ ist die zweite Hälfte derselben Handlung: was im Feld steht, geht zuerst in
   * den Verlauf. Sonst fragte der Redakteur mit einem Satz, den das Modell nie zu sehen
   * bekommt — der Kontext entsteht auf dem Server aus dem gespeicherten Thread —, und der
   * Satz stünde nach der Antwort noch immer ungesendet im Feld. Ein leeres Feld heißt
   * schlicht: nur fragen.
   */
  function askAiFromForm(event: MouseEvent<HTMLButtonElement>) {
    // Die Zuordnung von Schaltfläche zu Formular ist die des Browsers; eine zweite
    // Buchführung daneben wiche von ihr nur ab.
    const form = event.currentTarget.form
    if (form) reply(form)

    onAskAi(thread.id)
  }

  return (
    <article
      aria-label={thread.quotedText}
      data-thread={thread.id}
      tabIndex={-1}
      className="border-rule bg-paper-raised rounded-card focus-visible:outline-ink flex flex-col gap-3 border p-3.5 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <blockquote className="text-ink-soft border-rule-strong border-l-2 pl-2.5 font-serif text-note whitespace-pre-wrap">
        {thread.quotedText}
      </blockquote>

      {thread.anchored ? null : <HintBar>{withoutAnchorHint}</HintBar>}

      <ol className="flex flex-col gap-2.5">
        {thread.messages.map((message) => (
          <li key={message.id} className="flex flex-col gap-0.5">
            <span className="text-muted text-label font-semibold tracking-wider uppercase">
              {messageAuthorLabels[message.author]}
            </span>
            <p className="text-note whitespace-pre-wrap">{message.body}</p>
          </li>
        ))}
      </ol>

      {thread.suggestions.length === 0 ? null : (
        <ol aria-label="Vorschläge" className="flex flex-col gap-2">
          {thread.suggestions.map((suggestion) => (
            <SuggestionEntry
              key={suggestion.id}
              suggestion={suggestion}
              onDecide={(suggestionId, decision) => onDecide(thread.id, suggestionId, decision)}
            />
          ))}
        </ol>
      )}

      {/* Was gerade nicht geht und warum, steht dort, wo die Schaltfläche steht. */}
      {askAiHints[askAiState] ? <HintBar>{askAiHints[askAiState]}</HintBar> : null}

      <form onSubmit={replyFromForm} className="flex flex-col gap-2">
        <textarea
          name="body"
          rows={2}
          aria-label="Antwort"
          placeholder="Antworten …"
          className={messageFieldStyles}
        />
        <div className="flex items-center justify-between gap-2">
          {/* Löschen fragt nicht nach: Verwerfen kann kein geschriebenes Wort vernichten. */}
          <Button variant="ghost" onClick={() => onDelete(thread.id)}>
            Löschen
          </Button>
          <div className="flex items-center gap-2">
            <Button type="submit">Antworten</Button>
            {/* Der Wartezustand tritt an ihre Stelle — ein zweites Drücken gibt es dort nicht. */}
            {askAiState === 'asking' ? (
              <Button variant="primary" disabled>
                Fragt die KI …
              </Button>
            ) : (
              <Button
                variant="primary"
                disabled={!canAskAi(askAiState)}
                onClick={askAiFromForm}
              >
                KI fragen
              </Button>
            )}
          </div>
        </div>
      </form>
    </article>
  )
}
