/**
 * Der Ladeweg eines Drafts: er holt den gespeicherten Stand und gleicht ihn ab, bevor der
 * Editor entsteht.
 *
 * Was der Abgleich bereinigt, schreibt er auch zurück. Ohne das fände der nächste Ladevorgang
 * denselben Widerspruch wieder vor, und das gespeicherte Dokument bliebe dauerhaft uneins mit
 * den gespeicherten Zeilen.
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
