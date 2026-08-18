import { createEmptyDocument } from '@/editor/document'
import type { Draft, NewDraft } from './draft'
import { createDraftRecord } from './draft-storage'

/**
 * Ein neuer Draft beginnt mit dem leeren Dokument des geteilten Schemas — nicht mit einem
 * geschriebenen JSON-Literal, das schweigend von diesem Schema abweichen könnte.
 */
export async function createDraft(newDraft: NewDraft): Promise<Draft> {
  return createDraftRecord(newDraft, createEmptyDocument())
}
