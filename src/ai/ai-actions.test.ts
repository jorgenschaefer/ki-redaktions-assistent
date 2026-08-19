import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/db/test-database'
import { askAiInThread } from './ask-ai'
import { askAiInThreadAction } from './ai-actions'

/** Der Aufruf selbst bleibt der echte; hier interessiert nur, womit der Endpunkt ihn ruft. */
vi.mock('./ask-ai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./ask-ai')>()

  return { ...actual, askAiInThread: vi.fn(actual.askAiInThread) }
})

afterEach(() => vi.unstubAllEnvs())

describe('Endpunkt „KI fragen“', () => {
  /** Die Nutzlast kommt aus dem Browser, auch wenn es keine Anmeldung gibt. */
  it('weist eine Nutzlast ohne Kennungen ab', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-test')

    expect(await askAiInThreadAction({})).toEqual({ ok: false, reason: 'invalid' })
  })

  it('weist eine Nutzlast mit leerer Thread-Kennung ab', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-test')

    expect(await askAiInThreadAction({ draftId: 'd1', threadId: '  ' })).toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  /** Ohne Schlüssel wird kein Aufruf versucht — auch nicht mit gültiger Nutzlast. */
  it('meldet ohne Schlüssel, dass nichts eingerichtet ist', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '')

    expect(await askAiInThreadAction({ draftId: 'd1', threadId: 't1' })).toEqual({
      ok: false,
      reason: 'not-configured',
    })
  })

  /**
   * Ohne Frist bliebe die Karte im Wartezustand stehen, bis der Redakteur die Seite neu lädt.
   * Dass ein solches Signal den Aufruf wirklich beendet, hält `ask-ai.test.ts` fest; hier
   * steht, dass der Endpunkt überhaupt eines mitgibt.
   */
  it('gibt dem Aufruf eine Frist mit', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-test')
    vi.mocked(askAiInThread).mockResolvedValueOnce({ ok: false, reason: 'failed' })

    await askAiInThreadAction({ draftId: 'd1', threadId: 't1' })
    const signal = vi.mocked(askAiInThread).mock.calls[0][2]

    expect(signal).toBeInstanceOf(AbortSignal)
    expect(signal?.aborted).toBe(false)
  })
})
