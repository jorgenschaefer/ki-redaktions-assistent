'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { newDraftSchema, toFieldErrors } from './draft'
import { createDraftAction } from './draft-actions'

/**
 * Der Schreibweg zum Anlegen eines Drafts: prüfen, was der Redakteur eingegeben hat,
 * den Endpunkt rufen und bei Erfolg dessen Editor öffnen. Er liegt hier und nicht in der
 * Oberfläche, damit sein Zustandsverlauf — prüfend, laufend, gescheitert — für sich
 * prüfbar ist und nicht nur über einen geöffneten Dialog.
 */
export function useCreateDraft() {
  const router = useRouter()
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [hasFailed, setHasFailed] = useState(false)
  const [isCreating, setIsCreating] = useState(false)

  return {
    fieldErrors,
    hasFailed,
    isCreating,

    /** Vergisst den letzten Versuch — sonst begrüßte der wieder geöffnete Dialog mit dessen Meldung. */
    forget() {
      setFieldErrors({})
      setHasFailed(false)
      setIsCreating(false)
    },

    async createDraft(input: unknown) {
      const parsed = newDraftSchema.safeParse(input)
      if (!parsed.success) {
        setFieldErrors(toFieldErrors(parsed.error))
        return
      }

      setFieldErrors({})
      setHasFailed(false)
      setIsCreating(true)

      const result = await createDraftAction(parsed.data).catch(() => null)

      if (!result) {
        setIsCreating(false)
        setHasFailed(true)
        return
      }

      if (!result.ok) {
        setIsCreating(false)
        setFieldErrors(result.fieldErrors)
        return
      }

      // Bewusst laufend gelassen: bis die Editor-Seite steht, legte ein zweiter Klick
      // einen zweiten Draft an. `forget` gibt das Anlegen frei, wenn der Dialog zugeht.
      router.push(`/drafts/${result.draftId}`)
    },
  }
}
