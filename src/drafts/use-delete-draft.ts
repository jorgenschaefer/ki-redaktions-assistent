'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { deleteDraftAction } from './draft-actions'

/**
 * Der Schreibweg zum Löschen eines Drafts. Er liegt hier und nicht im Bestätigungsdialog, damit
 * sein Zustandsverlauf — laufend, gescheitert — für sich prüfbar ist. Nach dem Löschen bleibt
 * der Redakteur auf der Startseite und sieht sie ohne den Draft: deshalb wird sie frisch geholt.
 */
export function useDeleteDraft() {
  const router = useRouter()
  const [hasFailed, setHasFailed] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  return {
    hasFailed,
    isDeleting,

    /**
     * Vergisst die Meldung des letzten Versuchs — sonst begrüßte der wieder geöffnete Dialog
     * mit ihr. Ein *laufendes* Löschen gibt sie ausdrücklich nicht frei, und heißt deshalb
     * nicht wie das `forget` beim Anlegen: der Dialog geht auch mit Escape zu, und der wieder
     * geöffnete darf nicht ein zweites Mal löschen.
     */
    forgetFailure() {
      setHasFailed(false)
    },

    async deleteDraft(id: string) {
      setHasFailed(false)
      setIsDeleting(true)

      const result = await deleteDraftAction({ id }).catch(() => null)

      if (!result?.ok) {
        setIsDeleting(false)
        setHasFailed(true)
        return
      }

      // Bewusst laufend gelassen: bis die frische Liste steht, ist die Karte noch da, und ein
      // zweiter Klick legte einen Löschversuch für eine Kennung nach, die es nicht mehr gibt.
      router.refresh()
    },
  }
}
