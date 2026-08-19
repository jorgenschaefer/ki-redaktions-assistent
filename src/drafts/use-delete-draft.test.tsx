import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteDraftAction } from './draft-actions'
import { useDeleteDraft } from './use-delete-draft'

const refresh = vi.fn()

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('./draft-actions', () => ({ deleteDraftAction: vi.fn() }))

const deleteDraftActionMock = vi.mocked(deleteDraftAction)

beforeEach(() => {
  vi.clearAllMocks()
  deleteDraftActionMock.mockResolvedValue({ ok: true })
})

describe('Schreibweg „Draft löschen“', () => {
  it('löscht den benannten Draft und holt die Startseite frisch', async () => {
    const { result } = renderHook(() => useDeleteDraft())

    await act(() => result.current.deleteDraft('draft-1'))

    expect(deleteDraftActionMock).toHaveBeenCalledWith({ id: 'draft-1' })
    expect(refresh).toHaveBeenCalled()
    expect(result.current.hasFailed).toBe(false)
  })

  /** Bis die frische Liste steht, legte ein zweiter Klick einen zweiten Löschversuch nach. */
  it('bleibt laufend, bis die frische Startseite steht', async () => {
    const { result } = renderHook(() => useDeleteDraft())

    await act(() => result.current.deleteDraft('draft-1'))

    expect(result.current.isDeleting).toBe(true)
  })

  it.each([
    ['der Endpunkt abweist', () => deleteDraftActionMock.mockResolvedValue({ ok: false })],
    ['der Aufruf scheitert', () => deleteDraftActionMock.mockRejectedValue(new Error('Netz weg'))],
  ])('meldet und gibt wieder frei, wenn %s', async (_fall, arrange) => {
    arrange()
    const { result } = renderHook(() => useDeleteDraft())

    await act(() => result.current.deleteDraft('draft-1'))

    expect(result.current.hasFailed).toBe(true)
    expect(result.current.isDeleting).toBe(false)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('vergisst auf Verlangen die Meldung des Vorversuchs', async () => {
    deleteDraftActionMock.mockRejectedValue(new Error('Netz weg'))
    const { result } = renderHook(() => useDeleteDraft())
    await act(() => result.current.deleteDraft('draft-1'))

    act(() => result.current.forgetFailure())

    expect(result.current).toMatchObject({ hasFailed: false, isDeleting: false })
  })

  /**
   * Escape schließt die Rückfrage, während das Löschen noch läuft. Gäbe das Vergessen den Lauf
   * dabei frei, ließe die wieder geöffnete Rückfrage einen zweiten Versuch zu — und der meldete
   * ein Scheitern für ein Löschen, das gerade gelingt.
   */
  it('gibt ein laufendes Löschen nicht frei, nur weil der Dialog zugeht', async () => {
    const answer: Array<() => void> = []
    deleteDraftActionMock.mockImplementation(
      () => new Promise((resolve) => answer.push(() => resolve({ ok: true }))),
    )
    const { result } = renderHook(() => useDeleteDraft())
    let running: Promise<void> | undefined
    await act(async () => {
      running = result.current.deleteDraft('draft-1')
    })

    act(() => result.current.forgetFailure())

    expect(result.current.isDeleting).toBe(true)
    expect(result.current.hasFailed).toBe(false)

    await act(async () => {
      answer[0]()
      await running
    })
    expect(deleteDraftActionMock).toHaveBeenCalledTimes(1)
  })
})
