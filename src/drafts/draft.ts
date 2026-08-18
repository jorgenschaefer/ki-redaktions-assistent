/**
 * Der Draft als Aggregatwurzel: Titel, Zielformat und genau ein Dokument.
 */
import { z } from 'zod'
import type { EditorDocument } from '@/editor/document'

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

export const newDraftSchema = z.object({
  title: z
    .string({ error: 'Bitte geben Sie einen Titel an.' })
    .trim()
    .min(1, 'Bitte geben Sie einen Titel an.')
    .max(titleMaxLength, `Der Titel darf höchstens ${titleMaxLength} Zeichen lang sein.`),
  targetFormat: targetFormatSchema,
})

export type NewDraft = z.infer<typeof newDraftSchema>

/** Was die Startseite je Draft zeigt — ohne das Dokument, das sie nicht darstellt. */
export type DraftSummary = {
  id: string
  title: string
  targetFormat: TargetFormat
  updatedAt: Date
}

export type Draft = DraftSummary & { doc: EditorDocument }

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
