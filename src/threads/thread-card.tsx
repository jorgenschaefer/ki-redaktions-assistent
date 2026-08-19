'use client'

import type { FormEvent } from 'react'
import { Button } from '@/ui/button'
import { messageFieldStyles } from './message-field-styles'
import type { Message, Thread } from './thread'

const messageAuthorLabels: Record<Message['author'], string> = {
  redakteur: 'Redakteur',
  ki: 'KI',
}

type ThreadCardProps = {
  thread: Thread
  onReply: (threadId: string, body: string) => void
  onDelete: (threadId: string) => void
}

/**
 * Eine Karte der Seitenleiste: der verankerte Wortlaut als Kopf, darunter der Verlauf und das
 * Feld für die nächste Antwort.
 *
 * Der Wortlaut ist der beim Anlegen festgehaltene und nicht der Text unter dem Anker: er wird
 * gerade dann noch gebraucht, wenn es die Stelle nicht mehr gibt.
 */
export function ThreadCard({ thread, onReply, onDelete }: ThreadCardProps) {
  function replyFromForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const body = new FormData(form).get('body')

    if (typeof body !== 'string' || !body.trim()) return

    onReply(thread.id, body.trim())
    form.reset()
  }

  return (
    <article
      aria-label={thread.quotedText}
      className="border-rule bg-paper-raised rounded-card flex flex-col gap-3 border p-3.5"
    >
      <blockquote className="text-ink-soft border-rule-strong border-l-2 pl-2.5 font-serif text-note whitespace-pre-wrap">
        {thread.quotedText}
      </blockquote>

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
          <Button type="submit">Antworten</Button>
        </div>
      </form>
    </article>
  )
}
