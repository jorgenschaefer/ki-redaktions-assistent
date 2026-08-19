/**
 * Die Invariante, die jede Änderung an Auszeichnungen einhalten muss: ein Vorschlag liegt in
 * genau einem Block, bildet dort einen Bereich, und in diesem Bereich liegt kein zweiter
 * Vorschlag. Unmarkierter Nutzertext im Inneren ist ausdrücklich erlaubt — er entsteht im
 * Regelbetrieb, sobald jemand im Bearbeiten-Modus in einen Vorschlag hineinschreibt.
 *
 * Die Mechanik-Prüfungen rufen sie nach jeder Änderung an Auszeichnungen auf.
 *
 * Über den Thread-Anker sagt sie nur, dass er eine Kennung trägt: wie weit ein Anker reichen
 * darf, entscheidet das Kommentieren, nicht der Vorschlag.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { markupIdentityAttributes } from './suggestion-markup'
import type { BlockTypeChange } from './suggestion-markup'

/** Ein Textstück, das die Marken eines Vorschlags trägt. */
type MarkedSpan = { from: number; to: number }

export function findSuggestionInvariantViolations(doc: ProseMirrorNode): string[] {
  const blocks = blocksBySuggestion(doc)
  const spans = [...markedSpansBySuggestion(doc)]

  // Ein über mehrere Blöcke verteilter Vorschlag ist schon gemeldet; sein Bereich reichte
  // über die Blockgrenze und meldete jeden Vorschlag dazwischen ein zweites Mal.
  const confined = new Map(spans.filter(([suggestionId]) => blocks.get(suggestionId)?.size === 1))

  return [
    ...findDoubleMarkings(doc),
    ...findSpreadSuggestions(blocks),
    ...findOverlappingSuggestions(confined),
    ...findIncompleteMarkup(doc),
  ]
}

/** Ein Zeichen kann nicht zugleich hinzugefügt und entfernt werden. */
function findDoubleMarkings(doc: ProseMirrorNode): string[] {
  const violations: string[] = []

  doc.descendants((node) => {
    const names = node.marks.map((mark) => mark.type.name)
    if (names.includes('insertion') && names.includes('deletion')) {
      violations.push(`„${node.text}“ trägt insertion und deletion zugleich.`)
    }
  })

  return violations
}

/**
 * Marken **und** Blockart-Vorschlag zählen zusammen: eine Prüfung, die nur Marken sieht,
 * bliebe grün, während ein Blockwechsel das Attribut verdoppelt oder es in einem zweiten
 * Block neben den Marken desselben Vorschlags landet.
 */
function findSpreadSuggestions(blocks: Map<string, Set<number>>): string[] {
  return [...blocks]
    .filter(([, blockStarts]) => blockStarts.size > 1)
    .map(
      ([suggestionId, blockStarts]) =>
        `Vorschlag ${suggestionId}: Auszeichnungen liegen in ${blockStarts.size} Blöcken ` +
        'statt in genau einem.',
    )
}

/**
 * Der Bereich eines Vorschlags reicht von seiner ersten bis zu seiner letzten Marke — was
 * dazwischen unmarkiert steht, gehört ihm. Ein zweiter Vorschlag darf dort nicht liegen:
 * welche Marken ein Übernehmen anfasst, wäre sonst nicht mehr eindeutig.
 *
 * Überschneiden sich zwei Bereiche, liegt die erste Marke des später beginnenden im Bereich
 * des früheren — die Bereiche zu vergleichen genügt deshalb.
 */
function findOverlappingSuggestions(spansBySuggestion: Map<string, MarkedSpan[]>): string[] {
  const ranges = [...spansBySuggestion].map(([suggestionId, spans]) => ({
    suggestionId,
    ...rangeOf(spans),
  }))

  return ranges
    .flatMap((range, index) => ranges.slice(index + 1).map((other) => [range, other] as const))
    .filter(([one, other]) => one.from < other.to && other.from < one.to)
    .map(
      ([one, other]) =>
        `Vorschläge ${one.suggestionId} und ${other.suggestionId} überschneiden sich.`,
    )
}

function rangeOf(spans: MarkedSpan[]): MarkedSpan {
  return {
    from: Math.min(...spans.map((span) => span.from)),
    to: Math.max(...spans.map((span) => span.to)),
  }
}

/**
 * Eine Auszeichnung ohne Kennung gehört zu nichts: sie ließe sich weder entscheiden noch
 * anzeigen, und in jeder Auswertung fiele sie mit allen anderen kennungslosen Auszeichnungen
 * zu einem Scheinvorschlag zusammen. Beim Blockart-Vorschlag zählt auch die Ausgangsart
 * dazu — ohne sie könnte er als einziger nie veralten.
 */
function findIncompleteMarkup(doc: ProseMirrorNode): string[] {
  const violations: string[] = []

  doc.descendants((node, position) => {
    if (node.attrs.blockTypeChange && !blockTypeChangeOf(node)) {
      violations.push(`Position ${position}: blockTypeChange ohne Kennung, Ausgangs- oder Zielart.`)
    }

    for (const mark of node.marks) {
      const attribute = markupIdentityAttributes[mark.type.name]
      if (attribute && !mark.attrs[attribute]) {
        violations.push(`Position ${position}: ${mark.type.name} ohne ${attribute}.`)
      }
    }
  })

  return violations
}

/** Die Blöcke, in denen ein Vorschlag ausgezeichnet ist — als Marke wie als Blockart-Vorschlag. */
function blocksBySuggestion(doc: ProseMirrorNode): Map<string, Set<number>> {
  const blocks = new Map<string, Set<number>>()
  const note = (suggestionId: string, blockStart: number) =>
    blocks.set(suggestionId, (blocks.get(suggestionId) ?? new Set()).add(blockStart))

  eachTextblock(doc, (block, position) => {
    const blockTypeChange = blockTypeChangeOf(block)
    if (blockTypeChange) note(blockTypeChange.suggestionId, position)

    block.forEach((child) => {
      for (const suggestionId of suggestionIdsOf(child)) note(suggestionId, position)
    })
  })

  return blocks
}

/** Die markierten Textstücke, nach Vorschlagskennung gebündelt. */
function markedSpansBySuggestion(doc: ProseMirrorNode): Map<string, MarkedSpan[]> {
  const spans = new Map<string, MarkedSpan[]>()

  eachTextblock(doc, (block, position) => {
    block.forEach((child, offset) => {
      const from = position + 1 + offset
      for (const suggestionId of suggestionIdsOf(child)) {
        const own = spans.get(suggestionId) ?? []
        spans.set(suggestionId, [...own, { from, to: from + child.nodeSize }])
      }
    })
  })

  return spans
}

function eachTextblock(doc: ProseMirrorNode, visit: (block: ProseMirrorNode, position: number) => void) {
  doc.descendants((node, position) => {
    if (!node.isTextblock) return true
    visit(node, position)

    return false
  })
}

/** Ein vollständiger Blockart-Vorschlag; unvollständige meldet `findIncompleteMarkup`. */
function blockTypeChangeOf(node: ProseMirrorNode): BlockTypeChange | null {
  const change = node.attrs.blockTypeChange as Partial<BlockTypeChange> | null
  if (!change?.suggestionId || !change.from || !change.to) return null

  return { suggestionId: change.suggestionId, from: change.from, to: change.to }
}

/** Die Vorschläge, zu denen ein Textstück gehört; kennungslose meldet `findIncompleteMarkup`. */
function suggestionIdsOf(node: ProseMirrorNode): string[] {
  return node.marks
    .filter((mark) => markupIdentityAttributes[mark.type.name] === 'suggestionId')
    .map((mark) => mark.attrs.suggestionId)
    .filter((suggestionId): suggestionId is string => typeof suggestionId === 'string')
}
