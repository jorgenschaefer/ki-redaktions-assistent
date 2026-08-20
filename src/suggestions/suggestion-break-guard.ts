/**
 * Die Regel, die einen Absatzumbruch im Bereich eines offenen Vorschlags ablehnt.
 *
 * Tippen dort ist ausdrücklich erlaubt, ein Umbruch nicht: er verteilte die Löschmarken auf
 * den einen und die Einfügemarken auf den anderen Absatz — genau der Zustand, den die
 * Invariante verbietet und den keine andere Regel auffängt. Die Markenbereinigung greift nur
 * in eingefügten Inhalt, und ein Umbruch fügt nichts ein.
 *
 * Dasselbe gilt am Block eines Blockart-Vorschlags, der als einziger keine Marke trägt: sein
 * Bereich ist der Block. Ihn zu teilen ließe den Vorschlag über der Hälfte seines Textes
 * stehen, ihn mit dem Nachbarn zu verschmelzen nähme ihm sein Attribut — und beim nächsten
 * Laden verschwände die offene Vorschlagszeile lautlos, ohne je entschieden worden zu sein.
 *
 * Abgelehnt wird allein das Teilen und das Verschmelzen, nicht jeder Weg zu diesem Ergebnis.
 * Wer die Blockart von Hand setzt, nimmt dem Block sein Attribut ebenso — aber er tut es
 * absichtlich, und eine selbst gewählte Blockart gilt sofort. Der Vorschlag darauf wird
 * dadurch veraltet und ist nur noch verwerfbar; das ist ein vorgesehener Ausgang, kein
 * lautloser.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import type { Transaction } from '@tiptap/pm/state'
import { setsMarkupItself } from './suggestion-markup-guard'
import {
  findBlockTypeChangeRanges,
  findMarkupRanges,
  mappedTightly,
  type DocumentRange,
} from './suggestion-range'

export const suggestionBreakGuardKey = new PluginKey<string | null>('suggestionBreakGuard')

/**
 * Der Grund, den der Editor zeigt. Ohne ihn versickerte die Eingabe kommentarlos: die Taste
 * tut nichts, und niemand erführe warum.
 */
export const breakRejectedHint =
  'Innerhalb eines offenen Vorschlags ist kein Absatzumbruch möglich. Entscheiden Sie den ' +
  'Vorschlag zuerst.'

export function createSuggestionBreakGuard(): Plugin<string | null> {
  let announce: ((hint: string) => void) | null = null

  return new Plugin<string | null>({
    key: suggestionBreakGuardKey,

    /** Der Grund steht am Zustand, bis die nächste Änderung am Dokument ihn erledigt. */
    state: {
      init: () => null,
      apply: (transaction, hint) =>
        transaction.getMeta(suggestionBreakGuardKey) ?? (transaction.docChanged ? null : hint),
    },

    filterTransaction(transaction, state) {
      if (!breaksOpenSuggestion(transaction, state.doc)) return true

      announce?.(breakRejectedHint)

      return false
    },

    /**
     * Zugestellt wird der Grund erst danach: die abgelehnte Transaktion läuft noch, und eine
     * zweite mitten in ihrer Prüfung ginge im selben Schritt wieder verloren.
     */
    view(view) {
      announce = (hint) =>
        queueMicrotask(() => view.dispatch(view.state.tr.setMeta(suggestionBreakGuardKey, hint)))

      return { destroy: () => (announce = null) }
    },
  })
}

/**
 * Gemessen wird am Ergebnis, nicht an der Art der Bearbeitung: gleich ob Eingabetaste,
 * eingefügter Inhalt oder Rücktaste. Ausgenommen sind allein die Transaktionen, die ihre
 * Auszeichnungen selbst verantworten — ein Kommando räumt sie beim Entscheiden ab, und die
 * Undo-Historie bringt sie zurück.
 */
function breaksOpenSuggestion(transaction: Transaction, documentBefore: ProseMirrorNode): boolean {
  if (!transaction.docChanged || setsMarkupItself(transaction)) return false

  const blockTypeChangesBefore = findBlockTypeChangeRanges(documentBefore)
  const ranges = [
    ...findMarkupRanges(documentBefore, 'suggestionId').values(),
    ...blockTypeChangesBefore.values(),
  ]

  if (ranges.some((range) => splitsBlock(transaction, range))) return true

  // Verschmelzen zwei Blöcke, behält der entstandene die Attribute des vorderen — das
  // Attribut des hinteren fällt weg. Steht sein Text noch da, hat der Vorschlag lautlos
  // seine einzige Auszeichnung verloren.
  const blockTypeChangesAfter = findBlockTypeChangeRanges(transaction.doc)

  return [...blockTypeChangesBefore].some(
    ([suggestionId, range]) =>
      !blockTypeChangesAfter.has(suggestionId) &&
      textSurvives(transaction, range) &&
      mergedWithNeighbour(transaction, documentBefore, range),
  )
}

/** Geteilt ist ein Bereich, dessen Anfang und Ende danach in verschiedenen Blöcken liegen. */
function splitsBlock(transaction: Transaction, range: DocumentRange): boolean {
  const { from, to } = mappedTightly(range, transaction.mapping)

  return blockStartOf(transaction.doc, from) !== blockStartOf(transaction.doc, to)
}

/**
 * Das verschwundene Attribut allein sagt noch nicht, dass verschmolzen wurde: wer den Block
 * von Hand umtypt, setzt ihn ebenso neu und nimmt ihm sein Attribut, lässt ihn dabei aber
 * stehen, wo er stand. Eine Umtypung gilt sofort und macht den Vorschlag darauf veraltet,
 * nicht unmöglich.
 *
 * Verschmolzen ist der Block, der nicht mehr für sich steht, und das auf zwei Weisen: sein
 * Inhalt liegt danach in einem fremden Block — sein Anfang ist kein Blockanfang mehr —, oder
 * ein leerer Nachbar ist in ihm aufgegangen. Der zweite Fall lässt Anfang und Inhalt genau
 * dort, wo sie waren, und ist am Ergebnis allein nicht zu sehen; erkennbar ist er nur daran,
 * dass ein Textblock weniger dasteht.
 */
function mergedWithNeighbour(
  transaction: Transaction,
  documentBefore: ProseMirrorNode,
  range: DocumentRange,
): boolean {
  const { from } = mappedTightly(range, transaction.mapping)

  return (
    blockStartOf(transaction.doc, from) !== from ||
    textblockCount(transaction.doc) < textblockCount(documentBefore)
  )
}

/** Gezählt werden die Textblöcke selbst und nicht die Hüllen um sie: eine Aufzählung ist keiner. */
function textblockCount(doc: ProseMirrorNode): number {
  let count = 0

  doc.descendants((node) => {
    if (!node.isTextblock) return true

    count += 1

    return false
  })

  return count
}

/** Wer den Text wegwirft, wirft den Vorschlag darauf mit weg — das ist keine Teilung. */
function textSurvives(transaction: Transaction, range: DocumentRange): boolean {
  const { from, to } = mappedTightly(range, transaction.mapping)

  return to > from
}

function blockStartOf(doc: ProseMirrorNode, position: number): number {
  return doc.resolve(position).start()
}
