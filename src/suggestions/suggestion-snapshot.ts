/**
 * Was ein Vorschlag im Dokument ausmacht, aus seinen Auszeichnungen gelesen: seine Art und
 * der Text beziehungsweise die Blockarten, die ihn kennzeichnen.
 *
 * Dieselbe Lesart trägt beides — was die Karte an einem offenen Vorschlag zeigt und was das
 * Entscheiden als Protokoll festhält, bevor die Auszeichnungen verschwinden. Zwei Fassungen
 * zeigten denselben Vorschlag vor und nach der Entscheidung verschieden.
 */
import type { Mark, Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { DecisionSnapshot } from './suggestion'
import type { BlockTypeChange } from './suggestion-markup'

/** Ohne Auszeichnung im Dokument gibt es nichts zu lesen: dort steht der Vorschlag nicht mehr. */
export function suggestionSnapshot(
  doc: ProseMirrorNode,
  suggestionId: string,
): DecisionSnapshot | null {
  const blockTypeChange = findBlockTypeChange(doc, suggestionId)
  if (blockTypeChange) {
    const { from, to } = blockTypeChange.change

    return { kind: 'setBlockType', from, to }
  }

  const { deletedText, insertedText } = markedTextsOf(doc, suggestionId)

  if (deletedText !== null && insertedText !== null) {
    return { kind: 'replace', deletedText, insertedText }
  }
  if (deletedText !== null) return { kind: 'delete', deletedText }
  if (insertedText !== null) return { kind: 'insert', insertedText }

  return null
}

/**
 * Der gelöschte und der eingefügte Text dieses Vorschlags in einem Durchgang, je nichts, wo er
 * keine solche Marke trägt. Gemessen wird an den Marken und nicht am Bereich zwischen ihnen:
 * was der Redakteur dazwischen selbst geschrieben hat, gehört ihm.
 */
function markedTextsOf(
  doc: ProseMirrorNode,
  suggestionId: string,
): { deletedText: string | null; insertedText: string | null } {
  const texts: Record<string, string | null> = { deletion: null, insertion: null }

  doc.descendants((block) => {
    if (!block.isTextblock) return true

    block.forEach((child) => {
      if (!child.isText) return

      for (const mark of child.marks) {
        if (mark.attrs.suggestionId !== suggestionId || !(mark.type.name in texts)) continue
        texts[mark.type.name] = (texts[mark.type.name] ?? '') + (child.text ?? '')
      }
    })

    return false
  })

  return { deletedText: texts.deletion, insertedText: texts.insertion }
}

/** Die Textstücke, die eine Marke dieses Vorschlags tragen — und nur sie. */
type MarkedSpan = { from: number; to: number; text: string; mark: Mark }

export function markedSpans(
  doc: ProseMirrorNode,
  suggestionId: string,
  markName: string,
): MarkedSpan[] {
  const spans: MarkedSpan[] = []

  doc.descendants((block, blockPosition) => {
    if (!block.isTextblock) return true

    block.forEach((child, offset) => {
      const mark = child.marks.find(
        (candidate) =>
          candidate.type.name === markName && candidate.attrs.suggestionId === suggestionId,
      )
      if (!mark || !child.isText) return

      const from = blockPosition + 1 + offset
      spans.push({ from, to: from + child.nodeSize, text: child.text ?? '', mark })
    })

    return false
  })

  return spans
}

/**
 * Der Block, an dem ein Blockart-Vorschlag hängt. Er trägt als einziger keine Marke, sondern
 * ein Attribut — wer nur nach Marken sucht, übersieht ihn.
 */
export function findBlockTypeChange(
  doc: ProseMirrorNode,
  suggestionId: string,
): { position: number; change: BlockTypeChange } | null {
  let found: { position: number; change: BlockTypeChange } | null = null

  doc.descendants((block, position) => {
    if (!block.isTextblock) return true

    const change = block.attrs.blockTypeChange as BlockTypeChange | null
    if (change?.suggestionId === suggestionId) found = { position, change }

    return false
  })

  return found
}
