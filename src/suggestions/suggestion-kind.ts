/**
 * Die Art eines Vorschlags wird nicht gespeichert, sondern aus seinen Auszeichnungen im
 * Dokument gelesen: sie ist das, was zu entscheiden ansteht, und das steht im Dokument.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { markupIdentitiesOf } from './suggestion-markup'
import type { BlockTypeChange } from './suggestion-markup'

export type SuggestionKind = 'insert' | 'delete' | 'replace' | 'setBlockType'

/** Ohne Auszeichnung im Dokument gibt es keine Art — der Vorschlag steht dort nicht mehr. */
export function findSuggestionKind(
  doc: ProseMirrorNode,
  suggestionId: string,
): SuggestionKind | null {
  let inserts = false
  let deletes = false
  let changesBlockType = false

  doc.descendants((node) => {
    const blockTypeChange = node.attrs.blockTypeChange as BlockTypeChange | null
    if (blockTypeChange?.suggestionId === suggestionId) changesBlockType = true

    if (!markupIdentitiesOf(node, 'suggestionId').includes(suggestionId)) return true
    inserts ||= node.marks.some((mark) => mark.type.name === 'insertion')
    deletes ||= node.marks.some((mark) => mark.type.name === 'deletion')

    return true
  })

  if (changesBlockType) return 'setBlockType'
  if (inserts && deletes) return 'replace'
  if (inserts) return 'insert'

  return deletes ? 'delete' : null
}
