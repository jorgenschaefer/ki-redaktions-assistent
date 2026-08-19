'use client'

import { useState } from 'react'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'
import { HintBar } from '@/ui/hint-bar'
import type { DraftSummary } from './draft'
import { useDeleteDraft } from './use-delete-draft'

/**
 * Löschen ist unwiderruflich — es gibt keine Versionshistorie und keine Wiederherstellung.
 * Deshalb nennt die Rückfrage den Draft beim Titel: sie ist die einzige Gelegenheit zu merken,
 * dass der falsche getroffen wird. Bis bestätigt ist, passiert nichts.
 */
export function DeleteDraftDialog({ draft }: { draft: DraftSummary }) {
  const [isOpen, setIsOpen] = useState(false)
  const { deleteDraft, forgetFailure, hasFailed, isDeleting } = useDeleteDraft()

  function changeOpenState(open: boolean) {
    forgetFailure()
    setIsOpen(open)
  }

  return (
    <>
      <Button
        variant="ghost"
        aria-label={`„${draft.title}“ löschen`}
        onClick={() => changeOpenState(true)}
      >
        Löschen
      </Button>
      <Dialog
        open={isOpen}
        onOpenChange={changeOpenState}
        title="Draft löschen?"
        description={`„${draft.title}“ wird mit allen Threads, Nachrichten und Vorschlägen entfernt. Das lässt sich nicht rückgängig machen.`}
      >
        <div className="flex flex-col gap-4">
          {hasFailed ? (
            <HintBar role="alert">
              Der Draft konnte nicht gelöscht werden. Bitte versuchen Sie es erneut.
            </HintBar>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button onClick={() => changeOpenState(false)}>Abbrechen</Button>
            <Button
              variant="primary"
              disabled={isDeleting}
              onClick={() => void deleteDraft(draft.id)}
            >
              Löschen
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  )
}
