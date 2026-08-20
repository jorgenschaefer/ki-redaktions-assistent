/**
 * Das Kommando, das eine Änderungsanweisung in Auszeichnungen übersetzt: es löst das Zitat
 * innerhalb der markierten Stelle auf, schneidet den gemeinsamen Anfang und das gemeinsame
 * Ende von Zitat und Ersatz ab und setzt auf den Rest die Marken.
 *
 * Es ist kein ProseMirror-`Command`: mehrere Anweisungen einer Antwort werden nacheinander
 * gegen den jeweils fortgeschriebenen Stand geprüft, und was dabei entstanden ist, braucht
 * der Aufrufer als Angabe — nicht als Wahrheitswert. Deshalb gibt es den neuen Zustand und
 * den entstandenen Vorschlag zurück und kommt ohne `EditorView` aus.
 */
import type { Mark, Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { EditorState, Transaction } from '@tiptap/pm/state'
import { targetableBlockKindAt } from './block-kind'
import { committedText, committedTextProjection } from './committed-text'
import { findSuggestionKind, type SuggestionKind } from './suggestion-kind'
import type { BlockKind } from './block-kind'
import { markupMarkNames } from './suggestion-markup'
import { suggestionCommandMeta } from './suggestion-markup-guard'
import { findMarkupRanges, type DocumentRange } from './suggestion-range'

/** Die Form, in der eine Änderung hereinkommt — woher sie stammt, weiß dieses Modul nicht. */
export type ChangeInstruction =
  | { type: 'text'; quote: string; replacement: string; reason: string }
  | { type: 'block'; quote: string; blockType: BlockKind; reason: string }

/**
 * Der entstandene Vorschlag. Seine Kennung entsteht hier und steht damit in den Marken,
 * bevor es eine Vorschlagszeile gibt; die Begründung wird durchgereicht, weil im Dokument
 * kein Platz für sie ist.
 */
export type NewSuggestion = { id: string; kind: SuggestionKind; reason: string }

/**
 * Benannt und unterscheidbar, weil der Aufrufer sagen muss, welche Anweisung warum verfiel.
 *
 * `no-change` fängt die Anweisung ab, von der nach dem Abschneiden nichts übrig bleibt:
 * ohne sie entstünde ein Vorschlag ganz ohne Auszeichnung, den niemand entscheiden könnte
 * und den das nächste Laden stillschweigend wieder wegräumte.
 *
 * `crosses-block-boundary` und `line-break-in-replacement` sind dieselbe Regel von ihren
 * beiden Enden her: eine Änderung liegt in **einem** Textblock. Sie bleiben getrennt, weil
 * der Thread sagen muss, welches Ende die Anweisung verfehlt hat.
 */
export type ChangeRejection =
  | 'quote-not-found'
  | 'quote-ambiguous'
  | 'crosses-block-boundary'
  | 'line-break-in-replacement'
  | 'overlaps-pending'
  | 'block-in-list-item'
  | 'no-change'

/**
 * Die markierte Stelle kommt mit zurück, weil sie sich beim Auszeichnen verschoben hat: die
 * nächste Anweisung derselben Antwort wird gegen den Stand **nach** dieser geprüft und
 * suchte ihr Zitat sonst in einer Spanne, die den Text nicht mehr deckt — und bekäme „Zitat
 * nicht gefunden“ für ein Zitat, das dasteht.
 *
 * Der Zustand steht neben der Transaktion, weil beide gebraucht werden: die nächste Anweisung
 * wird gegen den Zustand geprüft, und ein laufender Editor muss die Transaktion an seine
 * Ansicht schicken — ein von außen gesetzter Zustand ginge an seinen Zuhörern vorbei.
 */
export type SuggestChangeOutcome =
  | {
      ok: true
      state: EditorState
      transaction: Transaction
      markedPlace: DocumentRange
      suggestion: NewSuggestion
    }
  | { ok: false; rejection: ChangeRejection }

/**
 * Das Zitat wird **allein** in der markierten Stelle gesucht und muss dort genau einmal
 * vorkommen — gesucht wird im festgeschriebenen Text, weil das Modell genau ihn gesehen hat.
 */
export function suggestChange(
  state: EditorState,
  instruction: ChangeInstruction,
  markedPlace: DocumentRange,
): SuggestChangeOutcome {
  // Ein leeres Zitat hat keine Stelle, an der es läge: es käme in jedem Text vor und in
  // einem leeren sogar genau einmal — dort ohne jeden Block, in den die Änderung gehörte.
  if (instruction.quote.length === 0) return rejected('quote-not-found')

  // Ein Zeilenumbruch im Ersatz stünde nach dem Übernehmen mitten in einem Textblock, und im
  // festgeschriebenen Text bedeutete er dort eine Blockgrenze, unter der keine liegt. Geprüft
  // wird vor dem Auflösen des Zitats: ob der Ersatz taugt, hängt an keinem Dokument.
  if (instruction.type === 'text' && instruction.replacement.includes('\n')) {
    return rejected('line-break-in-replacement')
  }

  const projection = committedTextProjection(state.doc, markedPlace)
  const start = projection.text.indexOf(instruction.quote)
  if (start < 0) return rejected('quote-not-found')
  if (start !== projection.text.lastIndexOf(instruction.quote)) return rejected('quote-ambiguous')

  const quoted = projection.rangeOf(start, instruction.quote.length)
  if (!inOneTextblock(state.doc, quoted)) return rejected('crosses-block-boundary')

  return instruction.type === 'text'
    ? suggestTextChange(state, instruction, quoted, markedPlace)
    : suggestBlockTypeChange(state, instruction, quoted, markedPlace)
}

/**
 * Ein Vorschlag ändert Text ausschließlich innerhalb eines Textblocks. Ein Zitat, das darüber
 * hinausreicht, ist an dem Zeilenumbruch erkennbar, den die Projektion an jede Blockgrenze
 * setzt — gemessen wird trotzdem am Dokument, weil dort die Entscheidung fällt.
 */
function inOneTextblock(doc: ProseMirrorNode, range: DocumentRange): boolean {
  return doc.resolve(range.from).sameParent(doc.resolve(range.to))
}

function suggestTextChange(
  state: EditorState,
  instruction: Extract<ChangeInstruction, { type: 'text' }>,
  quoted: DocumentRange,
  markedPlace: DocumentRange,
): SuggestChangeOutcome {
  const { deletion, insertion } = withoutCommonEnds(instruction.quote, instruction.replacement)
  if (deletion.length === 0 && insertion.length === 0) return rejected('no-change')

  // Was übrig bleibt, ist ein Stück des Zitats — sein Bereich wird deshalb in der Projektion
  // des Zitats gesucht und nicht ein zweites Mal im ganzen Text.
  const change = committedTextProjection(state.doc, quoted).rangeOf(deletion.at, deletion.length)
  if (overlapsOpenSuggestion(state.doc, change)) return rejected('overlaps-pending')

  // Die Formatierung wird am unberührten Dokument abgelesen, bevor die Löschmarke steht: sie
  // ist die des Zitats und nicht die der Auszeichnungen, die gleich darüberkommen.
  const formatting = quotedFormattingAt(state.doc, quoted, change.to)

  const suggestionId = crypto.randomUUID()
  const transaction = suggestionTransaction(state)
  if (deletion.length > 0) markDeletion(transaction, change, suggestionId)
  if (insertion.length > 0) {
    markInsertion(transaction, change.to, insertion, suggestionId, formatting)
  }

  return created(state, transaction, { suggestionId, markedPlace, reason: instruction.reason })
}

/**
 * Ein Blockart-Vorschlag trägt als einziger keine Marke, sondern ein Attribut an dem Block,
 * den das Zitat enthält. Zielfähig ist allein ein Absatz oder eine Überschrift auf oberster
 * Ebene: für einen Listenpunkt gibt es keine Zielart, und eine vorgeschlagene Listenstruktur
 * gibt es nicht.
 */
function suggestBlockTypeChange(
  state: EditorState,
  instruction: Extract<ChangeInstruction, { type: 'block' }>,
  quoted: DocumentRange,
  markedPlace: DocumentRange,
): SuggestChangeOutcome {
  const $block = state.doc.resolve(quoted.from)
  const from = targetableBlockKindAt(state.doc, quoted.from)
  if (!from) return rejected('block-in-list-item')

  // Für dieses Attribut hat ein Block genau einen Platz. Eine zweite Anweisung überschriebe
  // die erste, deren Vorschlag damit ohne Entscheidung und ohne Spur verschwände.
  if ($block.parent.attrs.blockTypeChange) return rejected('overlaps-pending')
  if (from === instruction.blockType) return rejected('no-change')

  const suggestionId = crypto.randomUUID()
  const transaction = suggestionTransaction(state).setNodeAttribute(
    $block.before(),
    'blockTypeChange',
    { suggestionId, from, to: instruction.blockType },
  )

  return created(state, transaction, { suggestionId, markedPlace, reason: instruction.reason })
}

/**
 * Jede Transaktion dieses Moduls trägt den Marker des Markenwächters: allein sie darf
 * Auszeichnungen setzen, jeder anderen nimmt er sie wieder ab. Er steht an dieser **einen**
 * Stelle, damit kein Kommando ihn vergessen kann — beim Blockart-Vorschlag fiele das nicht
 * einmal auf, weil das Setzen eines Attributs keinen Inhalt einfügt, an dem der Wächter heute
 * ansetzt.
 */
function suggestionTransaction(state: EditorState): Transaction {
  return state.tr.setMeta(suggestionCommandMeta, true)
}

/**
 * Der gemeinsame Anfang und das gemeinsame Ende gehören nicht zur Änderung: ohne das
 * Abschneiden stünde jede Einfügung als Ersetzung da, und der Redakteur müsste die Löschung
 * eines Wortes annehmen, das sich gar nicht ändert.
 */
function withoutCommonEnds(quote: string, replacement: string) {
  // Gezählt wird in Zeichen, gemessen in Positionen: „😀“ und „😁“ teilen sich ihre erste
  // Hälfte, und ein Schnitt dazwischen ließe zwei halbe Zeichen im Dokument stehen.
  const quoted = [...quote]
  const replaced = [...replacement]
  const sharedAt = (index: number) => quoted[index] === replaced[index]
  const sharedFromEnd = (offset: number) => quoted.at(-1 - offset) === replaced.at(-1 - offset)

  let prefix = 0
  while (prefix < quoted.length && prefix < replaced.length && sharedAt(prefix)) prefix += 1

  let suffix = 0
  while (
    suffix < quoted.length - prefix &&
    suffix < replaced.length - prefix &&
    sharedFromEnd(suffix)
  ) {
    suffix += 1
  }

  const deleted = quoted.slice(prefix, quoted.length - suffix).join('')

  return {
    deletion: { at: quoted.slice(0, prefix).join('').length, length: deleted.length },
    insertion: replaced.slice(prefix, replaced.length - suffix).join(''),
  }
}

/**
 * Gemessen wird am abgeschnittenen Bereich und nicht am ganzen Zitat: was abgeschnitten
 * wurde, bekommt keine Marke und darf deshalb neben einem offenen Vorschlag liegen.
 *
 * Ein Vorschlag, der einen anderen überschnitte, wäre beim Übernehmen nicht mehr eindeutig —
 * welche Marke zu wem gehört, ließe sich nicht mehr sagen.
 */
function overlapsOpenSuggestion(doc: ProseMirrorNode, change: DocumentRange): boolean {
  return [...findMarkupRanges(doc, 'suggestionId').values()].some(
    (open) => change.from < open.to && open.from < change.to,
  )
}

/**
 * Der festgehaltene Wortlaut ist der festgeschriebene Text des Bereichs, den die Marken
 * überdecken — nicht das Zitat der Anweisung. Genau diesen Bereich misst die
 * Veralten-Erkennung später wieder; das ungeschnittene Zitat wäre schon im Augenblick des
 * Anlegens ein anderer Text.
 */
function markDeletion(transaction: Transaction, range: DocumentRange, suggestionId: string) {
  const quotedText = committedText(transaction.doc, range)
  const deletion = transaction.doc.type.schema.marks.deletion.create({ suggestionId, quotedText })

  transaction.addMark(range.from, range.to, deletion)
}

/**
 * Der Ersatz trägt die Formatierung des Textes, den er ersetzt. Ohne sie stünde er
 * unformatiert daneben: aus einem fetten Wort würde beim Übernehmen ein halb fettes, und
 * schon der Diff schlüge eine Formatänderung vor, die in keiner Anweisung steht —
 * vorgeschlagen wird Text, keine Auszeichnung.
 */
function markInsertion(
  transaction: Transaction,
  at: number,
  insertion: string,
  suggestionId: string,
  formatting: readonly Mark[],
) {
  const schema = transaction.doc.type.schema
  const insertionMark = schema.marks.insertion.create({ suggestionId })

  transaction.insert(at, schema.text(insertion, [...formatting, insertionMark]))
}

/**
 * Die Formatierung des Zitats an der Stelle, an der der Ersatz steht: abgelesen am
 * Zitatzeichen vor dieser Stelle, und bei einem Ersatz, der dem Zitat vorangeht, an seinem
 * ersten. Aus dem Text **vor** dem Zitat darf sie nie kommen — der ändert sich nicht, und
 * seine Auszeichnung wäre am Ersatz erfunden.
 *
 * Reicht das Zitat über eine Formatgrenze, gewinnt damit die Formatierung an seinem Ende.
 * Eine Regel für zwei verschieden ausgezeichnete Hälften muss gewählt werden, und dies ist
 * die einzige, die ohne einen zweiten Fall auskommt.
 *
 * Die Ankermarke des Threads bleibt draußen wie jede Auszeichnung dieses Moduls: sie gehört
 * keinem Nachbarn, sondern dem Thread, in dessen markierter Stelle der Vorschlag entsteht.
 */
function quotedFormattingAt(doc: ProseMirrorNode, quoted: DocumentRange, at: number): Mark[] {
  const quotedCharacter = at > quoted.from ? at - 1 : at
  const marks = doc.nodeAt(quotedCharacter)?.marks ?? []

  return marks.filter((mark) => !markupMarkNames.includes(mark.type.name))
}

/**
 * Die Art wird aus den Auszeichnungen gelesen, die tatsächlich im Dokument stehen, und nicht
 * aus dem eingeschlagenen Weg — sonst berichtete das Kommando etwas anderes, als es getan hat.
 */
function created(
  before: EditorState,
  transaction: Transaction,
  of: { suggestionId: string; markedPlace: DocumentRange; reason: string },
): SuggestChangeOutcome {
  const state = before.apply(transaction)
  const kind = findSuggestionKind(state.doc, of.suggestionId)
  if (!kind) throw new Error('Das Kommando hat keine Auszeichnung gesetzt.')

  return {
    ok: true,
    state,
    transaction,
    markedPlace: grownWith(of.markedPlace, transaction),
    suggestion: { id: of.suggestionId, kind, reason: of.reason },
  }
}

/**
 * Die markierte Stelle wächst um das mit, was das Kommando in sie hineingeschrieben hat:
 * beide Ränder werden nach außen abgebildet, damit eine Einfügung genau an der Grenze noch
 * dazugehört.
 */
function grownWith(place: DocumentRange, transaction: Transaction): DocumentRange {
  return {
    from: transaction.mapping.map(place.from, -1),
    to: transaction.mapping.map(place.to, 1),
  }
}

function rejected(rejection: ChangeRejection): SuggestChangeOutcome {
  return { ok: false, rejection }
}
