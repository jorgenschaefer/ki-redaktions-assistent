/**
 * Gefälschte Modelle für die Prüfungen — ein austauschbarer Anbieter ist genau dafür da.
 * Sie stehen hier und nicht in jeder Testdatei, weil die Antwortgestalt des SDK an ihnen
 * hängt: eine zweite Fassung wiche still davon ab.
 */
import { APICallError, type LanguageModelV4GenerateResult } from '@ai-sdk/provider'
import { MockLanguageModelV4 } from 'ai/test'

/** Was zählt, ist die Antwort; die Abrechnung interessiert in einer Prüfung nicht. */
const noUsage: LanguageModelV4GenerateResult['usage'] = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
}

/** Ein Modell, das immer denselben Wortlaut antwortet — ob er taugt, entscheidet die Prüfung. */
export function modelAnswering(text: string): MockLanguageModelV4 {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: 'text', text }],
      finishReason: { unified: 'stop', raw: 'end_turn' },
      usage: noUsage,
      warnings: [],
    }),
  })
}

/** Ein Modell, dessen Aufruf scheitert. */
export function modelFailingWith(message: string): MockLanguageModelV4 {
  return new MockLanguageModelV4({
    doGenerate: async () => {
      throw new Error(message)
    },
  })
}

/**
 * Ein Modell, das mit dem Fehler des SDK scheitert. Der trägt die gesendete Nutzlast an sich
 * — und die ist der ganze Draft. Ein Test, der bloß `new Error` würfe, sähe das nie.
 */
export function modelFailingWithSentPayload(message: string, sent: string): MockLanguageModelV4 {
  return new MockLanguageModelV4({
    doGenerate: async () => {
      throw new APICallError({
        message,
        url: 'https://api.openai.com/v1/responses',
        requestBodyValues: { input: sent },
        statusCode: 401,
      })
    },
  })
}

/** Ein Modell, das nie antwortet und erst am Abbruchsignal scheitert. */
export function modelHangingUntilAborted(): MockLanguageModelV4 {
  return new MockLanguageModelV4({
    doGenerate: ({ abortSignal }) =>
      new Promise((_resolve, reject) => {
        abortSignal?.addEventListener('abort', () => reject(new Error('abgebrochen')))
      }),
  })
}
