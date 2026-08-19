/**
 * Die Eingangsprüfung des Schreibwegs. Sie steht bewusst neben `draft.ts` und nicht darin:
 * jene Datei ziehen die Client-Komponenten der Startseite mit, und das Schema des Editors
 * landete darüber im Bündel jeder Seite, die gar keinen Editor zeigt.
 *
 * Das Dokument wird gegen das Schema des Editors geprüft, nicht bloß auf Dokumentgestalt: es
 * kommt aus dem Browser, und die Spalte ist die einzige Positionsquelle der offenen Vorschläge.
 */
import { z } from 'zod'
import { conformingEditorDocumentSchema } from '@/editor/document'
import { threadSchema } from '@/threads/thread-schema'
import { draftIdSchema } from './draft'

/**
 * Geschrieben wird der Stand des Drafts im Ganzen — Dokument samt Threads und deren
 * Nachrichten. Die Threads kommen vollständig mit: was nicht mehr dabei ist, ist gelöscht.
 */
export const saveDraftSchema = z.object({
  id: draftIdSchema,
  doc: conformingEditorDocumentSchema,
  threads: z.array(threadSchema),
})

export type SaveDraft = z.infer<typeof saveDraftSchema>
