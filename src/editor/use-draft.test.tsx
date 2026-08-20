import { act, fireEvent, renderHook } from '@testing-library/react'
import { Fragment, Slice } from '@tiptap/pm/model'
import { TextSelection } from '@tiptap/pm/state'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Draft } from '@/drafts/draft'
import { askAiInThreadAction } from '@/ai/ai-actions'
import { applyAiAnswer } from '@/ai/apply-ai-answer'
import { saveDraftAction } from '@/drafts/draft-actions'
import { saveDraftCeilingMs, saveDraftIdleMs } from '@/drafts/save-draft-schedule'
import { findMarkupRanges } from '@/suggestions/suggestion-range'
import type { Thread } from '@/threads/thread'
import { breakRejectedHint, suggestionBreakGuardKey } from '@/suggestions/suggestion-break-guard'
import { committedText } from '@/suggestions/committed-text'
import { findSuggestionKind } from '@/suggestions/suggestion-kind'
import { suggestionMarkupGuardKey } from '@/suggestions/suggestion-markup-guard'
import type { Editor } from '@tiptap/react'
import type { EditorView } from '@tiptap/pm/view'
import { editorExtensions, editorSchema } from './extensions'
import { useDraft } from './use-draft'

vi.mock('@/drafts/draft-actions', () => ({ saveDraftAction: vi.fn() }))
vi.mock('@/ai/ai-actions', () => ({ askAiInThreadAction: vi.fn() }))

/**
 * Die Verarbeitung bleibt die echte; sie lässt sich hier nur zusätzlich zum Scheitern
 * bringen. `clearAllMocks` löscht Aufrufe, nicht die hinterlegte Umsetzung.
 */
vi.mock('@/ai/apply-ai-answer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/ai/apply-ai-answer')>()

  return { applyAiAnswer: vi.fn(actual.applyAiAnswer) }
})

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
  threads: [],
}

/** Derselbe Draft, dessen Textstelle schon kommentiert ist. */
const draftWithThread: Draft = {
  ...draft,
  threads: [
    {
      id: 't1',
      quotedText: 'Baumpflege',
      createdAt: new Date('2026-08-19T10:00:00Z'),
      suggestions: [],
      messages: [
        {
          id: 'm1',
          author: 'redakteur',
          body: 'Klingt zu technisch.',
          createdAt: new Date('2026-08-19T10:00:00Z'),
        },
      ],
    },
  ],
}

/** Derselbe Thread, unter dem noch ein offener Vorschlag zur Entscheidung steht. */
const draftWithSuggestion: Draft = {
  ...draftWithThread,
  threads: [
    {
      ...draftWithThread.threads[0],
      suggestions: [
        {
          id: 's1',
          reason: '„Baumpflege“ ist Jargon.',
          status: 'pending',
          createdAt: new Date('2026-08-19T10:05:00Z'),
          decision: null,
        },
      ],
    },
  ],
}

const saveDraftActionMock = vi.mocked(saveDraftAction)

/** Die zuletzt geschriebene Nutzlast — die Attrappe der Server Action kennt ihre Gestalt nicht. */
function lastWrite() {
  return saveDraftActionMock.mock.calls.at(-1)?.[0] as {
    id: string
    doc: unknown
    threads: Thread[]
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  saveDraftActionMock.mockResolvedValue({ ok: true })
})

/**
 * `visibilityState` ist am Dokument nur zu lesen; wer es setzen will, legt eine eigene
 * Eigenschaft über den Getter des Prototyps.
 */
function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
}

/**
 * Die eigene Eigenschaft muss wieder fort. Bleibt sie stehen, laufen alle folgenden Tests
 * dieser Datei dauerhaft „verborgen“ — und ein Wächter, der gerade bei *sichtbarer* Seite
 * schweigen soll, ließe sich nicht mehr prüfen: er wäre grün, ob es ihn gibt oder nicht.
 */
afterEach(() => {
  Reflect.deleteProperty(document, 'visibilityState')
})

function renderDraft(given: Draft = draft, aiConfigured = true) {
  const rendered = renderHook(() => useDraft(given, aiConfigured))
  act(() => rendered.result.current.editor?.mount(document.createElement('div')))

  return rendered
}

describe('Editor eines Drafts', () => {
  /** Dasselbe Schema und dieselben Plugins wie der browserlose Zustand der Mechanik-Prüfungen. */
  it('steht auf der geteilten Extension-Liste', () => {
    const { result } = renderDraft()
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
    const { result } = renderDraft()

    // Verglichen wird über das geteilte Schema: Tiptap baut aus derselben Liste eine eigene
    // Schema-Instanz, und zwei Instanzen sind nie dasselbe Objekt — wohl aber dasselbe Schema.
    expect(result.current.editor?.getJSON()).toEqual(
      editorSchema.nodeFromJSON(documentWithDeletion).toJSON(),
    )
  })

  /** Die Markenbereinigung des Moduls wirkt auch dort, wo jemand wirklich tippt. */
  it('lässt Tippen im Bereich eines offenen Vorschlags unmarkierten Text erzeugen', () => {
    const { result } = renderDraft()
    const editor = result.current.editor!

    act(() => {
      editor.view.dispatch(editor.state.tr.insertText('X', 5))
    })

    expect(editor.state.doc.textContent).toBe('BaumXpflege nach')
    expect(editor.state.doc.nodeAt(5)?.marks).toEqual([])
  })

  it('nimmt eingefügtem Inhalt die Auszeichnungen ab', () => {
    const { result } = renderDraft()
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

/** Markiert eine Textstelle, wie es der Redakteur mit der Maus täte. */
function select(editor: Editor, from: number, to: number) {
  act(() => {
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, from, to)))
  })
}

/** Die Thread-Kennungen, die das Textstück an dieser Position unter seinen Ankern trägt. */
function threadIdsAt(editor: Editor, position: number) {
  return editor.state.doc
    .nodeAt(position)!
    .marks.filter((mark) => mark.type.name === 'threadAnchor')
    .map((mark) => mark.attrs.threadId as string)
}

async function leave(view: EditorView) {
  await act(async () => {
    fireEvent.blur(view.dom)
  })
}

describe('Stand des Drafts schreiben', () => {
  it('schreibt ihn, wenn das Textfeld den Fokus verliert', async () => {
    const { result } = renderDraft()
    const editor = result.current.editor!
    typeInto(editor)

    await leave(editor.view)

    expect(saveDraftActionMock).toHaveBeenCalledWith({
      id: 'draft-1',
      doc: editor.getJSON(),
      threads: [],
    })
    expect(result.current.saveState).toBe('saved')
  })

  /** Ein Speichervorgang schreibt den Stand im Ganzen: die Threads gehören dazu. */
  it('schreibt die Threads des Drafts mit dem Dokument', async () => {
    const { result } = renderDraft(draftWithThread)
    const editor = result.current.editor!
    typeInto(editor)

    await leave(editor.view)

    expect(saveDraftActionMock).toHaveBeenCalledWith({
      id: 'draft-1',
      doc: editor.getJSON(),
      threads: draftWithThread.threads,
    })
  })

  it('schreibt ihn, wenn die Seite verborgen wird', async () => {
    const { result } = renderDraft()
    typeInto(result.current.editor!)

    await act(async () => {
      setVisibility('hidden')
      fireEvent(document, new Event('visibilitychange'))
    })

    expect(saveDraftActionMock).toHaveBeenCalledTimes(1)
  })

  /**
   * Der Wechsel *zur* Seite hin ist kein Verlassen. Ohne diese Unterscheidung schriebe jeder
   * Rückwechsel in den Tab einen Stand, den niemand geändert hat.
   */
  it('schreibt ihn nicht, wenn die Seite wieder sichtbar wird', async () => {
    const { result } = renderDraft()
    typeInto(result.current.editor!)

    await act(async () => {
      setVisibility('visible')
      fireEvent(document, new Event('visibilitychange'))
    })

    expect(saveDraftActionMock).not.toHaveBeenCalled()
  })

  it('schreibt ihn, bevor die Seite verlassen wird', async () => {
    const { result } = renderDraft()
    typeInto(result.current.editor!)

    await act(async () => {
      fireEvent(window, new Event('beforeunload'))
    })

    expect(saveDraftActionMock).toHaveBeenCalledTimes(1)
  })

  /**
   * Die Nutzlast geht durch React zur Server Action, und React ersetzt jedes Objekt, das es
   * nicht für gewöhnlich hält, still durch einen Verweis, der serverseitig bei jedem Zugriff
   * wirft. ProseMirrors Attributobjekte sind genau solche — ohne diesen Weg scheiterte jeder
   * Speichervorgang, sobald irgendein Knoten oder eine Marke ein Attribut trägt.
   */
  it('schreibt das Dokument in einer Gestalt, die React übertragen kann', async () => {
    const { result } = renderDraft(draftWithThread)
    const editor = result.current.editor!
    typeInto(editor)

    await leave(editor.view)

    expect(withoutPrototype(lastWrite().doc)).toEqual([])
  })

  /** Ein Auslöser ohne Änderung kostet keine Runde zum Server. */
  it('schreibt nicht, wenn sich nichts geändert hat', async () => {
    const { result } = renderDraft()

    await leave(result.current.editor!.view)

    expect(saveDraftActionMock).not.toHaveBeenCalled()
    expect(result.current.saveState).toBe('saved')
  })

  it('führt mit, dass Getipptes noch nicht geschrieben ist', () => {
    const { result } = renderDraft()
    expect(result.current.saveState).toBe('saved')

    typeInto(result.current.editor!)

    expect(result.current.saveState).toBe('unsaved')
  })

  it('sagt einen gescheiterten Speichervorgang, statt ihn zu verschweigen', async () => {
    saveDraftActionMock.mockResolvedValue({ ok: false })
    const { result } = renderDraft()
    typeInto(result.current.editor!)

    await leave(result.current.editor!.view)

    expect(result.current.saveState).toBe('failed')
  })

  it('sagt auch einen Speichervorgang, der den Server gar nicht erreicht hat', async () => {
    saveDraftActionMock.mockRejectedValue(new Error('kein Baum'))
    const { result } = renderDraft()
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
    saveDraftActionMock.mockReturnValue(
      new Promise((resolve) => {
        release = () => resolve({ ok: true })
      }),
    )
    const { result } = renderDraft()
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
    saveDraftActionMock.mockImplementation(
      () => new Promise((resolve) => waiting.push(() => resolve({ ok: true }))),
    )
    const { result } = renderDraft()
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

    expect(saveDraftActionMock).toHaveBeenCalledTimes(1)

    await act(async () => waiting[0]())

    expect(saveDraftActionMock).toHaveBeenCalledTimes(2)
  })

  /** Der nächste Auslöser muss es erneut versuchen — sonst bliebe die Änderung liegen. */
  it('versucht es nach einem Fehlschlag beim nächsten Auslöser wieder', async () => {
    saveDraftActionMock.mockResolvedValueOnce({ ok: false })
    const { result } = renderDraft()
    typeInto(result.current.editor!)
    await leave(result.current.editor!.view)

    await leave(result.current.editor!.view)

    expect(saveDraftActionMock).toHaveBeenCalledTimes(2)
    expect(result.current.saveState).toBe('saved')
  })
})

describe('Schreiben, ohne dass der Redakteur etwas verlässt', () => {
  /**
   * Nur die Zeitgeber. Die Vorgabe fälscht auch `queueMicrotask`, und daran hängt der
   * Umbruchschutz des Editors.
   */
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
  afterEach(() => vi.useRealTimers())

  async function idle(elapsed: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(elapsed)
    })
  }

  it('schreibt den Stand, sobald eine Weile nichts mehr getippt wurde', async () => {
    const { result } = renderDraft()
    typeInto(result.current.editor!)

    await idle(saveDraftIdleMs - 1)
    expect(saveDraftActionMock).not.toHaveBeenCalled()

    await idle(1)

    expect(saveDraftActionMock).toHaveBeenCalledTimes(1)
    expect(result.current.saveState).toBe('saved')
  })

  /** Der Sinn der Entprellung: ein Wort kostet keine Runde zum Server. */
  it('macht aus vielen Anschlägen kurz hintereinander einen Vorgang', async () => {
    const { result } = renderDraft()
    const editor = result.current.editor!

    for (let anschlag = 0; anschlag < 5; anschlag += 1) {
      typeInto(editor)
      await idle(saveDraftIdleMs / 2)
    }
    await idle(saveDraftIdleMs)

    expect(saveDraftActionMock).toHaveBeenCalledTimes(1)
  })

  /** Wer nie absetzt, schöbe den Zeitpunkt sonst endlos vor sich her. */
  it('schreibt trotzdem, wenn das Tippen gar nicht abreißt', async () => {
    const { result } = renderDraft()
    const editor = result.current.editor!

    for (let verstrichen = 0; verstrichen < saveDraftCeilingMs; verstrichen += saveDraftIdleMs / 2) {
      typeInto(editor)
      await idle(saveDraftIdleMs / 2)
    }

    expect(saveDraftActionMock).toHaveBeenCalledTimes(1)
  })

  /**
   * `reconcile` läuft beim Laden auf dem Server und kann das Dokument dabei ändern. Schriebe
   * der Editor daraufhin von selbst, stünde ein frisch geladener Draft sofort als geändert da
   * — und ein sofortiges Rückgängig hätte etwas rückgängig zu machen.
   */
  it('schreibt einen frisch geladenen Draft nicht von selbst', async () => {
    const { result } = renderDraft(draftWithSuggestion)

    await idle(saveDraftCeilingMs)

    expect(saveDraftActionMock).not.toHaveBeenCalled()
    expect(result.current.saveState).toBe('saved')
  })
})

describe('Der Weg aus der Seite, den kein Ereignis meldet', () => {
  /**
   * Ein Schritt zurück im Browser navigiert im Router: die Seite wird nicht entladen, das
   * Textfeld verliert den Fokus nicht, und `visibilitychange` feuert auch nicht. Es bleibt
   * allein, dass der Arbeitsbereich aus dem Baum genommen wird — ohne diesen Auslöser war
   * der zuletzt getippte Satz stumm verloren.
   */
  it('schreibt den Stand, wenn der Arbeitsbereich verschwindet', async () => {
    const rendered = renderDraft()
    typeInto(rendered.result.current.editor!)

    await act(async () => rendered.unmount())

    expect(saveDraftActionMock).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'draft-1', threads: [] }),
    )
  })

  it('schreibt nichts, wenn dabei nichts offen war', async () => {
    const rendered = renderDraft()

    await act(async () => rendered.unmount())

    expect(saveDraftActionMock).not.toHaveBeenCalled()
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
    const { result } = renderDraft()
    const editor = result.current.editor!
    const before = editor.getJSON()

    await breakAt(editor, 5)

    expect(editor.getJSON()).toEqual(before)
    expect(result.current.hint).toBe(breakRejectedHint)
  })

  it('nennt keinen Grund, wo der Umbruch erlaubt ist', async () => {
    const { result } = renderDraft()
    const editor = result.current.editor!

    await breakAt(editor, 13)

    expect(editor.state.doc.childCount).toBe(2)
    expect(result.current.hint).toBeNull()
  })

  it('räumt den Grund weg, sobald weitergeschrieben wird', async () => {
    const { result } = renderDraft()
    const editor = result.current.editor!
    await breakAt(editor, 5)
    expect(result.current.hint).toBe(breakRejectedHint)

    typeInto(editor)

    expect(result.current.hint).toBeNull()
  })
})

describe('Eine Textstelle kommentieren', () => {
  it('legt einen Thread mit Anker, verankertem Wortlaut und der ersten Nachricht an', () => {
    const { result } = renderDraft()
    const editor = result.current.editor!
    select(editor, 1, 11)

    act(() => result.current.commentOnSelection('Klingt zu technisch.'))

    const [thread] = result.current.threads
    expect(thread.quotedText).toBe('Baumpflege')
    expect(thread.messages).toMatchObject([
      { author: 'redakteur', body: 'Klingt zu technisch.' },
    ])
    expect(threadIdsAt(editor, 1)).toEqual([thread.id])
  })

  /** Die Seitenleiste steht in der Reihenfolge des Textes, nicht in der des Anlegens. */
  it('gibt die Threads in der Reihenfolge ihrer Stelle im Text', () => {
    const { result } = renderDraft()
    const editor = result.current.editor!

    select(editor, 12, 16)
    act(() => result.current.commentOnSelection('Zweiter'))
    select(editor, 1, 11)
    act(() => result.current.commentOnSelection('Erster'))

    expect(result.current.threads.map((thread) => thread.quotedText)).toEqual([
      'Baumpflege',
      'nach',
    ])
  })
})

describe('In einem Thread antworten', () => {
  /**
   * Die Karte ist der einzige Ort, an dem eine Antwort entsteht — dabei verliert das Textfeld
   * nie den Fokus, und ohne eigenen Auslöser überstünde keine Antwort einen Reload.
   */
  it('schreibt den Stand, ohne dass der Editor berührt wird', async () => {
    const { result } = renderDraft(draftWithThread)
    const editor = result.current.editor!

    await act(async () => result.current.replyToThread('t1', 'Vielleicht „Frühlingsbeet“?'))

    const written = lastWrite()
    expect(written).toMatchObject({ id: 'draft-1', doc: editor.getJSON() })
    expect(written.threads[0].messages).toHaveLength(2)
    expect(result.current.threads[0].messages).toHaveLength(2)
  })

  /** Ein Fehlschlag gehört gesagt — auch hier, wo der Redakteur den Editor nie berührt hat. */
  it('sagt einen gescheiterten Speichervorgang, statt ihn zu verschweigen', async () => {
    saveDraftActionMock.mockResolvedValue({ ok: false })
    const { result } = renderDraft(draftWithThread)

    await act(async () => result.current.replyToThread('t1', 'Vielleicht „Frühlingsbeet“?'))

    expect(result.current.saveState).toBe('failed')
  })

  it('hängt die Nachricht hinten an den Verlauf an', () => {
    const { result } = renderDraft()
    const editor = result.current.editor!
    select(editor, 1, 11)
    act(() => result.current.commentOnSelection('Klingt zu technisch.'))
    const [{ id }] = result.current.threads

    act(() => result.current.replyToThread(id, 'Vielleicht „Frühlingsbeet“?'))

    expect(result.current.threads[0].messages.map((message) => message.body)).toEqual([
      'Klingt zu technisch.',
      'Vielleicht „Frühlingsbeet“?',
    ])
  })
})

describe('Einen Thread löschen', () => {
  /**
   * Hat der Thread seine Ankermarke schon verloren, ändert das Löschen das Dokument nicht —
   * ohne eigenen Auslöser bliebe die Zeile in der Datenbank und die Karte käme zurück.
   */
  it('schreibt den Stand auch dann, wenn kein Anker mehr im Text steht', async () => {
    const { result } = renderDraft(draftWithThread)

    await act(async () => result.current.deleteThread('t1'))

    expect(saveDraftActionMock).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'draft-1', threads: [] }),
    )
  })

  /**
   * Löschen ist Verwerfen plus Aufräumen: die Zeilen fallen mit dem Thread, ihre
   * Auszeichnungen müssen vorher aus dem Dokument — sonst stünde ein Diff im Text, zu dem es
   * keine Karte mehr gibt.
   */
  it('verwirft die offenen Vorschläge eines gelöschten Threads', () => {
    const { result } = renderDraft(draftWithSuggestion)
    const editor = result.current.editor!

    act(() => result.current.deleteThread('t1'))

    expect(findSuggestionKind(editor.state.doc, 's1')).toBeNull()
    expect(committedText(editor.state.doc)).toBe('Baumpflege nach')
    expect(editor.state.doc.textContent).toBe('Baumpflege nach')
  })

  /** Löschen fragt nicht nach: es nimmt den Anker, nie ein geschriebenes Wort. */
  it('nimmt Karte und Anker und lässt den Text unberührt', () => {
    const { result } = renderDraft()
    const editor = result.current.editor!
    select(editor, 1, 11)
    act(() => result.current.commentOnSelection('Klingt zu technisch.'))
    const [{ id }] = result.current.threads

    act(() => result.current.deleteThread(id))

    expect(result.current.threads).toEqual([])
    expect(threadIdsAt(editor, 1)).toEqual([])
    expect(editor.state.doc.textContent).toBe('Baumpflege nach')
  })
})

/** Derselbe Draft, dessen Textstelle im Dokument wirklich verankert ist. */
const anchoredDocument = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          marks: [{ type: 'threadAnchor', attrs: { threadId: 't1' } }],
          text: 'Baumpflege',
        },
        { type: 'text', text: ' nach' },
      ],
    },
  ],
}

const anchoredDraft: Draft = {
  ...draftWithThread,
  doc: anchoredDocument,
}

const kiAnswer = {
  reply: 'Wie wäre „Baumverjüngung“?',
  instructions: [
    {
      type: 'text' as const,
      quote: 'Baumpflege',
      replacement: 'Baumverjüngung',
      reason: 'Weniger Jargon.',
    },
  ],
}

const askAiInThreadActionMock = vi.mocked(askAiInThreadAction)

/** Die Auszeichnungen, die im Dokument stehen — je Vorschlagskennung ihre Marken. */
function suggestionIdsIn(editor: Editor) {
  return [...findMarkupRanges(editor.state.doc, 'suggestionId').keys()]
}

describe('Die KI in einem Thread fragen', () => {
  beforeEach(() => askAiInThreadActionMock.mockResolvedValue({ ok: true, answer: kiAnswer }))

  /** Der Server soll denselben Stand sehen wie der Redakteur. */
  it('schreibt den Stand, bevor es das Modell ruft', async () => {
    const { result } = renderDraft(anchoredDraft)
    typeInto(result.current.editor!)

    await act(async () => {
      await result.current.askAi('t1')
    })

    expect(saveDraftActionMock.mock.invocationCallOrder[0]).toBeLessThan(
      askAiInThreadActionMock.mock.invocationCallOrder[0],
    )
  })

  it('ruft nicht, wenn der Stand sich nicht schreiben lässt', async () => {
    saveDraftActionMock.mockResolvedValue({ ok: false })
    const { result } = renderDraft(anchoredDraft)
    typeInto(result.current.editor!)

    await act(async () => {
      await result.current.askAi('t1')
    })

    expect(askAiInThreadActionMock).not.toHaveBeenCalled()
    expect(result.current.askAiState('t1')).toBe('failed')
  })

  /** Die Antwort steht im Thread, ihre Anweisungen sind zu Vorschlägen geworden. */
  it('macht aus der Antwort eine Nachricht der KI und ihre Anweisungen zu Vorschlägen', async () => {
    const { result } = renderDraft(anchoredDraft)

    await act(async () => {
      await result.current.askAi('t1')
    })

    const thread = result.current.threads[0]
    expect(thread.messages.at(-1)).toMatchObject({
      author: 'ki',
      body: expect.stringContaining('Baumverjüngung'),
    })
    expect(thread.suggestions).toMatchObject([{ reason: 'Weniger Jargon.', state: 'open' }])
    expect(suggestionIdsIn(result.current.editor!)).toEqual(
      thread.suggestions.map((suggestion) => suggestion.id),
    )
  })

  /** Dokument, Nachricht und Vorschlagszeile gehen in **einem** Speichervorgang zurück. */
  it('schreibt Dokument, Nachricht und Vorschlagszeile zusammen', async () => {
    const { result } = renderDraft(anchoredDraft)

    await act(async () => {
      await result.current.askAi('t1')
    })

    const written = lastWrite()
    // Der Vorschlag steht als Auszeichnung im geschriebenen Dokument, nicht als fertiger Text.
    expect(JSON.stringify(written.doc)).toContain('insertion')
    expect(JSON.stringify(written.doc)).toContain('verjüngung')
    expect(written.threads[0].messages.at(-1)?.author).toBe('ki')
    expect(written.threads[0].suggestions).toHaveLength(1)
  })

  /** Während des Aufrufs wartet die Karte und lässt sich nicht erneut drücken. */
  it('zeigt den Wartezustand und verhindert ein zweites Drücken', async () => {
    let answer = () => {}
    askAiInThreadActionMock.mockReturnValue(
      new Promise((resolve) => {
        answer = () => resolve({ ok: true, answer: kiAnswer })
      }),
    )
    const { result } = renderDraft(anchoredDraft)

    let asking: Promise<void> = Promise.resolve()
    await act(async () => {
      asking = result.current.askAi('t1')
    })

    expect(result.current.askAiState('t1')).toBe('asking')

    await act(async () => {
      await result.current.askAi('t1')
    })
    expect(askAiInThreadActionMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      answer()
      await asking
    })
    expect(result.current.askAiState('t1')).toBe('ready')
  })

  /** Ein beantworteter Thread lässt sich erneut fragen. */
  it('lässt denselben Thread erneut fragen', async () => {
    const { result } = renderDraft(anchoredDraft)

    await act(async () => {
      await result.current.askAi('t1')
    })
    askAiInThreadActionMock.mockResolvedValue({
      ok: true,
      answer: { reply: 'Noch ein Gedanke.', instructions: [] },
    })
    await act(async () => {
      await result.current.askAi('t1')
    })

    expect(result.current.threads[0].messages.at(-1)?.body).toContain('Noch ein Gedanke.')
    expect(result.current.threads[0].messages.filter((m) => m.author === 'ki')).toHaveLength(2)
  })

  /** Ohne Schlüssel wird kein Aufruf versucht. */
  it('sagt ohne Schlüssel, dass nichts eingerichtet ist, und ruft nicht', async () => {
    const { result } = renderDraft(anchoredDraft, false)

    await act(async () => {
      await result.current.askAi('t1')
    })

    expect(result.current.askAiState('t1')).toBe('not-configured')
    expect(askAiInThreadActionMock).not.toHaveBeenCalled()
  })

  /** Ohne Anker gibt es keine Stelle, in der ein Zitat aufzulösen wäre. */
  it('sagt ohne Anker den Grund und ruft nicht', async () => {
    const { result } = renderDraft(draftWithThread)

    await act(async () => {
      await result.current.askAi('t1')
    })

    expect(result.current.askAiState('t1')).toBe('without-anchor')
    expect(askAiInThreadActionMock).not.toHaveBeenCalled()
  })
})

/**
 * Ein gescheiterter, abgebrochener oder unlesbarer Aufruf ist dasselbe Ereignis —
 * es ist nichts entstanden, und was der Redakteur währenddessen getippt hat, gehört ihm.
 */
describe('Ein gescheiterter Modellaufruf', () => {
  const fehlschlaege = [
    {
      name: 'ein gemeldeter Fehlschlag',
      answer: () => Promise.resolve({ ok: false as const, reason: 'failed' as const }),
    },
    { name: 'eine geworfene Ausnahme', answer: () => Promise.reject(new Error('Netz weg')) },
  ]

  for (const fehlschlag of fehlschlaege) {
    it(`lässt bei ${fehlschlag.name} Thread, Vorschläge und Auszeichnungen unverändert`, async () => {
      askAiInThreadActionMock.mockImplementation(fehlschlag.answer)
      const { result } = renderDraft(anchoredDraft)
      const editor = result.current.editor!

      await act(async () => {
        const asking = result.current.askAi('t1')
        typeInto(editor)
        await asking
      })

      expect(result.current.askAiState('t1')).toBe('failed')
      expect(result.current.threads[0].messages).toHaveLength(1)
      expect(result.current.threads[0].suggestions).toEqual([])
      expect(suggestionIdsIn(editor)).toEqual([])
      // Das währenddessen getippte Zeichen steht noch da.
      expect(editor.state.doc.textContent).toContain('BaumXpflege')
    })
  }

  /**
   * Auch das Anwenden kann scheitern — ein Kommando, dessen Auszeichnung ein Plugin
   * wegfiltert, wirft. Ohne diesen Fang bliebe die Karte für immer im Wartezustand stehen,
   * und nur ein Neuladen käme da wieder heraus.
   */
  it('lässt ein gescheitertes Anwenden nicht im Wartezustand hängen', async () => {
    vi.mocked(applyAiAnswer).mockImplementationOnce(() => {
      throw new Error('Das Kommando hat keine Auszeichnung gesetzt.')
    })
    askAiInThreadActionMock.mockResolvedValue({ ok: true, answer: kiAnswer })
    const { result } = renderDraft(anchoredDraft)

    await act(async () => {
      await result.current.askAi('t1')
    })

    expect(result.current.askAiState('t1')).toBe('failed')
    expect(result.current.threads[0].messages).toHaveLength(1)
    expect(result.current.threads[0].suggestions).toEqual([])
  })

  /**
   * Verliert der Thread seinen Anker, während gefragt wird, gibt es nichts mehr, worauf die
   * Antwort zeigte — und geschrieben wird nichts.
   */
  it('wendet nichts an, wenn der Anker während des Aufrufs verschwindet', async () => {
    askAiInThreadActionMock.mockResolvedValue({ ok: true, answer: kiAnswer })
    const { result } = renderDraft(anchoredDraft)
    const editor = result.current.editor!

    await act(async () => {
      const asking = result.current.askAi('t1')
      act(() => {
        editor.view.dispatch(editor.state.tr.delete(1, 11))
      })
      await asking
    })

    expect(result.current.askAiState('t1')).toBe('without-anchor')
    expect(result.current.threads[0].messages).toHaveLength(1)
    expect(suggestionIdsIn(editor)).toEqual([])
  })
})

describe('Der Stand des Editors während des Aufrufs', () => {
  /**
   * Die markierte Stelle wird nach dem Aufruf frisch gelesen. Wer währenddessen vor die
   * Stelle schreibt, verschiebt sie — eine vorher gemerkte Spanne deckte danach fremden Text,
   * und das Zitat der Antwort wäre in ihr nicht mehr zu finden.
   */
  it('löst das Zitat in der Stelle auf, wie sie nach dem Aufruf steht', async () => {
    let answer = () => {}
    askAiInThreadActionMock.mockReturnValue(
      new Promise((resolve) => {
        answer = () => resolve({ ok: true, answer: kiAnswer })
      }),
    )
    const { result } = renderDraft(anchoredDraft)
    const editor = result.current.editor!

    let asking: Promise<void> = Promise.resolve()
    await act(async () => {
      asking = result.current.askAi('t1')
    })

    // Ein Zeichen vor die markierte Stelle: sie rückt um eins nach hinten.
    act(() => {
      editor.view.dispatch(editor.state.tr.insertText('X', 1))
    })

    await act(async () => {
      answer()
      await asking
    })

    expect(result.current.threads[0].suggestions).toMatchObject([{ reason: 'Weniger Jargon.' }])
    expect(editor.state.doc.textContent).toContain('XBaum')
  })

  /**
   * Der Editor entsteht erst nach dem ersten Rendern. Steht das Dokument dabei noch nicht zur
   * Verfügung, meldete jede Karte für einen Augenblick eine verlorene Textstelle — eine
   * falsche und beunruhigende Aussage über den eigenen Text.
   */
  it('meldet einen vorhandenen Anker in keinem einzigen Rendern als verloren', () => {
    const seen: string[] = []
    const anchored: boolean[] = []
    renderHook(() => {
      const draftState = useDraft(anchoredDraft, true)
      seen.push(draftState.askAiState('t1'))
      anchored.push(...draftState.threads.map((thread) => thread.anchored))

      return draftState
    })

    expect(seen).not.toContain('without-anchor')
    expect(anchored).not.toContain(false)
  })
})

describe('Einen Vorschlag an der Karte entscheiden', () => {
  it('reicht jeden offenen Vorschlag mit dem, was er ändert, an die Karte', () => {
    const { result } = renderDraft(draftWithSuggestion)

    expect(result.current.threads[0].suggestions).toEqual([
      expect.objectContaining({
        id: 's1',
        reason: '„Baumpflege“ ist Jargon.',
        change: { kind: 'delete', deletedText: 'Baumpflege' },
        state: 'open',
      }),
    ])
  })

  it('sagt der Karte, ob ihre Textstelle noch dasteht', () => {
    const { result } = renderDraft(draftWithSuggestion)
    const editor = result.current.editor!

    expect(result.current.threads[0].anchored).toBe(false)

    select(editor, 1, 11)
    act(() => result.current.commentOnSelection('Klingt zu technisch.'))

    expect(result.current.threads.map((thread) => thread.anchored)).toContain(true)
  })

  it('übernimmt ihn im Dokument und hält die Zeile als Protokoll fest', async () => {
    const { result } = renderDraft(draftWithSuggestion)
    const editor = result.current.editor!

    await act(async () => result.current.decideSuggestion('t1', 's1', 'accept'))

    expect(editor.state.doc.textContent).toBe(' nach')
    expect(result.current.threads[0].suggestions).toEqual([
      expect.objectContaining({ state: 'accepted', change: { kind: 'delete', deletedText: 'Baumpflege' } }),
    ])
  })

  it('verwirft ihn, ohne den festgeschriebenen Text anzutasten', async () => {
    const { result } = renderDraft(draftWithSuggestion)
    const editor = result.current.editor!

    await act(async () => result.current.decideSuggestion('t1', 's1', 'reject'))

    expect(editor.state.doc.textContent).toBe('Baumpflege nach')
    expect(result.current.threads[0].suggestions).toEqual([
      expect.objectContaining({ state: 'rejected' }),
    ])
  })

  /**
   * Der Fokus bleibt in der Seitenleiste, das Textfeld verliert ihn nie — ohne eigenen
   * Auslöser überstünde von mehreren Entscheidungen hintereinander keine einen Reload.
   */
  it('schreibt den neuen Stand, ohne dass der Editor berührt wird', async () => {
    const { result } = renderDraft(draftWithSuggestion)
    const editor = result.current.editor!

    await act(async () => result.current.decideSuggestion('t1', 's1', 'accept'))

    const written = lastWrite()
    expect(written).toMatchObject({ id: 'draft-1', doc: editor.getJSON() })
    expect(written.threads[0].suggestions).toMatchObject([
      { status: 'accepted', decision: { kind: 'delete', deletedText: 'Baumpflege' } },
    ])
  })

  /** Die Sperre sitzt im Kommando; die Karte bietet es gar nicht erst an. */
  it('übernimmt einen veralteten Vorschlag nicht und lässt alles, wie es war', async () => {
    const { result } = renderDraft(draftWithSuggestion)
    const editor = result.current.editor!
    act(() => {
      editor.view.dispatch(editor.state.tr.insertText('-', 5))
    })

    await act(async () => result.current.decideSuggestion('t1', 's1', 'accept'))

    expect(editor.state.doc.textContent).toBe('Baum-pflege nach')
    expect(result.current.threads[0].suggestions).toEqual([
      expect.objectContaining({ state: 'text-changed' }),
    ])
  })

  /**
   * Der Redakteur hat die Textstelle gelöscht: im Dokument ist nichts mehr zu tun, die Zeile
   * bleibt trotzdem zu verwerfen — sonst böte die Karte bis zum nächsten Laden etwas an, was
   * nichts täte.
   */
  it('verwirft auch einen Vorschlag, von dem im Text nichts mehr steht', async () => {
    const { result } = renderDraft(draftWithSuggestion)
    const editor = result.current.editor!
    act(() => {
      editor.view.dispatch(editor.state.tr.delete(1, 11))
    })
    expect(result.current.threads[0].suggestions).toEqual([
      expect.objectContaining({ state: 'markup-gone' }),
    ])

    await act(async () => result.current.decideSuggestion('t1', 's1', 'reject'))

    expect(result.current.threads[0].suggestions).toEqual([
      expect.objectContaining({ state: 'rejected', change: null }),
    ])
  })

  /**
   * Die Seitenleiste führt den Fokus daran: eine abgelehnte Entscheidung darf ihn nicht
   * weitertragen, sonst rückt die Karte weiter, während der Text unverändert dasteht.
   */
  it('meldet zurück, ob wirklich entschieden wurde', async () => {
    const { result } = renderDraft(draftWithSuggestion)
    const editor = result.current.editor!
    act(() => {
      editor.view.dispatch(editor.state.tr.insertText('-', 5))
    })

    let accepted = true
    let rejected = false
    await act(async () => {
      accepted = result.current.decideSuggestion('t1', 's1', 'accept')
    })
    await act(async () => {
      rejected = result.current.decideSuggestion('t1', 's1', 'reject')
    })

    expect(accepted).toBe(false)
    expect(rejected).toBe(true)
  })

  it('entscheidet einen schon entschiedenen Vorschlag nicht noch einmal', async () => {
    const { result } = renderDraft(draftWithSuggestion)

    await act(async () => result.current.decideSuggestion('t1', 's1', 'accept'))
    saveDraftActionMock.mockClear()
    await act(async () => result.current.decideSuggestion('t1', 's1', 'reject'))

    expect(result.current.threads[0].suggestions).toEqual([
      expect.objectContaining({ state: 'accepted' }),
    ])
    expect(saveDraftActionMock).not.toHaveBeenCalled()
  })
})

/** Die Pfade zu allen Objekten, die keinen gewöhnlichen Prototyp haben. */
function withoutPrototype(value: unknown, path = 'doc'): string[] {
  if (typeof value !== 'object' || value === null) return []
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => withoutPrototype(item, `${path}[${index}]`))
  }

  const here = Object.getPrototypeOf(value) === Object.prototype ? [] : [path]

  return here.concat(
    Object.entries(value).flatMap(([key, item]) => withoutPrototype(item, `${path}.${key}`)),
  )
}
