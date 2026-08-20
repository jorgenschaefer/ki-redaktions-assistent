/**
 * Bausteine für Dokumente in den Mechanik-Prüfungen. Sie stehen hier und nicht in jeder
 * Testdatei, weil die Auszeichnungen an ihnen hängen: eine zweite Fassung von `deleted`
 * setzte einen anderen Wortlaut, und die Prüfung führe an einem Dokument vorbei, das so nie
 * entsteht.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { editorSchema as schema } from '@/editor/extensions'
import { blockNodeFor } from './block-kind'
import type { BlockTypeChange } from './suggestion-markup'

export function text(value: string): ProseMirrorNode {
  return schema.text(value)
}

export function bold(value: string): ProseMirrorNode {
  return schema.text(value, [schema.marks.bold.create()])
}

/** Fett **und** kursiv: die Formatierung eines Textstücks ist eine Menge, keine einzelne Marke. */
export function boldItalic(value: string): ProseMirrorNode {
  return schema.text(value, [schema.marks.bold.create(), schema.marks.italic.create()])
}

/** Dieselbe Textstelle in der markierten Stelle eines Threads. */
export function anchored(node: ProseMirrorNode, threadId: string): ProseMirrorNode {
  return node.mark([...node.marks, schema.marks.threadAnchor.create({ threadId })])
}

/**
 * Dieselbe Textstelle, wo sie nichts weiter trägt als den Anker. Die häufigere Gestalt —
 * `anchored` daneben braucht, wer einen Anker über schon Ausgezeichnetes legt.
 */
export function anchoredText(value: string, threadId: string): ProseMirrorNode {
  return anchored(text(value), threadId)
}

export function inserted(value: string, suggestionId: string): ProseMirrorNode {
  return schema.text(value, [schema.marks.insertion.create({ suggestionId })])
}

export function deleted(value: string, suggestionId: string): ProseMirrorNode {
  return schema.text(value, [
    schema.marks.deletion.create({ suggestionId, quotedText: value }),
  ])
}

export function paragraph(...content: ProseMirrorNode[]): ProseMirrorNode {
  return schema.nodes.paragraph.create(null, content)
}

export function heading(level: 2 | 3, ...content: ProseMirrorNode[]): ProseMirrorNode {
  return schema.nodes.heading.create({ level }, content)
}

/** Ein Blockart-Vorschlag am Absatz: die Auszeichnung, die als einzige keine Marke ist. */
export function blockTypeChanged(suggestionId: string, ...content: ProseMirrorNode[]): ProseMirrorNode {
  return schema.nodes.paragraph.create({ blockTypeChange: blockTypeChangeOf(suggestionId) }, content)
}

/**
 * Derselbe Vorschlag an einer Überschrift 3: seine Ausgangsblockart steht nicht mehr da. Im
 * Editor bleibt dieser Stand nicht stehen — wer den Block dort umtypt, darf das jederzeit,
 * setzt ihn dabei aber neu und verliert sein Attribut. Aus dem Speicher kommt der Stand sehr
 * wohl herein.
 */
export function blockTypeChangedOnHeading(
  suggestionId: string,
  ...content: ProseMirrorNode[]
): ProseMirrorNode {
  return schema.nodes.heading.create(
    { level: 3, blockTypeChange: blockTypeChangeOf(suggestionId) },
    content,
  )
}

function blockTypeChangeOf(suggestionId: string): BlockTypeChange {
  return { suggestionId, from: 'paragraph', to: 'heading2' }
}

/**
 * Ein Blockart-Vorschlag mit frei gewählter Ausgangs- und Zielart. Der Block entsteht dabei
 * über dieselbe Zuordnung, die auch das Übernehmen benutzt — ein von Hand gesetzter Knoten
 * wiche von ihr ab, sobald eine Stufe dazukäme.
 */
export function blockTypeChangedFromTo(
  change: BlockTypeChange,
  ...content: ProseMirrorNode[]
): ProseMirrorNode {
  const { type, attrs } = blockNodeFor(schema, change.from)

  return type.create({ ...attrs, blockTypeChange: change }, content)
}

export function bulletList(...items: ProseMirrorNode[]): ProseMirrorNode {
  return schema.nodes.bulletList.create(
    null,
    items.map((item) => schema.nodes.listItem.create(null, item)),
  )
}

export function documentOf(...blocks: ProseMirrorNode[]): ProseMirrorNode {
  return schema.topNodeType.create(null, blocks)
}
