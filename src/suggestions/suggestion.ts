/**
 * Der Vorschlag als Entität am Thread — das, was neben dem Dokument steht. Wortlaut,
 * Ausgangsblockart und Vorhandensein eines offenen Vorschlags stehen im Dokument; hier steht
 * allein, was nach dem Schreiben nicht mehr zurückgenommen wird.
 */
import type { BlockKind } from './suggestion-markup'

export const suggestionStatuses = ['pending', 'accepted', 'rejected'] as const

export type SuggestionStatus = (typeof suggestionStatuses)[number]

/**
 * Der Protokollschnappschuss: Vorschlagsart und der Text, der den Vorschlag kennzeichnet.
 * Er entsteht beim Entscheiden, weil danach keine Auszeichnung mehr im Dokument steht, aus
 * der sich beides ableiten ließe — die Karte zeigt sonst einen Eintrag ohne Inhalt.
 *
 * Die Blockarten stehen als Domänenwerte darin und nicht als fertiger Satz: wie „Absatz →
 * Überschrift 2“ geschrieben wird, entscheidet die Karte, nicht die Datenbank.
 */
export type DecisionSnapshot =
  | { kind: 'insert'; insertedText: string }
  | { kind: 'delete'; deletedText: string }
  | { kind: 'replace'; deletedText: string; insertedText: string }
  | { kind: 'setBlockType'; from: BlockKind; to: BlockKind }

/**
 * `status` ist Protokoll und keine Steuergröße: ob ein Vorschlag noch zu entscheiden ist,
 * entscheiden seine Auszeichnungen im Dokument.
 */
export type Suggestion = {
  id: string
  reason: string
  status: SuggestionStatus
  createdAt: Date
  decision: DecisionSnapshot | null
}
