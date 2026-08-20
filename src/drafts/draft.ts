/**
 * Der Draft als Aggregatwurzel: Titel, Zielformat und genau ein Dokument.
 */
import { z } from 'zod'
import type { EditorDocument } from '@/editor/document'
import type { Thread } from '@/threads/thread'

/**
 * Beim Anlegen gewählt, danach unveränderlich — es gibt keine Bedienfläche, es zu ändern.
 * Die Reihenfolge ist die des Dialogs, und sein erster Eintrag ist dort die Vorbelegung.
 */
export const targetFormats = ['linkedin-post', 'editorial-paragraph'] as const

export type TargetFormat = (typeof targetFormats)[number]

export const targetFormatLabels: Record<TargetFormat, string> = {
  'linkedin-post': 'LinkedIn-Post',
  'editorial-paragraph': 'Redaktioneller Absatz',
}

export const targetFormatSchema = z.enum(targetFormats, {
  error: 'Bitte wählen Sie ein Zielformat.',
})

/** Ein Titel ist eine Überschrift, kein Text; das Feld begrenzt die Eingabe schon vorher. */
export const titleMaxLength = 200

/** Anlegen und Umbenennen halten denselben Titel für gültig — eine zweite Regel wiche still ab. */
export const draftTitleSchema = z
  .string({ error: 'Bitte geben Sie einen Titel an.' })
  .trim()
  .min(1, 'Bitte geben Sie einen Titel an.')
  .max(titleMaxLength, `Der Titel darf höchstens ${titleMaxLength} Zeichen lang sein.`)

export const newDraftSchema = z.object({
  title: draftTitleSchema,
  targetFormat: targetFormatSchema,
})

export type NewDraft = z.infer<typeof newDraftSchema>

/**
 * Die Kennung kommt nie aus einem Eingabefeld, sondern aus der geladenen Seite. Geprüft wird
 * sie trotzdem: sie erreicht den Endpunkt aus dem Browser. Absichtlich nicht gegen die
 * Gestalt von `cuid` — das wäre die Speicherform, die hier nichts zu sagen hat. Die Meldung
 * benennt die fehlende Kennung, nicht einen unbekannten Draft: dass es die Zeile nicht gibt,
 * merkt erst der Datenzugriff.
 */
export const draftIdSchema = z
  .string({ error: 'Die Kennung des Drafts fehlt.' })
  .trim()
  .min(1, 'Die Kennung des Drafts fehlt.')

export const renameDraftSchema = z.object({ id: draftIdSchema, title: draftTitleSchema })

export type RenameDraft = z.infer<typeof renameDraftSchema>

export const deleteDraftSchema = z.object({ id: draftIdSchema })

/**
 * Ob der Stand des Drafts geschrieben ist. `saving` ist der Vorgang selbst, `unsaved` das
 * Warten davor — seit entprellt geschrieben wird, liegen zwischen beiden bis zu fünf
 * Sekunden, und ein Redakteur, der zusieht, soll den Unterschied erkennen. `failed` ist kein
 * Zwischending: es sagt, dass die Änderung noch aussteht **und** der Versuch gescheitert ist.
 */
export type DraftSaveState = 'saved' | 'unsaved' | 'saving' | 'failed'

/** Was die Startseite je Draft zeigt — ohne das Dokument, das sie nicht darstellt. */
export type DraftSummary = {
  id: string
  title: string
  targetFormat: TargetFormat
  updatedAt: Date
}

export type Draft = DraftSummary & { doc: EditorDocument; threads: Thread[] }

/**
 * Je Feld die erste Meldung — mehr als eine zeigt ein Formular ohnehin nicht an. Client und
 * Endpunkt prüfen dieselbe Eingabe gegen dasselbe Schema und melden sie deshalb gleich.
 */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {}

  for (const issue of error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string' && !(field in fieldErrors)) fieldErrors[field] = issue.message
  }

  return fieldErrors
}
