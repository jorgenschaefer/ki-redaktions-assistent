/**
 * Die Übersetzung zwischen der Blockart eines Vorschlags und den Knoten des Schemas. Sie ist
 * nötig, weil beide dasselbe verschieden zählen: der Vorschlag kennt `heading2` und
 * `heading3` als eigene Arten, das Schema kennt einen Überschriftsknoten mit einer Stufe.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { BlockKind } from './suggestion-markup'

/**
 * Ohne Blockart ist ein Block kein Ziel für einen Blockart-Vorschlag: für eine Liste gibt es
 * keine Zielart, und ein Vorschlag ohne Ausgangsart könnte nie veralten.
 */
export function blockKindOf(block: ProseMirrorNode): BlockKind | null {
  if (block.type.name === 'paragraph') return 'paragraph'
  if (block.type.name !== 'heading') return null

  return blockKindByHeadingLevel[block.attrs.level] ?? null
}

/** Nur diese Stufen sind vorschlagbar; eine andere ist keine Blockart, sondern ein Fremdkörper. */
const blockKindByHeadingLevel: Record<number, BlockKind> = { 2: 'heading2', 3: 'heading3' }
