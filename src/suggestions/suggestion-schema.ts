/**
 * Die Prüfung eines Vorschlags am Rand des Servers. Sie steht neben `suggestion.ts` und nicht
 * darin, damit die Oberfläche die Typen ohne Zod mitziehen kann.
 */
import { z } from 'zod'
import { suggestionStatuses } from './suggestion'
import { blockKinds } from './suggestion-markup'

/** Auch beim Lesen geprüft: die Spalte hält eine Zeichenkette, keine Aufzählung. */
export const suggestionStatusSchema = z.enum(suggestionStatuses)

const blockKindSchema = z.enum(blockKinds)

/**
 * Der Protokollschnappschuss trägt je Vorschlagsart andere Felder — geprüft wird deshalb
 * gegen die Art. Eine Form, die alle Felder zugleich erlaubte, ließe einen halben Schnappschuss
 * durch, den die Karte nicht darstellen kann.
 */
export const decisionSnapshotSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('insert'), insertedText: z.string() }),
  z.object({ kind: z.literal('delete'), deletedText: z.string() }),
  z.object({ kind: z.literal('replace'), deletedText: z.string(), insertedText: z.string() }),
  z.object({ kind: z.literal('setBlockType'), from: blockKindSchema, to: blockKindSchema }),
])

/**
 * Die Kennung entsteht im Kommando und steht in den Auszeichnungen, bevor es eine Zeile gibt.
 * Geprüft wird sie trotzdem — sie kommt von dort auch zurück.
 */
export const suggestionSchema = z.object({
  id: z.string().trim().min(1),
  reason: z.string().trim().min(1, 'Ein Vorschlag ohne Begründung ist keiner.'),
  status: suggestionStatusSchema,
  createdAt: z.coerce.date(),
  decision: decisionSnapshotSchema.nullable(),
})
