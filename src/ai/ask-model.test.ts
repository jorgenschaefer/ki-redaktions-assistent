import { readFile } from 'node:fs/promises'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { modelAnswering, modelFailingWith, modelHangingUntilAborted } from './test-models'
import { aiModelName, askModelForChanges, isAiConfigured } from './ask-model'
import type { AiContext } from './ai-context'

const context: AiContext = {
  title: 'Baumpflege',
  targetFormat: 'linkedin-post',
  committedText: 'Parkbetreiber bauen aus.',
  markedPlaceText: 'Parkbetreiber',
  thread: { quotedText: 'Parkbetreiber', messages: [{ author: 'redakteur', body: 'Zu technisch.' }] },
  otherThreads: [],
}

const usableAnswer = JSON.stringify({
  reply: 'Ein Vorschlag.',
  instructions: [
    { type: 'text', quote: 'Parkbetreiber', replacement: 'Stadtparkbetreiber', reason: 'Genauer.' },
  ],
})

afterEach(() => vi.unstubAllEnvs())

describe('Der Modellaufruf', () => {
  it('gibt die geprüfte Antwort zurück', async () => {
    const answer = await askModelForChanges(modelAnswering(usableAnswer), context)

    expect(answer).toMatchObject({ reply: 'Ein Vorschlag.', instructions: [{ type: 'text' }] })
  })

  it('reicht die markierte Stelle an das Modell durch', async () => {
    const model = modelAnswering(usableAnswer)

    await askModelForChanges(model, context)

    expect(JSON.stringify(model.doGenerateCalls[0].prompt)).toContain('Parkbetreiber')
  })

  /**
   * Der Vorschlagsweg ist eine Rückfrage im Gespräch, keine Recherche: der Redakteur wartet
   * am Bildschirm, während die Karte steht. Was das an Wartezeit ausmacht, steht gemessen bei
   * `aiReasoningOptions` — hier stünde die Zahl ein zweites Mal und wiche bei der nächsten
   * Messung von ihr ab.
   */
  it('fragt mit dem kleinsten Denkaufwand', async () => {
    const model = modelAnswering(usableAnswer)

    await askModelForChanges(model, context)

    expect(model.doGenerateCalls[0].providerOptions).toEqual({
      openai: { reasoningEffort: 'minimal' },
    })
  })

  /** Eine Antwort, die dem Schema nicht genügt, ist ein Fehlschlag und schreibt nichts. */
  it('scheitert an einer schemawidrigen Antwort', async () => {
    const model = modelAnswering(JSON.stringify({ reply: 'Ja.', instructions: [{ type: 'rewrite' }] }))

    await expect(askModelForChanges(model, context)).rejects.toThrow()
  })

  it('scheitert an einer unlesbaren Antwort', async () => {
    await expect(askModelForChanges(modelAnswering('kein JSON'), context)).rejects.toThrow()
  })

  it('scheitert, wenn der Aufruf selbst scheitert', async () => {
    await expect(askModelForChanges(modelFailingWith('Netz weg'), context)).rejects.toThrow(
      'Netz weg',
    )
  })

  /** Das Abbruchsignal ist der Weg, auf dem die Frist den Aufruf beendet. */
  it('reicht das Abbruchsignal bis an das Modell durch', async () => {
    const model = modelHangingUntilAborted()

    await expect(
      askModelForChanges(model, context, AbortSignal.timeout(5)),
    ).rejects.toThrow('abgebrochen')
  })
})

describe('Die Einrichtung des Modells', () => {
  it('gilt ohne Schlüssel als nicht eingerichtet', () => {
    vi.stubEnv('OPENAI_API_KEY', '')

    expect(isAiConfigured()).toBe(false)
  })

  it('gilt mit Schlüssel als eingerichtet', () => {
    vi.stubEnv('OPENAI_API_KEY', 'sk-test')

    expect(isAiConfigured()).toBe(true)
  })

  it('nimmt gpt-5, solange nichts anderes dasteht', () => {
    vi.stubEnv('AI_MODEL', '')

    expect(aiModelName()).toBe('gpt-5')
  })

  it('lässt sich über AI_MODEL übersteuern', () => {
    vi.stubEnv('AI_MODEL', 'gpt-5-mini')

    expect(aiModelName()).toBe('gpt-5-mini')
  })
})

describe('Der Rand zum Modell', () => {
  /**
   * `server-only` ist eine Zeichenkette, die kein Typ prüft. Fällt der Import weg, wandert
   * der Schlüssel bei der nächsten unbedachten Client-Komponente ins Browser-Bündel — und
   * gemeldet würde das erst von `next build`, der nicht in `npm run check` läuft.
   */
  it('hält sich mit `server-only` vom Browser-Bündel fern', async () => {
    const source = await readFile(new URL('./ask-model.ts', import.meta.url), 'utf8')

    expect(source).toMatch(/^import 'server-only'$/m)
  })
})
