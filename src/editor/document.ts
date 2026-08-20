/**
 * Das Dokument eines Drafts als ProseMirror-JSON — die einzige Positionsquelle für alles,
 * was später darin ausgezeichnet wird.
 */
import { z } from 'zod'
import { editorSchema } from './extensions'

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
 * Die Prüfung auf dem Schreibweg, wo die Grobprüfung oben nicht genügt: sie führt das JSON
 * durch das geteilte Schema. Was hier durchkäme, ohne dazu zu passen, stürbe nicht beim
 * Schreiben, sondern später beim Laden — an einer Stelle, die niemand mit der Eingabe in
 * Verbindung bringt.
 *
 * Weitergereicht wird, was das Schema daraus macht, und nicht die Nutzlast: geprüft hat das
 * Schema ohnehin nur, was es kennt, und alles daneben stünde sonst unbesehen in der Spalte.
 */
export const conformingEditorDocumentSchema = editorDocumentSchema.transform(
  (document, context) => {
    const asSchemaSeesIt = readWithEditorSchema(document)
    if (!asSchemaSeesIt) {
      context.addIssue('Das Dokument passt nicht zum Editor-Schema.')

      return z.NEVER
    }

    return asSchemaSeesIt
  },
)

/** Das Schema baut den Knoten und prüft seinen Inhalt; beides scheitert laut. */
function readWithEditorSchema(document: EditorDocument): EditorDocument | null {
  try {
    const node = editorSchema.nodeFromJSON(document)
    node.check()
    if (node.type !== editorSchema.topNodeType) return null

    return node.toJSON()
  } catch (rejection) {
    // Der Aufrufer erfährt nur, *dass* es nicht passt — das genügt ihm. Der Grund gehört
    // trotzdem gesagt: er steht nirgends sonst, und die Server Action antwortet auch im
    // Fehlschlag mit Status 200.
    console.error('Dokument passt nicht zum Editor-Schema:', rejection)

    return null
  }
}

/**
 * Das Dokument, wie es eine Server Action entgegennehmen kann. ProseMirror legt jedes
 * Attributobjekt mit `Object.create(null)` an; React hält so eines nicht für ein gewöhnliches
 * Objekt und ersetzt es beim Aufruf still durch einen Verweis, der serverseitig bei jedem
 * Zugriff wirft. Ohne diesen Weg scheiterte jeder Speichervorgang, sobald irgendein Knoten
 * oder eine Marke ein Attribut trägt — und das tut spätestens der erste Kommentar.
 *
 * Der Fehlschlag wäre nicht zu übersehen, aber schwer zu deuten: die Server Action antwortet
 * mit 200 und `{ ok: false }`, und im Zugriffsprotokoll steht nichts weiter.
 */
export function transferableDocument(document: EditorDocument): EditorDocument {
  return structuredClone(document)
}

/**
 * Das leere Dokument entsteht aus dem geteilten Schema, damit es genau die Blockart trägt,
 * die das Schema für den ersten Absatz vorsieht. Ein geschriebenes Literal wüsste das nicht
 * und wiche still ab, sobald sich die Extension-Liste ändert.
 */
export function createEmptyDocument(): EditorDocument {
  const emptyDocument = editorSchema.topNodeType.createAndFill()
  if (!emptyDocument) throw new Error('Das geteilte Schema lässt kein leeres Dokument zu.')

  return emptyDocument.toJSON()
}
