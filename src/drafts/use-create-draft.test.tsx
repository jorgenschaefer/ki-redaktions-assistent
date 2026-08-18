import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDraftAction } from './draft-actions'
import { useCreateDraft } from './use-create-draft'

const push = vi.fn()

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('./draft-actions', () => ({ createDraftAction: vi.fn() }))

const createDraftActionMock = vi.mocked(createDraftAction)

const validInput = { title: 'Baumpflege', targetFormat: 'linkedin-post' }

beforeEach(() => {
  vi.clearAllMocks()
  createDraftActionMock.mockResolvedValue({ ok: true, draftId: 'draft-1' })
})

describe('Schreibweg „Draft anlegen“', () => {
  it('prüft die Eingabe, bevor er den Endpunkt behelligt', async () => {
    const { result } = renderHook(() => useCreateDraft())

    await act(() => result.current.createDraft({ title: '  ', targetFormat: 'linkedin-post' }))

    expect(result.current.fieldErrors).toEqual({ title: 'Bitte geben Sie einen Titel an.' })
    expect(createDraftActionMock).not.toHaveBeenCalled()
  })

  it('bleibt nach dem Anlegen laufend, bis die Editor-Seite steht', async () => {
    const { result } = renderHook(() => useCreateDraft())

    await act(() => result.current.createDraft(validInput))

    expect(push).toHaveBeenCalledWith('/drafts/draft-1')
    expect(result.current.isCreating).toBe(true)
  })

  it('meldet einen Fehlschlag des Endpunkts und gibt wieder frei', async () => {
    createDraftActionMock.mockRejectedValue(new Error('Netzwerk weg'))
    const { result } = renderHook(() => useCreateDraft())

    await act(() => result.current.createDraft(validInput))

    expect(result.current.hasFailed).toBe(true)
    expect(result.current.isCreating).toBe(false)
    expect(push).not.toHaveBeenCalled()
  })

  it('vergisst auf Verlangen Meldung, Fehlschlag und Lauf', async () => {
    createDraftActionMock.mockRejectedValue(new Error('Netzwerk weg'))
    const { result } = renderHook(() => useCreateDraft())
    await act(() => result.current.createDraft({ title: '', targetFormat: 'linkedin-post' }))
    await act(() => result.current.createDraft(validInput))

    act(() => result.current.forget())

    await waitFor(() => {
      expect(result.current).toMatchObject({ fieldErrors: {}, hasFailed: false, isCreating: false })
    })
  })

  it('räumt die Meldung des Vorversuchs weg, sobald ein gültiger Versuch läuft', async () => {
    createDraftActionMock.mockResolvedValue({ ok: false, fieldErrors: { title: 'Zu lang.' } })
    const { result } = renderHook(() => useCreateDraft())
    await act(() => result.current.createDraft(validInput))
    expect(result.current.fieldErrors).toEqual({ title: 'Zu lang.' })

    createDraftActionMock.mockResolvedValue({ ok: true, draftId: 'draft-2' })
    await act(() => result.current.createDraft(validInput))

    expect(result.current.fieldErrors).toEqual({})
  })
})
