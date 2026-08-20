/**
 * Der Ladeweg eines Drafts: er holt den gespeicherten Stand und gleicht ihn ab, bevor der
 * Editor entsteht.
 *
 * Was der Abgleich bereinigt, schreibt er auch zurück. Ohne das fände der nächste Ladevorgang
 * denselben Widerspruch wieder vor, und das gespeicherte Dokument bliebe dauerhaft uneins mit
 * den gespeicherten Zeilen.
 *
 * Dieser Rückschreibvorgang hebt `updatedAt` und rückt den Draft in der Liste nach oben,
 * obwohl der Redakteur nichts getan hat. Das ist gewollt und keine Nebenwirkung: das
 * gespeicherte Dokument hat sich wirklich geändert. Ein unveränderter Draft wird gar nicht
 * erst geschrieben.
 */
import type { Draft } from './draft'
import { getDraftById, saveDraftRecord } from './draft-storage'
import { reconcile } from './reconcile'

export async function loadDraft(id: string): Promise<Draft | null> {
  const stored = await getDraftById(id)
  if (!stored) return null

  const reconciled = reconcile(stored.doc, stored.threads)
  if (!reconciled.changed) return stored

  const draft = { ...stored, doc: reconciled.doc, threads: reconciled.threads }
  await saveDraftRecord({ id: draft.id, doc: draft.doc, threads: draft.threads })

  return draft
}
