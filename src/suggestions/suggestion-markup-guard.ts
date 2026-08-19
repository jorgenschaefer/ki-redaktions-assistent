/**
 * Die Regel, die der Editor selbst einhält und kein Aufrufer abwählen kann: eingefügter
 * Inhalt bringt keine Auszeichnungen mit.
 *
 * Nötig ist sie, weil ProseMirror getippten Text die Marken seiner Umgebung erben lässt,
 * unabhängig von `inclusive`. Ohne sie wäre die eigene Korrektur des Nutzers innerhalb einer
 * Löschung beim Übernehmen mitgelöscht und sein Text innerhalb einer Einfügung für den
 * Zeichenzähler unsichtbar.
 */
import { isHistoryTransaction } from '@tiptap/pm/history'
import { Fragment, Slice } from '@tiptap/pm/model'
import type { MarkType, Node as ProseMirrorNode, Schema } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import type { Transaction } from '@tiptap/pm/state'
import type { Mappable } from '@tiptap/pm/transform'
import { markupMarkNames } from './suggestion-markup'

export const suggestionMarkupGuardKey = new PluginKey('suggestionMarkupGuard')

/**
 * Der Marker, mit dem die Vorschlagskommandos ihre Transaktionen kennzeichnen. Nur sie
 * dürfen Auszeichnungen setzen; jede andere Transaktion verliert sie wieder.
 */
export const suggestionCommandMeta = 'suggestionCommand'

type DocumentRange = { from: number; to: number }

export function createSuggestionMarkupGuard(): Plugin {
  return new Plugin({
    key: suggestionMarkupGuardKey,

    appendTransaction(transactions, _oldState, newState) {
      const cleanup = newState.tr
      for (const range of insertedRanges(transactions)) removeMarkupIn(cleanup, range)

      return cleanup.steps.length > 0 ? cleanup : null
    },

    props: {
      /**
       * Ohne diese Bereinigung vervielfachte Copy/Paste die Vorschlagskennung: eine Kennung,
       * zwei getrennte Bereiche, und das Übernehmen feuerte an beiden.
       */
      transformPasted(slice) {
        return new Slice(withoutMarkup(slice.content), slice.openStart, slice.openEnd)
      },
    },
  })
}

/** Derselbe Inhalt ohne Auszeichnungen; gewöhnliche Formatierung bleibt unberührt. */
function withoutMarkup(fragment: Fragment): Fragment {
  const cleaned: ProseMirrorNode[] = []

  fragment.forEach((node) => {
    const marks = node.marks.filter((mark) => !markupMarkNames.includes(mark.type.name))

    if (node.isText) {
      cleaned.push(node.mark(marks))
      return
    }

    const attrs = node.attrs.blockTypeChange ? { ...node.attrs, blockTypeChange: null } : node.attrs
    cleaned.push(node.type.create(attrs, withoutMarkup(node.content), marks))
  })

  return Fragment.fromArray(cleaned)
}

/** Die von den Step-Maps tatsächlich eingefügten Bereiche, im fertigen Dokument gemessen. */
function insertedRanges(transactions: readonly Transaction[]): DocumentRange[] {
  const ranges: DocumentRange[] = []

  transactions.forEach((transaction, index) => {
    if (setsMarkupItself(transaction)) return

    // Übersprungen statt herausgefiltert: auch eine befreite Transaktion verschiebt
    // Positionen, und die Bereiche vor ihr müssen durch ihre Mapping laufen.
    const laterTransactions = transactions.slice(index + 1)

    transaction.mapping.maps.forEach((stepMap, mapIndex) => {
      const laterSteps = transaction.mapping.slice(mapIndex + 1)

      stepMap.forEach((_from, _to, newFrom, newTo) => {
        if (newFrom === newTo) return

        const inserted = mappedTightly({ from: newFrom, to: newTo }, laterSteps)
        ranges.push(
          laterTransactions.reduce(
            (range, later) => mappedTightly(range, later.mapping),
            inserted,
          ),
        )
      })
    })
  })

  return ranges
}

/**
 * Eine Transaktion, die ihre Auszeichnungen selbst verantwortet: entweder ein Kommando
 * dieses Moduls oder die Undo-Historie.
 *
 * Die Undo-Historie ist keine Kulanz: Rückgängig fügt ausgezeichneten Text über eine eigene
 * Transaktion wieder ein. Ohne die Ausnahme fräße die Regel oben die Wiederherstellung, und
 * ein übernommener Vorschlag ließe sich nicht zurückholen.
 */
function setsMarkupItself(transaction: Transaction): boolean {
  return transaction.getMeta(suggestionCommandMeta) === true || isHistoryTransaction(transaction)
}

/**
 * Eng nachgeführt: was eine spätere Änderung unmittelbar an den Rand des Bereichs setzt,
 * gehört nicht mehr dazu. Sonst fräße die Bereinigung genau die Auszeichnungen, die ein
 * befreites Kommando gerade erst daneben gesetzt hat.
 *
 * Ersetzt eine spätere Änderung den Bereich, vertauschen sich seine Grenzen — dann ist der
 * eingefügte Inhalt selbst verschwunden und nichts mehr zu bereinigen.
 */
function mappedTightly(range: DocumentRange, mapping: Mappable): DocumentRange {
  const from = mapping.map(range.from, 1)

  return { from, to: Math.max(from, mapping.map(range.to, -1)) }
}

/**
 * Ein Blockart-Vorschlag hängt am Knoten, nicht am Text: getroffen ist deshalb nur ein
 * Knoten, dessen **Anfang** im Bereich liegt — der also selbst ersetzt wurde. Ein Knoten, in
 * den bloß hineingeschrieben wurde, behält seinen Vorschlag.
 */
function removeMarkupIn(transaction: Transaction, { from, to }: DocumentRange) {
  for (const markType of markupMarkTypesOf(transaction.doc.type.schema)) {
    transaction.removeMark(from, to, markType)
  }

  transaction.doc.nodesBetween(from, to, (node, position) => {
    if (position >= from && node.attrs.blockTypeChange) {
      transaction.setNodeAttribute(position, 'blockTypeChange', null)
    }
  })
}

/**
 * Kennt das Schema eine der Marken nicht, entfernte `removeMark` mit `undefined` **alle**
 * Marken des Bereichs — die Formatierung des Nutzers verschwände still. Ein Schema ohne
 * diese Marken ist ein Verdrahtungsfehler und soll sich als solcher melden.
 */
function markupMarkTypesOf(schema: Schema): MarkType[] {
  return markupMarkNames.map((name) => {
    const markType = schema.marks[name]
    if (!markType) throw new Error(`Das Schema kennt die Auszeichnung „${name}“ nicht.`)

    return markType
  })
}
