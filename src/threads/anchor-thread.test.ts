import { undo } from '@tiptap/pm/history'
import type { EditorState } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { createEditorState } from '@/editor/editor-state'
import { documentOf, inserted, paragraph, text } from '@/suggestions/test-documents'
import { anchorThread, removeThreadAnchor } from './anchor-thread'

/** Die Kennungen, die ein Textstück unter seinen Ankermarken trägt. */
function threadIdsIn(state: { doc: { nodeAt: (position: number) => unknown } }, position: number) {
  const node = state.doc.nodeAt(position) as { marks: { type: { name: string }; attrs: Record<string, string> }[] }

  return node.marks.filter((mark) => mark.type.name === 'threadAnchor').map((mark) => mark.attrs.threadId)
}

/** Rückgängig, wie Ctrl-Z es auslöst. */
function undone(state: EditorState): EditorState {
  let undoneState = state
  undo(state, (transaction) => {
    undoneState = state.apply(transaction)
  })

  return undoneState
}

describe('Eine Textstelle verankern', () => {
  it('legt den Anker über die Auswahl und hält ihren Wortlaut fest', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))

    const { transaction, thread } = anchorThread(state, { from: 5, to: 17 })
    const anchoredState = state.apply(transaction)

    expect(thread.quotedText).toBe('Süd-Tor-Beet')
    expect(threadIdsIn(anchoredState, 5)).toEqual([thread.id])
  })

  /**
   * Der Wortlaut ist die Klartextprojektion über die Spanne: was eine offene Einfügung
   * beisteuert, steht im Dokument, ist aber nie festgeschrieben worden.
   */
  it('lässt den Text einer offenen Einfügung aus dem Wortlaut heraus', () => {
    const state = createEditorState(
      documentOf(paragraph(text('Das '), inserted('neue ', 's1'), text('Süd-Tor-Beet'))),
    )

    const { thread } = anchorThread(state, { from: 1, to: 22 })

    expect(thread.quotedText).toBe('Das Süd-Tor-Beet')
  })

  /**
   * Anker dürfen einander überlappen: der zweite verdrängt den ersten nicht, sondern steht
   * neben ihm in derselben Markenmenge.
   */
  it('verankert auch über einem bestehenden Anker', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))

    const first = anchorThread(state, { from: 1, to: 9 })
    const afterFirst = state.apply(first.transaction)
    const second = anchorThread(afterFirst, { from: 5, to: 17 })
    const afterSecond = afterFirst.apply(second.transaction)

    expect(threadIdsIn(afterSecond, 5).sort()).toEqual([first.thread.id, second.thread.id].sort())
  })

  /**
   * Eine leere Spanne bekäme keine Marke und damit keine markierte Stelle. Der Thread stünde
   * von seinem ersten Augenblick an ohne Anker da — das meldet das Kommando, statt es
   * anzulegen.
   */
  it('verweigert die leere Spanne', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))

    expect(() => anchorThread(state, { from: 5, to: 5 })).toThrow(RangeError)
  })

  /**
   * Die Karte in der Seitenleiste kennt die Undo-Historie nicht. Nähme Rückgängig dem
   * Dokument den Anker, stünde die Karte ohne Stelle da — eine Auszeichnung und eine Zeile,
   * die nicht mehr zueinander gehören.
   */
  it('lässt sich nicht rückgängig machen', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))
    const { transaction, thread } = anchorThread(state, { from: 5, to: 17 })

    const afterUndo = undone(state.apply(transaction))

    expect(threadIdsIn(afterUndo, 5)).toEqual([thread.id])
  })
})

describe('Einen Anker entfernen', () => {
  /**
   * Löschen lässt den Text unberührt und trifft allein den eigenen Anker: der überlappende
   * Anker eines anderen Threads bleibt stehen.
   */
  it('nimmt allein dem eigenen Thread die Marke und lässt den Text stehen', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))
    const first = anchorThread(state, { from: 1, to: 9 })
    const afterFirst = state.apply(first.transaction)
    const second = anchorThread(afterFirst, { from: 5, to: 17 })
    const anchoredState = afterFirst.apply(second.transaction)

    const cleared = anchoredState.apply(removeThreadAnchor(anchoredState, first.thread.id))

    expect(cleared.doc.textContent).toBe('Das Süd-Tor-Beet')
    expect(threadIdsIn(cleared, 5)).toEqual([second.thread.id])
    expect(threadIdsIn(cleared, 1)).toEqual([])
  })

  /** Und ebenso wenig rückgängig zu machen: die gelöschte Karte käme sonst nicht mit zurück. */
  it('lässt sich nicht rückgängig machen', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))
    const anchored = state.apply(anchorThread(state, { from: 5, to: 17 }).transaction)
    const first = anchorThread(anchored, { from: 1, to: 9 })
    const cleared = anchored.apply(removeThreadAnchor(anchored, first.thread.id))

    expect(threadIdsIn(undone(cleared), 5)).toHaveLength(1)
    expect(threadIdsIn(undone(cleared), 1)).toEqual([])
  })
})
