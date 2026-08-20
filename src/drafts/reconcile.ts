/**
 * Der Abgleich zwischen dem gespeicherten Dokument und den Zeilen daneben, einmal beim Laden
 * und auf dem Server: eine offene Vorschlagszeile ohne Auszeichnung im Dokument ist keine mehr.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Transform } from '@tiptap/pm/transform'
import { editorSchema } from '@/editor/extensions'
import type { EditorDocument } from '@/editor/document'
import { blockTypeChangeOf, markupIdentityAttributeOf } from '@/suggestions/suggestion-markup'
import type { MarkupIdentityAttribute } from '@/suggestions/suggestion-markup'
import { findBlockTypeChangeRanges, findMarkupRanges } from '@/suggestions/suggestion-range'
import type { Thread } from '@/threads/thread'

export type ReconciledDraft = { doc: EditorDocument; threads: Thread[]; changed: boolean }

export function reconcile(doc: EditorDocument, threads: Thread[]): ReconciledDraft {
  const node = editorSchema.nodeFromJSON(doc)
  const marked = markedSuggestionIds(node)
  const rows = threads.flatMap((thread) => thread.suggestions)
  const open = new Set(rows.filter(({ status }) => status === 'pending').map(({ id }) => id))

  // Eine offene Zeile ohne Auszeichnung ist keine mehr; eine entschiedene bleibt als Protokoll
  // stehen, auch wenn im Dokument nichts mehr von ihr steht.
  const reconciledThreads = threads.map((thread) => ({
    ...thread,
    suggestions: thread.suggestions.filter(
      (suggestion) => suggestion.status !== 'pending' || marked.has(suggestion.id),
    ),
  }))

  // Was keiner **offenen** Zeile gehört, hat im Dokument nichts mehr zu suchen: entweder gibt
  // es die Zeile nicht, oder sie ist längst entschieden und nur noch Protokoll. Ankermarken
  // werden dabei allein gegen die Thread-Zeilen gehalten, nie gegen die Vorschlagszeilen.
  const known = new Set(threads.map(({ id }) => id))
  const cleaned = withoutMarkupOf(node, {
    suggestionId: new Set([...marked].filter((suggestionId) => !open.has(suggestionId))),
    threadId: new Set(
      [...findMarkupRanges(node, 'threadId').keys()].filter((threadId) => !known.has(threadId)),
    ),
  })

  const kept = reconciledThreads.flatMap((thread) => thread.suggestions)
  const changed = cleaned !== node || kept.length !== rows.length

  return { doc: cleaned === node ? doc : cleaned.toJSON(), threads: reconciledThreads, changed }
}

/**
 * Die Kennungen, die im Dokument ausgezeichnet sind — Marken **und** Blockart-Vorschlag. Wer
 * nur die Marken zählte, löschte beim Laden jede offene Blockart-Zeile: sie trägt als einzige
 * keine.
 */
function markedSuggestionIds(doc: ProseMirrorNode): Set<string> {
  return new Set([
    ...findMarkupRanges(doc, 'suggestionId').keys(),
    ...findBlockTypeChangeRanges(doc).keys(),
  ])
}

/**
 * Dasselbe Dokument ohne die Auszeichnungen dieser Kennungen. Der **Text** bleibt dabei
 * unangetastet: eine Auszeichnung zu entfernen ist weder ein Übernehmen noch ein Verwerfen —
 * es gibt keine Zeile mehr, die eines von beidem festhalten könnte.
 *
 * Weder Marken noch Attribute verschieben Positionen, deshalb bleiben die im Ausgangsdokument
 * gemessenen Stellen über die ganze Umformung hinweg gültig.
 */
function withoutMarkupOf(
  doc: ProseMirrorNode,
  stripped: Record<MarkupIdentityAttribute, Set<string>>,
): ProseMirrorNode {
  const transform = new Transform(doc)

  doc.descendants((node, position) => {
    if (strippedBlockTypeChange(node, stripped.suggestionId)) {
      transform.setNodeAttribute(position, 'blockTypeChange', null)
    }

    for (const mark of node.marks) {
      const attribute = markupIdentityAttributeOf(mark.type.name)
      if (attribute && strippedIdentity(mark.attrs[attribute], stripped[attribute])) {
        transform.removeMark(position, position + node.nodeSize, mark)
      }
    }

    return true
  })

  return transform.doc
}

/**
 * Ein unvollständiges Attribut gehört fort wie eines ohne Kennung — und weil `blockTypeChangeOf`
 * dieselbe Lesart auch dem Bereich gibt, gilt es oben schon als nicht ausgezeichnet: die offene
 * Zeile fällt im selben Durchgang mit. Läsen beide verschieden, bliebe sie als Karte ohne
 * Textstelle stehen und verschwände erst beim nächsten Laden.
 */
function strippedBlockTypeChange(node: ProseMirrorNode, stripped: Set<string>): boolean {
  if (!node.attrs.blockTypeChange) return false

  const change = blockTypeChangeOf(node)

  return !change || stripped.has(change.suggestionId)
}

/**
 * Eine Auszeichnung ohne Kennung gehört zu keiner Zeile und kann zu keiner mehr gehören: sie
 * ist damit immer eine ohne Zeile.
 */
function strippedIdentity(identity: unknown, stripped: Set<string>): boolean {
  return typeof identity !== 'string' || stripped.has(identity)
}
