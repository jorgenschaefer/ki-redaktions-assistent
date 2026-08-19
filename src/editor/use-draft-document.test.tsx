import { act, fireEvent, renderHook } from '@testing-library/react'
import { Fragment, Slice } from '@tiptap/pm/model'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Draft } from '@/drafts/draft'
import { saveDraftDocumentAction } from '@/drafts/draft-actions'
import { breakRejectedHint, suggestionBreakGuardKey } from '@/suggestions/suggestion-break-guard'
import { suggestionMarkupGuardKey } from '@/suggestions/suggestion-markup-guard'
import type { Editor } from '@tiptap/react'
import type { EditorView } from '@tiptap/pm/view'
import { editorExtensions, editorSchema } from './extensions'
import { useDraftDocument } from './use-draft-document'

vi.mock('@/drafts/draft-actions', () => ({ saveDraftDocumentAction: vi.fn() }))

/** „Baumpflege nach“, dessen erstes Wort als Löschung eines offenen Vorschlags ausgezeichnet ist. */
const documentWithDeletion = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          marks: [{ type: 'deletion', attrs: { suggestionId: 's1', quotedText: 'Baumpflege' } }],
          text: 'Baumpflege',
        },
        { type: 'text', text: ' nach' },
      ],
    },
  ],
}

const draft: Draft = {
  id: 'draft-1',
  title: 'Baumpflege im Süd-Tor-Beet',
  targetFormat: 'linkedin-post',
  updatedAt: new Date('2026-08-19T10:00:00Z'),
  doc: documentWithDeletion,
}

const saveDraftDocumentActionMock = vi.mocked(saveDraftDocumentAction)

beforeEach(() => {
  vi.clearAllMocks()
  saveDraftDocumentActionMock.mockResolvedValue({ ok: true })
})

function renderDraftDocument() {
  const rendered = renderHook(() => useDraftDocument(draft))
  act(() => rendered.result.current.editor?.mount(document.createElement('div')))

  return rendered
}

describe('Editor eines Drafts', () => {
  /** Dasselbe Schema und dieselben Plugins wie der browserlose Zustand der Mechanik-Prüfungen. */
  it('steht auf der geteilten Extension-Liste', () => {
    const { result } = renderDraftDocument()
    const editor = result.current.editor

    expect(Object.keys(editor?.schema.marks ?? {}).sort()).toEqual(
      Object.keys(editorSchema.marks).sort(),
    )
    expect(Object.keys(editor?.schema.nodes ?? {}).sort()).toEqual(
      Object.keys(editorSchema.nodes).sort(),
    )
    // Tiptap legt seine eigenen Kern-Extensions dazu; entscheidend ist, dass keine aus der
    // geteilten Liste fehlt — die Knoten- und Markenlisten oben halten das Umgekehrte fest.
    expect(editor?.extensionManager.extensions.map((extension) => extension.name)).toEqual(
      expect.arrayContaining(editorExtensions.map((extension) => extension.name)),
    )
    expect(suggestionMarkupGuardKey.get(editor!.state)).toBeDefined()
    expect(suggestionBreakGuardKey.get(editor!.state)).toBeDefined()
  })

  it('zeigt das geladene Dokument samt seiner Auszeichnungen', () => {
    const { result } = renderDraftDocument()

    // Verglichen wird über das geteilte Schema: Tiptap baut aus derselben Liste eine eigene
    // Schema-Instanz, und zwei Instanzen sind nie dasselbe Objekt — wohl aber dasselbe Schema.
    expect(result.current.editor?.getJSON()).toEqual(
      editorSchema.nodeFromJSON(documentWithDeletion).toJSON(),
    )
  })

  /** Die Markenbereinigung des Moduls wirkt auch dort, wo jemand wirklich tippt. */
  it('lässt Tippen im Bereich eines offenen Vorschlags unmarkierten Text erzeugen', () => {
    const { result } = renderDraftDocument()
    const editor = result.current.editor!

    act(() => {
      editor.view.dispatch(editor.state.tr.insertText('X', 5))
    })

    expect(editor.state.doc.textContent).toBe('BaumXpflege nach')
    expect(editor.state.doc.nodeAt(5)?.marks).toEqual([])
  })

  it('nimmt eingefügtem Inhalt die Auszeichnungen ab', () => {
    const { result } = renderDraftDocument()
    const editor = result.current.editor!
    const pasted = new Slice(
      Fragment.from(
        editorSchema.text('Fremd', [editorSchema.marks.insertion.create({ suggestionId: 'x' })]),
      ),
      0,
      0,
    )

    const cleaned = editor.view.someProp('transformPasted', (transform) =>
      transform(pasted, editor.view, false),
    )

    expect(cleaned?.content.firstChild?.marks).toEqual([])
  })
})

/** Eine Änderung, wie sie das Tippen macht — der Stand ist danach ungespeichert. */
function typeInto(editor: Editor) {
  act(() => {
    editor.view.dispatch(editor.state.tr.insertText('X', 5))
  })
}

/** Lässt den angestoßenen Speichervorgang wirklich anlaufen — er hängt an einer Mikroaufgabe. */
async function settle() {
  await act(async () => {})
}

async function leave(view: EditorView) {
  await act(async () => {
    fireEvent.blur(view.dom)
  })
}

describe('Stand des Drafts schreiben', () => {
  it('schreibt ihn, wenn das Textfeld den Fokus verliert', async () => {
    const { result } = renderDraftDocument()
    const editor = result.current.editor!
    typeInto(editor)

    await leave(editor.view)

    expect(saveDraftDocumentActionMock).toHaveBeenCalledWith({
      id: 'draft-1',
      doc: editor.getJSON(),
    })
    expect(result.current.saveState).toBe('saved')
  })

  it('schreibt ihn, wenn die Seite verborgen wird', async () => {
    const { result } = renderDraftDocument()
    typeInto(result.current.editor!)

    await act(async () => {
      Object.defineProperty(document, 'visibilityState', {
        value: 'hidden',
        configurable: true,
      })
      fireEvent(document, new Event('visibilitychange'))
    })

    expect(saveDraftDocumentActionMock).toHaveBeenCalledTimes(1)
  })

  it('schreibt ihn, bevor die Seite verlassen wird', async () => {
    const { result } = renderDraftDocument()
    typeInto(result.current.editor!)

    await act(async () => {
      fireEvent(window, new Event('beforeunload'))
    })

    expect(saveDraftDocumentActionMock).toHaveBeenCalledTimes(1)
  })

  /** Ein Auslöser ohne Änderung kostet keine Runde zum Server. */
  it('schreibt nicht, wenn sich nichts geändert hat', async () => {
    const { result } = renderDraftDocument()

    await leave(result.current.editor!.view)

    expect(saveDraftDocumentActionMock).not.toHaveBeenCalled()
    expect(result.current.saveState).toBe('saved')
  })

  it('führt mit, dass Getipptes noch nicht geschrieben ist', () => {
    const { result } = renderDraftDocument()
    expect(result.current.saveState).toBe('saved')

    typeInto(result.current.editor!)

    expect(result.current.saveState).toBe('unsaved')
  })

  it('sagt einen gescheiterten Speichervorgang, statt ihn zu verschweigen', async () => {
    saveDraftDocumentActionMock.mockResolvedValue({ ok: false })
    const { result } = renderDraftDocument()
    typeInto(result.current.editor!)

    await leave(result.current.editor!.view)

    expect(result.current.saveState).toBe('failed')
  })

  it('sagt auch einen Speichervorgang, der den Server gar nicht erreicht hat', async () => {
    saveDraftDocumentActionMock.mockRejectedValue(new Error('kein Baum'))
    const { result } = renderDraftDocument()
    typeInto(result.current.editor!)

    await leave(result.current.editor!.view)

    expect(result.current.saveState).toBe('failed')
  })

  /**
   * Wer während des Schreibens weitertippt, hat danach wieder etwas Ungespeichertes stehen.
   * „Gespeichert“ zu melden, behauptete den Stand von vor seiner Eingabe.
   */
  it('meldet nicht gespeichert, was während des Schreibens dazugekommen ist', async () => {
    let release = () => {}
    saveDraftDocumentActionMock.mockReturnValue(
      new Promise((resolve) => {
        release = () => resolve({ ok: true })
      }),
    )
    const { result } = renderDraftDocument()
    const editor = result.current.editor!
    typeInto(editor)

    act(() => {
      fireEvent.blur(editor.view.dom)
    })
    await settle()
    typeInto(editor)
    await act(async () => release())

    expect(result.current.saveState).toBe('unsaved')
  })

  /**
   * Zwei Auslöser dicht hintereinander — sonst entschieden die Antwortzeiten, welches
   * Dokument zuletzt in der Spalte steht, und das Feld zeigte ein anderes.
   */
  it('schreibt nacheinander, statt zwei Speichervorgänge nebeneinander laufen zu lassen', async () => {
    const waiting: Array<() => void> = []
    saveDraftDocumentActionMock.mockImplementation(
      () => new Promise((resolve) => waiting.push(() => resolve({ ok: true }))),
    )
    const { result } = renderDraftDocument()
    const editor = result.current.editor!

    typeInto(editor)
    act(() => {
      fireEvent.blur(editor.view.dom)
    })
    await settle()
    typeInto(editor)
    act(() => {
      fireEvent(window, new Event('beforeunload'))
    })
    await settle()

    expect(saveDraftDocumentActionMock).toHaveBeenCalledTimes(1)

    await act(async () => waiting[0]())

    expect(saveDraftDocumentActionMock).toHaveBeenCalledTimes(2)
  })

  /** Der nächste Auslöser muss es erneut versuchen — sonst bliebe die Änderung liegen. */
  it('versucht es nach einem Fehlschlag beim nächsten Auslöser wieder', async () => {
    saveDraftDocumentActionMock.mockResolvedValueOnce({ ok: false })
    const { result } = renderDraftDocument()
    typeInto(result.current.editor!)
    await leave(result.current.editor!.view)

    await leave(result.current.editor!.view)

    expect(saveDraftDocumentActionMock).toHaveBeenCalledTimes(2)
    expect(result.current.saveState).toBe('saved')
  })
})

describe('Abgelehnter Absatzumbruch', () => {
  async function breakAt(editor: Editor, position: number) {
    await act(async () => {
      editor.chain().setTextSelection(position).splitBlock().run()
    })
  }

  /** Ohne den Grund tut die Eingabetaste nichts, und niemand erführe warum. */
  it('lässt das Dokument stehen und nennt den Grund am Editor', async () => {
    const { result } = renderDraftDocument()
    const editor = result.current.editor!
    const before = editor.getJSON()

    await breakAt(editor, 5)

    expect(editor.getJSON()).toEqual(before)
    expect(result.current.hint).toBe(breakRejectedHint)
  })

  it('nennt keinen Grund, wo der Umbruch erlaubt ist', async () => {
    const { result } = renderDraftDocument()
    const editor = result.current.editor!

    await breakAt(editor, 13)

    expect(editor.state.doc.childCount).toBe(2)
    expect(result.current.hint).toBeNull()
  })

  it('räumt den Grund weg, sobald weitergeschrieben wird', async () => {
    const { result } = renderDraftDocument()
    const editor = result.current.editor!
    await breakAt(editor, 5)
    expect(result.current.hint).toBe(breakRejectedHint)

    typeInto(editor)

    expect(result.current.hint).toBeNull()
  })
})
