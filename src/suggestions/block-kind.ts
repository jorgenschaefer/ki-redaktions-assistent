/**
 * Die Übersetzung zwischen der Blockart eines Vorschlags und den Knoten des Schemas. Sie ist
 * nötig, weil beide dasselbe verschieden zählen: der Vorschlag kennt `heading2` und
 * `heading3` als eigene Arten, das Schema kennt einen Überschriftsknoten mit einer Stufe.
 */
import type { Attrs, NodeType, Node as ProseMirrorNode, Schema } from '@tiptap/pm/model'

/**
 * Die drei Blockarten, zwischen denen ein Vorschlag wechseln kann. Sie stehen hier und nicht
 * bei den Marken: es ist Domänenvokabular, das auch der Rand zum Modell braucht — und der darf
 * die Markenmechanik nicht mitziehen.
 */
export const blockKinds = ['paragraph', 'heading2', 'heading3'] as const

export type BlockKind = (typeof blockKinds)[number]

/**
 * Wie eine Blockart heißt, wo sie zu lesen ist: am Block im Fließtext und auf der Karte, die
 * den Übergang in Worten nennt. Eine Aufstellung für beide — zwei nennten dieselbe Art
 * verschieden.
 */
export const blockKindLabels: Record<BlockKind, string> = {
  paragraph: 'Absatz',
  heading2: 'Überschrift 2',
  heading3: 'Überschrift 3',
}

/**
 * Die Blockart, die ein Vorschlag an dieser Stelle setzen dürfte. Zielfähig ist allein ein
 * Absatz oder eine Überschrift auf **oberster Ebene**: für einen Listenpunkt gibt es keine
 * Zielart, und das Schema ließe dort auch keine Überschrift zu.
 *
 * Anlegen und Entscheiden fragen dieselbe Regel — der Redakteur kann einen Block einrücken,
 * nachdem der Vorschlag entstanden ist, und ein Übernehmen ohne diese Frage meldete Erfolg,
 * ohne die Blockart zu setzen.
 */
export function targetableBlockKindAt(doc: ProseMirrorNode, position: number): BlockKind | null {
  const $block = doc.resolve(position)

  return $block.depth === 1 ? blockKindOf($block.parent) : null
}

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

/**
 * Die Gegenrichtung: der Knoten, den eine Blockart im Schema meint. Sie liest dieselbe
 * Aufstellung wie der Hinweg — eine zweite Tabelle daneben wiche still von ihr ab, sobald
 * eine Stufe dazukäme.
 */
export function blockNodeFor(
  schema: Schema,
  kind: BlockKind,
): { type: NodeType; attrs: Attrs | null } {
  const level = headingLevelByBlockKind.get(kind)

  return level === undefined
    ? { type: schema.nodes.paragraph, attrs: null }
    : { type: schema.nodes.heading, attrs: { level } }
}

const headingLevelByBlockKind = new Map(
  Object.entries(blockKindByHeadingLevel).map(([level, kind]) => [kind, Number(level)]),
)
