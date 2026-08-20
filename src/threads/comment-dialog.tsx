'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'
import { messageFieldStyles } from './message-field-styles'

type CommentDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onComment: (body: string) => void
}

/**
 * Der Kommentar zur markierten Textstelle. Er entsteht zusammen mit dem Thread, weil ein
 * Thread ohne Nachricht nichts zu zeigen hätte — die Karte trüge nur ihren Wortlaut und
 * niemand wüsste, was daran auffiel.
 */
export function CommentDialog({ open, onOpenChange, onComment }: CommentDialogProps) {
  const [body, setBody] = useState('')

  /**
   * Eine Regel für beides: die Schaltfläche sagt vorher, dass ein leerer Kommentar nicht
   * geht, und das Absenden misst dieselbe Regel noch einmal. Zwei Fassungen wichen
   * voneinander ab, und dann entstünde ein Thread, dessen Nachricht der Server abweist.
   */
  const canComment = body.trim() !== ''

  function comment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canComment) return

    onComment(body.trim())
    setBody('')
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Textstelle kommentieren"
      description="Was fällt Ihnen an der markierten Stelle auf?"
    >
      <form onSubmit={comment} className="flex flex-col gap-3">
        <textarea
          rows={4}
          autoFocus
          aria-label="Kommentar"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          className={messageFieldStyles}
        />
        <div className="flex justify-end gap-2">
          <Button onClick={() => onOpenChange(false)}>Abbrechen</Button>
          <Button type="submit" variant="primary" disabled={!canComment}>
            Kommentieren
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
