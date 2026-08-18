'use server'

/**
 * Die Endpunkte der Draft-Verwaltung. Eine Server Action ist zugleich der Aufruf, den die
 * Oberfläche macht, und der Controller, der ihn entgegennimmt: sie prüft die Nutzlast an der
 * Grenze und reicht von dort nur noch geprüfte Domänenobjekte weiter. Es gibt keine
 * Anmeldung — die Prüfpflicht besteht trotzdem, denn die Nutzlast kommt aus dem Browser.
 */
import { revalidatePath } from 'next/cache'
import { createDraft } from './create-draft'
import { newDraftSchema, toFieldErrors } from './draft'

export type CreateDraftResult =
  | { ok: true; draftId: string }
  | { ok: false; fieldErrors: Record<string, string> }

export async function createDraftAction(input: unknown): Promise<CreateDraftResult> {
  const parsed = newDraftSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) }

  const draft = await createDraft(parsed.data)

  // Der Router hält seinen Eintrag für die Startseite fest; ohne diese Entwertung zeigte
  // der Zurück-Schritt aus dem frischen Editor eine Liste ohne den eben angelegten Draft.
  revalidatePath('/')

  return { ok: true, draftId: draft.id }
}
