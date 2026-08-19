/**
 * Die Veralten-Erkennung: ob ein offener Vorschlag noch auf das Dokument passt, in dem er
 * steht. Sie ist eine reine Ableitung bei jeder Änderung — sie liest und ändert nichts, und
 * einen veralteten Vorschlag repariert sie nicht: er ist nur noch verwerfbar.
 *
 * Sie bekommt das Dokument **und** die offenen Zeilen, denn das Dokument allein genügt nicht:
 * eine Zeile, deren Auszeichnung der Redakteur gelöscht hat, wäre darin nicht mehr zu sehen.
 * Die Zeilen werden ihr gereicht, sie holt sie nicht — ohne Browser und ohne Datenbank.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { blockKindOf } from './block-kind'
import { committedText } from './committed-text'
import type { BlockTypeChange } from './suggestion-markup'
import {
  findBlockTypeChangeRanges,
  findDeletionRanges,
  findMarkupRanges,
  type DocumentRange,
} from './suggestion-range'

/**
 * Der Zustand einer offenen Vorschlagszeile: `open`, solange sie auf das Dokument passt, sonst
 * veraltet — weil der festgehaltene Wortlaut beziehungsweise die Ausgangsblockart nicht mehr
 * dasteht (`text-changed`), oder weil im Dokument überhaupt keine Auszeichnung mehr von ihr
 * steht (`markup-gone`). Beide Arten des Veraltens tragen dieselbe Folge und werden getrennt
 * benannt, weil die Karte Verschiedenes dazu zu sagen hat.
 *
 * `open` heißt „nicht veraltet“ und nicht „übernehmbar“: das Übernehmen kann auch daran
 * scheitern, dass der Block eines Blockart-Vorschlags inzwischen eingerückt ist.
 */
export type SuggestionState = 'open' | 'text-changed' | 'markup-gone'

/**
 * Veraltet ist jeder Zustand außer dem offenen — gleich, ob der Wortlaut, die Ausgangsblockart
 * oder die Auszeichnung selbst abhandengekommen ist. Was nicht mehr passt, ist nur noch
 * verwerfbar.
 */
export function isSuggestionStale(doc: ProseMirrorNode, suggestionId: string): boolean {
  return suggestionStates(doc, [suggestionId]).get(suggestionId) !== 'open'
}

/**
 * Der Zustand je offener Zeile, in einem Durchgang durch das Dokument für alle zusammen.
 */
export function suggestionStates(
  doc: ProseMirrorNode,
  openSuggestionIds: readonly string[],
): Map<string, SuggestionState> {
  const deletions = findDeletionRanges(doc)
  const blockTypeChanges = findBlockTypeChangeRanges(doc)
  const marked = findMarkupRanges(doc, 'suggestionId')

  const stateOf = (suggestionId: string): SuggestionState => {
    const deletion = deletions.get(suggestionId)
    if (deletion) return changedWording(doc, suggestionId, deletion) ? 'text-changed' : 'open'

    const blockTypeChange = blockTypeChanges.get(suggestionId)
    if (blockTypeChange) return changedBlockKind(doc, blockTypeChange) ? 'text-changed' : 'open'

    // Ohne Löschung und ohne Blockart bleibt allein die reine Einfügung. Sie hat keinen
    // festgehaltenen Wortlaut und damit nichts zu vergleichen: sie steht, solange ihre Marke
    // steht, und veraltet einzig dadurch, dass diese verschwindet.
    return marked.has(suggestionId) ? 'open' : 'markup-gone'
  }

  return new Map(openSuggestionIds.map((suggestionId) => [suggestionId, stateOf(suggestionId)]))
}

/**
 * Verglichen wird der ganze Bereich von der ersten bis zur letzten Löschmarke, samt allem, was
 * der Redakteur unmarkiert hineingeschrieben hat — nicht die Verkettung der markierten
 * Textstücke. Ein Zeichen mitten hinein lässt die Marken unberührt, und ein Vergleich über sie
 * meldete „unverändert“, während das Übernehmen die Eingabe vernichtete.
 */
function changedWording(
  doc: ProseMirrorNode,
  suggestionId: string,
  deletion: DocumentRange,
): boolean {
  return committedText(doc, deletion) !== quotedTextOf(doc, suggestionId, deletion.from)
}

/**
 * Der festgehaltene Wortlaut steht an der Löschmarke dieses Vorschlags — an seiner eigenen und
 * an keiner anderen: über demselben Text können mehrere liegen, und am fremden Wortlaut
 * gemessen sähe ein Vorschlag unverändert aus, der auf ganz anderen Text gemünzt war.
 *
 * Fehlt der Wortlaut, gibt es nichts zu vergleichen und der Vorschlag gilt als veraltet:
 * übernehmen ließe sich sonst etwas, von dem niemand mehr sagen kann, worauf es einmal passte.
 */
function quotedTextOf(doc: ProseMirrorNode, suggestionId: string, from: number): string | null {
  const deletion = doc
    .nodeAt(from)
    ?.marks.find(
      (mark) => mark.type.name === 'deletion' && mark.attrs.suggestionId === suggestionId,
    )

  return typeof deletion?.attrs.quotedText === 'string' ? deletion.attrs.quotedText : null
}

/**
 * Ein Blockart-Vorschlag hat keinen Wortlaut, sondern eine Ausgangsblockart: hat der Redakteur
 * den Block inzwischen selbst zu einer anderen Art gemacht, geht der Vorschlag von einem Stand
 * aus, den es nicht mehr gibt.
 */
function changedBlockKind(doc: ProseMirrorNode, blockTypeChange: DocumentRange): boolean {
  const block = doc.resolve(blockTypeChange.from).parent
  const change = block.attrs.blockTypeChange as BlockTypeChange | null

  return change?.from !== blockKindOf(block)
}
