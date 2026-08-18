/**
 * Das Dokument eines Drafts als ProseMirror-JSON — die einzige Positionsquelle für alles,
 * was später darin ausgezeichnet wird.
 */
import { getSchema } from '@tiptap/core'
import { z } from 'zod'
import { editorExtensions } from './extensions'

/**
 * Grobprüfung beim Lesen aus der Datenbank: sie fängt eine abgeschnittene oder gar nicht
 * dokumentförmige Spalte ab, damit der Fehler an der Datenbankgrenze auffällt und nicht
 * erst tief im Editor. Ob der Inhalt zum Schema passt, sagt sie **nicht** — dafür gibt es
 * `nodeFromJSON`, das der Editor beim Erzeugen ohnehin anwendet.
 */
export const editorDocumentSchema = z.looseObject({
  type: z.string(),
  content: z.array(z.unknown()).optional(),
})

export type EditorDocument = z.infer<typeof editorDocumentSchema>

/**
 * Das leere Dokument entsteht aus dem geteilten Schema, damit es genau die Blockart trägt,
 * die das Schema für den ersten Absatz vorsieht. Ein geschriebenes Literal wüsste das nicht
 * und wiche still ab, sobald sich die Extension-Liste ändert.
 */
export function createEmptyDocument(): EditorDocument {
  const emptyDocument = getSchema(editorExtensions).topNodeType.createAndFill()
  if (!emptyDocument) throw new Error('Das geteilte Schema lässt kein leeres Dokument zu.')

  return emptyDocument.toJSON()
}
