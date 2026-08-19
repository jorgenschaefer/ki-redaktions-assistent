/**
 * Der Bereich einer Kennung: von ihrer ersten bis zu ihrer letzten Marke, samt allem, was
 * dazwischen unmarkiert steht. Unmarkiertes im Inneren gehört dazu, weil es dort im
 * Regelbetrieb entsteht — der Wächter nimmt getipptem Text die Auszeichnung ab, und ein
 * Vorschlag bekommt so Löcher.
 *
 * Eine Berechnung für alle, die sie brauchen: der Umbruchschutz, der festgehaltene Wortlaut
 * eines Vorschlags, die markierte Stelle eines Threads und die Veralten-Erkennung. Eigene
 * Fassungen wichen an den Rändern voneinander ab, und die Ränder sind hier die ganze Sache.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { Mappable } from '@tiptap/pm/transform'
import {
  markupIdentitiesOf,
  markupIdentityAttributes,
  type MarkupIdentityAttribute,
} from './suggestion-markup'
import type { BlockTypeChange } from './suggestion-markup'

export type DocumentRange = { from: number; to: number }

/**
 * Ein Blockart-Vorschlag steht bewusst nicht darin: er trägt keine Marke, sondern ein Attribut
 * am Block. Sein Bereich wäre der Block selbst — eine zweite Regel unter demselben Namen.
 */
export function findMarkupRanges(
  doc: ProseMirrorNode,
  identityAttribute: MarkupIdentityAttribute,
): Map<string, DocumentRange> {
  return rangesByIdentity(doc, (child) => markupIdentitiesOf(child, identityAttribute))
}

/**
 * Der Bereich der Löschungen eines Vorschlags: von seiner ersten bis zu seiner letzten
 * `deletion`-Marke. Er steht neben dem Markenbereich, weil der festgehaltene Wortlaut allein
 * an den Löschungen hängt — die Einfügung daneben stand nie im festgeschriebenen Text, und
 * was der Redakteur hinter die letzte Löschung schreibt, gehört nicht zum Wortlaut.
 */
export function findDeletionRanges(doc: ProseMirrorNode): Map<string, DocumentRange> {
  return rangesByIdentity(doc, deletionIdentitiesOf)
}

/** Welche Kennung eine Löschung trägt, steht in der geteilten Aufstellung und nicht hier. */
function deletionIdentitiesOf(child: ProseMirrorNode): string[] {
  return child.marks
    .filter((mark) => mark.type.name === 'deletion')
    .map((mark) => mark.attrs[markupIdentityAttributes.deletion])
    .filter((identity): identity is string => typeof identity === 'string')
}

/** Je Kennung die Spanne von ihrem ersten bis zu ihrem letzten Textstück. */
function rangesByIdentity(
  doc: ProseMirrorNode,
  identitiesOf: (child: ProseMirrorNode) => string[],
): Map<string, DocumentRange> {
  const ranges = new Map<string, DocumentRange>()

  doc.descendants((block, blockPosition) => {
    if (!block.isTextblock) return true

    block.forEach((child, offset) => {
      const from = blockPosition + 1 + offset
      const to = from + child.nodeSize

      for (const identity of identitiesOf(child)) {
        const known = ranges.get(identity)
        ranges.set(identity, {
          from: known ? Math.min(known.from, from) : from,
          to: known ? Math.max(known.to, to) : to,
        })
      }
    })

    return false
  })

  return ranges
}

/**
 * Der Bereich eines Blockart-Vorschlags: der Inhalt des Blocks, an dem er hängt. Er steht
 * getrennt von den Markenbereichen, weil beides Verschiedenes misst — hier ein ganzer Block,
 * dort die Spanne zwischen zwei Marken. Wer über „Auszeichnungen“ spricht, braucht beides.
 */
export function findBlockTypeChangeRanges(doc: ProseMirrorNode): Map<string, DocumentRange> {
  const ranges = new Map<string, DocumentRange>()

  doc.descendants((block, blockPosition) => {
    if (!block.isTextblock) return true

    const change = block.attrs.blockTypeChange as Partial<BlockTypeChange> | null
    if (change?.suggestionId) {
      ranges.set(change.suggestionId, {
        from: blockPosition + 1,
        to: blockPosition + 1 + block.content.size,
      })
    }

    return false
  })

  return ranges
}

/**
 * Derselbe Bereich nach einer Änderung, eng nachgeführt: was eine Änderung unmittelbar an
 * seinen Rand setzt, gehört nicht mehr dazu. Verschwindet der Bereich ganz, vertauschten sich
 * seine Grenzen — dann steht er hier als leer da statt als verkehrt herum.
 */
export function mappedTightly(range: DocumentRange, mapping: Mappable): DocumentRange {
  const from = mapping.map(range.from, 1)

  return { from, to: Math.max(from, mapping.map(range.to, -1)) }
}
