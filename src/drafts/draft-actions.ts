'use server'

/**
 * Die Endpunkte der Draft-Verwaltung. Eine Server Action ist zugleich der Aufruf, den die
 * Oberfläche macht, und der Controller, der ihn entgegennimmt: sie prüft die Nutzlast an der
 * Grenze und reicht von dort nur noch geprüfte Domänenobjekte weiter. Es gibt keine
 * Anmeldung — die Prüfpflicht besteht trotzdem, denn die Nutzlast kommt aus dem Browser.
 */
import { revalidatePath } from 'next/cache'
import { createDraft } from './create-draft'
import { deleteDraftSchema, newDraftSchema, renameDraftSchema, toFieldErrors } from './draft'
import { saveDraftDocumentSchema } from './save-draft-document'
import { deleteDraftRecord, renameDraftRecord, saveDraftDocumentRecord } from './draft-storage'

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

export type RenameDraftResult =
  | { ok: true }
  | { ok: false; fieldErrors: Record<string, string> }

export async function renameDraftAction(input: unknown): Promise<RenameDraftResult> {
  const parsed = renameDraftSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) }

  await renameDraftRecord(parsed.data)

  // Zwei Orte zeigen den Titel, und beide halten ihren Stand fest: die Liste und der
  // Router-Eintrag der Editor-Seite, auf den der Zurück-Schritt zurückfällt.
  revalidatePath('/')
  revalidatePath(`/drafts/${parsed.data.id}`)

  return { ok: true }
}

/**
 * Speichern kennt keine Meldung am Feld: es gibt kein Feld, nur Gelingen oder Scheitern — und
 * ein Scheitern gehört dem Redakteur gesagt, statt es als gespeichert auszugeben.
 */
export type SaveDraftDocumentResult = { ok: true } | { ok: false }

export async function saveDraftDocumentAction(input: unknown): Promise<SaveDraftDocumentResult> {
  const parsed = saveDraftDocumentSchema.safeParse(input)
  if (!parsed.success) return { ok: false }

  await saveDraftDocumentRecord(parsed.data)

  // Die Liste führt „zuletzt geändert zuerst“, und der festgehaltene Router-Eintrag der
  // Editor-Seite zeigte sonst beim Zurückkommen den Stand von vor dem Speichern.
  revalidatePath('/')
  revalidatePath(`/drafts/${parsed.data.id}`)

  return { ok: true }
}

/** Löschen kennt keine Meldung am Feld: es gibt kein Feld, nur Gelingen oder Scheitern. */
export type DeleteDraftResult = { ok: true } | { ok: false }

export async function deleteDraftAction(input: unknown): Promise<DeleteDraftResult> {
  const parsed = deleteDraftSchema.safeParse(input)
  if (!parsed.success) return { ok: false }

  await deleteDraftRecord(parsed.data.id)

  revalidatePath('/')
  // Sonst zeigte der Vorwärts-Schritt des Browsers den Editor eines Drafts, den es nicht mehr gibt.
  revalidatePath(`/drafts/${parsed.data.id}`)

  return { ok: true }
}
