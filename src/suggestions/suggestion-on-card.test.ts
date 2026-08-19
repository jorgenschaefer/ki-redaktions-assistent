import { describe, expect, it } from 'vitest'
import { createEditorState } from '@/editor/editor-state'
import type { Suggestion } from './suggestion'
import { suggestionsOnCard } from './suggestion-on-card'
import {
  blockTypeChanged,
  bulletList,
  deleted,
  documentOf,
  inserted,
  paragraph,
  text,
} from './test-documents'

function pending(id: string, reason = 'Weniger Jargon.'): Suggestion {
  return {
    id,
    reason,
    status: 'pending',
    createdAt: new Date('2026-08-19T10:00:00Z'),
    decision: null,
  }
}

/** Ein offener `replace`: „müssen“ soll „sollen“ weichen. */
function replaceDocument() {
  return documentOf(
    paragraph(
      text('Parkbetreiber '),
      deleted('müssen', 's1'),
      inserted('sollen', 's1'),
      text(' liefern'),
    ),
  )
}

describe('Ein offener Vorschlag auf der Karte', () => {
  it('zeigt, was er ändert, und steht zur Entscheidung', () => {
    const cards = suggestionsOnCard(replaceDocument(), [pending('s1')])

    expect(cards).toEqual([
      {
        id: 's1',
        reason: 'Weniger Jargon.',
        change: { kind: 'replace', deletedText: 'müssen', insertedText: 'sollen' },
        state: 'open',
      },
    ])
  })

  /** Der Bindestrich mitten im Wortlaut: übernehmen vernichtete die Eingabe. */
  it('zeigt weiter, was er ändern wollte, sobald der Text sich geändert hat', () => {
    const state = createEditorState(replaceDocument())
    const after = state.apply(state.tr.insertText('-', 18))

    expect(suggestionsOnCard(after.doc, [pending('s1')])).toEqual([
      expect.objectContaining({
        change: { kind: 'replace', deletedText: 'müssen', insertedText: 'sollen' },
        state: 'text-changed',
      }),
    ])
  })

  /** Die Textstelle ist gelöscht: es steht nichts mehr da, was er ändern könnte. */
  it('hat ohne Auszeichnung im Dokument nichts mehr zu zeigen', () => {
    const doc = documentOf(paragraph(text('Parkbetreiber liefern')))

    expect(suggestionsOnCard(doc, [pending('s1')])).toEqual([
      expect.objectContaining({ change: null, state: 'markup-gone' }),
    ])
  })

  /**
   * Solange der Editor nicht steht, ist über die Auszeichnungen nichts bekannt. „Nicht mehr
   * da“ wäre hier eine Behauptung über den Text des Redakteurs, und eine falsche.
   */
  it('behauptet ohne Dokument nichts über den Text', () => {
    expect(suggestionsOnCard(null, [pending('s1')])).toEqual([
      expect.objectContaining({ change: null, state: 'not-ready' }),
    ])
  })
})

describe('Ein Blockart-Vorschlag auf einem eingerückten Block', () => {
  /**
   * Der Redakteur hat den Block nachträglich in eine Aufzählung gesteckt; dort gibt es die
   * vorgeschlagene Art nicht. Das Kommando lehnte das Übernehmen ab — ohne eigenen Zustand
   * böte die Karte es weiter an, und ein Druck darauf täte lautlos nichts.
   */
  it('steht nicht mehr zum Übernehmen', () => {
    const doc = documentOf(bulletList(blockTypeChanged('s1', text('Was ich mir wünsche'))))

    expect(suggestionsOnCard(doc, [pending('s1')])).toEqual([
      expect.objectContaining({
        change: { kind: 'setBlockType', from: 'paragraph', to: 'heading2' },
        state: 'block-in-list-item',
      }),
    ])
  })

  it('bleibt auf oberster Ebene offen', () => {
    const doc = documentOf(blockTypeChanged('s1', text('Was ich mir wünsche')))

    expect(suggestionsOnCard(doc, [pending('s1')])).toEqual([
      expect.objectContaining({ state: 'open' }),
    ])
  })
})

describe('Ein entschiedener Vorschlag auf der Karte', () => {
  const accepted: Suggestion = {
    ...pending('s1'),
    status: 'accepted',
    decision: { kind: 'delete', deletedText: 'müssen' },
  }

  /** Nach dem Entscheiden steht keine Auszeichnung mehr da; das Protokoll trägt den Inhalt. */
  it('zeigt seinen Protokollschnappschuss statt des Dokuments', () => {
    const doc = documentOf(paragraph(text('Parkbetreiber liefern')))

    expect(suggestionsOnCard(doc, [accepted])).toEqual([
      {
        id: 's1',
        reason: 'Weniger Jargon.',
        change: { kind: 'delete', deletedText: 'müssen' },
        state: 'accepted',
      },
    ])
  })

  it('nennt auch das Verwerfen als das, was es war', () => {
    const doc = documentOf(paragraph(text('Parkbetreiber liefern')))
    const rejected: Suggestion = { ...accepted, status: 'rejected' }

    expect(suggestionsOnCard(doc, [rejected])).toEqual([
      expect.objectContaining({ state: 'rejected' }),
    ])
  })
})

describe('Mehrere Vorschläge eines Threads', () => {
  it('behalten ihre Reihenfolge und werden einzeln beurteilt', () => {
    const doc = documentOf(paragraph(deleted('alte', 's1'), inserted('neue', 's2')))

    expect(suggestionsOnCard(doc, [pending('s1'), pending('s2'), pending('s3')])).toEqual([
      expect.objectContaining({ id: 's1', state: 'open' }),
      expect.objectContaining({ id: 's2', state: 'open' }),
      expect.objectContaining({ id: 's3', state: 'markup-gone' }),
    ])
  })
})
