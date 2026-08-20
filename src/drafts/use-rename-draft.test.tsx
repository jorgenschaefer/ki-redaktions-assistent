import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renameDraftAction } from './draft-actions'
import { useRenameDraft } from './use-rename-draft'

vi.mock('./draft-actions', () => ({ renameDraftAction: vi.fn() }))

const renameDraftActionMock = vi.mocked(renameDraftAction)

beforeEach(() => {
  vi.clearAllMocks()
  renameDraftActionMock.mockResolvedValue({ ok: true })
})

describe('Schreibweg „Draft umbenennen“', () => {
  it('zeigt zunächst den Titel des geladenen Drafts', () => {
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))

    expect(result.current.title).toBe('Baumpflege')
    expect(result.current.hint).toBeNull()
  })

  it('übernimmt beim Tippen, was im Feld steht', () => {
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))

    act(() => result.current.changeTitle('Redispatch 2.0'))

    expect(result.current.title).toBe('Redispatch 2.0')
    expect(renameDraftActionMock).not.toHaveBeenCalled()
  })

  it('speichert den geänderten Titel, wenn das Feld verlassen wird', async () => {
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))
    act(() => result.current.changeTitle('Redispatch 2.0'))

    await act(() => result.current.renameDraft())

    expect(renameDraftActionMock).toHaveBeenCalledWith({ id: 'draft-1', title: 'Redispatch 2.0' })
    expect(result.current.title).toBe('Redispatch 2.0')
    expect(result.current.hint).toBeNull()
  })

  it.each(['', '   '])(
    'stellt den vorherigen Titel wieder her und erklärt es, wenn nur „%s“ stehen bleibt',
    async (leer) => {
      const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))
      act(() => result.current.changeTitle(leer))

      await act(() => result.current.renameDraft())

      expect(result.current.title).toBe('Baumpflege')
      expect(result.current.hint).toBe(
        'Bitte geben Sie einen Titel an. Der vorherige Titel ist wiederhergestellt.',
      )
      expect(renameDraftActionMock).not.toHaveBeenCalled()
    },
  )

  /**
   * Umbenennen ist eine Änderung und hebt den Draft in der Liste nach oben. Ein Verlassen
   * des Feldes, das nichts geändert hat, darf das nicht auslösen.
   */
  it.each(['Baumpflege', '  Baumpflege  '])(
    'behelligt den Endpunkt nicht, wenn „%s“ denselben Titel meint',
    async (unverändert) => {
      const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))
      act(() => result.current.changeTitle(unverändert))

      await act(() => result.current.renameDraft())

      expect(renameDraftActionMock).not.toHaveBeenCalled()
      expect(result.current.title).toBe('Baumpflege')
      expect(result.current.hint).toBeNull()
    },
  )

  it('räumt den Hinweis weg, sobald wieder getippt wird', async () => {
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))
    act(() => result.current.changeTitle(''))
    await act(() => result.current.renameDraft())
    expect(result.current.hint).not.toBeNull()

    act(() => result.current.changeTitle('R'))

    expect(result.current.hint).toBeNull()
  })

  it('behält den getippten Titel, wenn der Endpunkt scheitert, und sagt es', async () => {
    renameDraftActionMock.mockRejectedValue(new Error('Netzwerk weg'))
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))
    act(() => result.current.changeTitle('Redispatch 2.0'))

    await act(() => result.current.renameDraft())

    expect(result.current.title).toBe('Redispatch 2.0')
    expect(result.current.hint).toBe(
      'Der Titel konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.',
    )
  })

  /** Der Endpunkt prüft ein zweites Mal; was er beanstandet, gehört an das Feld, nicht in ein Log. */
  it('zeigt die Meldung des Endpunkts, wenn der sie am Feld beanstandet', async () => {
    renameDraftActionMock.mockResolvedValue({ ok: false, fieldErrors: { title: 'Zu lang.' } })
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))
    act(() => result.current.changeTitle('Redispatch 2.0'))

    await act(() => result.current.renameDraft())

    expect(result.current.hint).toBe('Zu lang.')
  })

  it('nimmt nach einem gescheiterten Versuch einen zweiten an', async () => {
    renameDraftActionMock.mockRejectedValueOnce(new Error('Netzwerk weg'))
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))
    act(() => result.current.changeTitle('Redispatch 2.0'))
    await act(() => result.current.renameDraft())

    await act(() => result.current.renameDraft())

    expect(renameDraftActionMock).toHaveBeenCalledTimes(2)
    expect(result.current.hint).toBeNull()
  })

  /**
   * Zwei Umbenennungen gleichzeitig ließen die Antwortzeiten entscheiden, welcher Titel
   * zuletzt in der Datenbank steht. Das Feld zeigte dann einen Titel, den der Server nie
   * bekommen hat — und der Versuch, ihn richtigzustellen, gälte als unverändert.
   */
  it('schickt eine zweite Umbenennung erst los, wenn die erste beantwortet ist', async () => {
    const answer: Array<() => void> = []
    renameDraftActionMock.mockImplementation(
      () => new Promise((resolve) => answer.push(() => resolve({ ok: true }))),
    )
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))

    act(() => result.current.changeTitle('Zweiter'))
    const first = result.current.renameDraft()
    act(() => result.current.changeTitle('Dritter'))
    const second = result.current.renameDraft()
    await act(async () => {})

    expect(renameDraftActionMock).toHaveBeenCalledTimes(1)
    expect(renameDraftActionMock).toHaveBeenLastCalledWith({ id: 'draft-1', title: 'Zweiter' })

    await act(async () => {
      answer[0]()
      await first
    })

    expect(renameDraftActionMock).toHaveBeenCalledTimes(2)
    expect(renameDraftActionMock).toHaveBeenLastCalledWith({ id: 'draft-1', title: 'Dritter' })

    await act(async () => {
      answer[1]()
      await second
    })

    expect(result.current.title).toBe('Dritter')
    expect(result.current.hint).toBeNull()
  })

  /**
   * Der Vergleich „unverändert?“ läuft erst, wenn der vorige Schreibvorgang beantwortet ist.
   * Er muss deshalb den Titel lesen, den der Server *dann* hält — nicht den, der beim Verlassen
   * des Feldes gültig war. Sonst gilt die Rücknahme einer Umbenennung als unverändert und der
   * Server bliebe auf einem Titel sitzen, den das Feld nicht mehr zeigt.
   */
  it('nimmt eine noch laufende Umbenennung wieder zurück, statt sie für unverändert zu halten', async () => {
    const answer: Array<() => void> = []
    renameDraftActionMock.mockImplementation(
      () => new Promise((resolve) => answer.push(() => resolve({ ok: true }))),
    )
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))

    act(() => result.current.changeTitle('Zwischenstand'))
    const first = result.current.renameDraft()
    act(() => result.current.changeTitle('Baumpflege'))
    const second = result.current.renameDraft()
    await act(async () => {})

    await act(async () => {
      answer[0]()
      await first
    })
    await act(async () => {
      answer[1]?.()
      await second
    })

    expect(renameDraftActionMock).toHaveBeenCalledTimes(2)
    expect(renameDraftActionMock).toHaveBeenLastCalledWith({ id: 'draft-1', title: 'Baumpflege' })
    expect(result.current.title).toBe('Baumpflege')
  })

  /**
   * Der Rückfall gilt dem zuletzt **gespeicherten** Titel, nicht dem, mit dem das Feld
   * geladen wurde: nach einer geglückten Umbenennung ist der neue der gültige.
   */
  it('stellt beim zweiten Mal den zuletzt gespeicherten Titel wieder her', async () => {
    const { result } = renderHook(() => useRenameDraft('draft-1', 'Baumpflege'))
    act(() => result.current.changeTitle('Redispatch 2.0'))
    await act(() => result.current.renameDraft())

    act(() => result.current.changeTitle(''))
    await act(() => result.current.renameDraft())

    expect(result.current.title).toBe('Redispatch 2.0')
  })
})
