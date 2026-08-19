/**
 * Der festgeschriebene Text: das Dokument ohne offene Einfügungen und mit offenen
 * Löschungen — also der Text, wie er ohne die Vorschläge dasteht. Er ist die einzige
 * Textquelle für alles, was Text mit Text vergleicht: der verankerte Wortlaut, der
 * festgehaltene Wortlaut eines Vorschlags und das Auflösen eines Zitats.
 *
 * Blockgrenzen sind Trenner: `n` Textblöcke ergeben `n−1` Zeilenumbrüche. Damit ist ein
 * Zitat, das über eine Blockgrenze reicht, an seinem Zeilenumbruch erkennbar.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { DocumentRange } from './suggestion-range'

/**
 * Der Text und der Weg zurück ins Dokument: zu jedem Versatz im Text die Position, an der
 * sein Zeichen dort steht. Beides entsteht in einem Durchgang, weil es dasselbe Wissen ist —
 * eine zweite Berechnung der Positionen wiche genau dort ab, wo die Projektion etwas
 * überspringt, und das ist der einzige Fall, auf den es ankommt.
 */
export type CommittedTextProjection = {
  text: string
  rangeOf: (start: number, length: number) => DocumentRange
}

export function committedText(doc: ProseMirrorNode, range?: DocumentRange): string {
  return committedTextProjection(doc, range).text
}

export function committedTextProjection(
  doc: ProseMirrorNode,
  range?: DocumentRange,
): CommittedTextProjection {
  const pieces = committedPieces(doc, range ?? { from: 0, to: doc.content.size })

  return { text: pieces.map((piece) => piece.text).join(''), rangeOf: rangeIn(pieces) }
}

/**
 * Ein Stück Projektion und die Dokumentposition seines ersten Zeichens. Der Trenner ist
 * eines wie jedes andere; seine Position ist das Ende des Blocks vor ihm, denn dorthin
 * gehört, was jemand an der Blockgrenze ansetzt.
 */
type CommittedPiece = { text: string; from: number }

function committedPieces(doc: ProseMirrorNode, range: DocumentRange): CommittedPiece[] {
  const pieces: CommittedPiece[] = []
  let blockBefore: number | null = null

  doc.descendants((block, blockPosition) => {
    if (!block.isTextblock) return true

    const from = blockPosition + 1
    const to = from + block.content.size
    if (from > range.to || to < range.from) return false

    // Das Ende steht am Block und nicht am letzten Stück: steuert ein Block zur Projektion
    // nichts bei — weil sein Text ganz unter einer offenen Einfügung liegt oder der Bereich
    // ihn wegschneidet —, säße der Trenner sonst an dessen **Anfang**. Ein Zitat über die
    // Blockgrenze fiele dann in den Block davor, statt als blockübergreifend aufzufallen.
    if (blockBefore !== null) pieces.push({ text: '\n', from: blockBefore })
    pieces.push(...committedPiecesOfBlock(block, from, range))
    blockBefore = to

    return false
  })

  return pieces
}

/**
 * Vor dem Text steht ein leeres Stück, damit auch ein Block ohne festgeschriebenen Text eine
 * Position hat: sonst hätte ein leerer Absatz keine, an der sich ein Vorschlag ansetzen ließe.
 */
function committedPiecesOfBlock(
  block: ProseMirrorNode,
  blockFrom: number,
  range: DocumentRange,
): CommittedPiece[] {
  const pieces: CommittedPiece[] = [{ text: '', from: blockFrom }]

  block.forEach((child, offset) => {
    if (!child.isText || !child.text) return
    if (child.marks.some((mark) => mark.type.name === 'insertion')) return

    const from = Math.max(blockFrom + offset, range.from)
    const to = Math.min(blockFrom + offset + child.nodeSize, range.to)
    if (to <= from) return

    const start = from - (blockFrom + offset)
    pieces.push({ text: child.text.slice(start, start + (to - from)), from })
  })

  return pieces
}

/**
 * Die Spanne im Dokument, die ein Stück Projektion überdeckt. Ihr Ende ist die Position
 * hinter ihrem **letzten Zeichen** und nicht die vor dem nächsten: sonst geriete eine
 * offene Einfügung, die unmittelbar dahinter steht, noch in die Spanne hinein und bekäme
 * eine Löschmarke, die ihr nicht gebührt.
 */
function rangeIn(pieces: CommittedPiece[]): (start: number, length: number) => DocumentRange {
  const positionOf = positionIn(pieces)

  return (start, length) => ({
    from: positionOf(start),
    to: length === 0 ? positionOf(start) : positionOf(start + length - 1) + 1,
  })
}

/**
 * Die Position vor dem Zeichen an diesem Versatz; hinter dem letzten die Position hinter ihm.
 *
 * Ein Versatz darüber hinaus ist ein Rechenfehler des Aufrufers und scheitert laut: still ans
 * Ende zu raten gäbe eine Position, die nach nichts aussieht, aber auf fremden Text zeigt.
 */
function positionIn(pieces: CommittedPiece[]): (offset: number) => number {
  return (offset) => {
    let seen = 0

    for (const piece of pieces) {
      if (offset < seen + piece.text.length) return piece.from + (offset - seen)
      seen += piece.text.length
    }

    const last = pieces.at(-1)
    if (!last) throw new RangeError('Die Projektion deckt keinen Block ab und hat keine Position.')
    if (offset > seen) {
      throw new RangeError(`Der Versatz ${offset} liegt jenseits der Projektion aus ${seen} Zeichen.`)
    }

    return endOf(last)
  }
}

function endOf(piece: CommittedPiece): number {
  return piece.from + piece.text.length
}
