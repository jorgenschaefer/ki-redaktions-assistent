/**
 * Der Rand zum Modell: ein Aufruf, ein Ergebnis, am Rand geprüft. Weiter kommt hier nichts
 * herein — dieses Modul kennt weder Marken noch ProseMirror und weiß nicht, was mit den
 * Anweisungen geschieht.
 *
 * Was der Aufruf zurückgibt, geht durch dasselbe Zod-Schema wie jede andere Fremdeingabe.
 * Genügt die Antwort ihm nicht, wirft der Aufruf — und der Aufrufer schreibt nichts.
 *
 * `server-only` lässt den Bau scheitern, sobald eine Client-Komponente diesen Weg mitzieht:
 * hier steht der Schlüssel, und er gehört nie in ein Browser-Bündel.
 */
import 'server-only'
import { openai } from '@ai-sdk/openai'
import { generateText, Output, type LanguageModel } from 'ai'
import { aiAnswerSchema, type AiAnswer } from './ai-answer'
import { aiInstructions, aiPrompt, type AiContext } from './ai-context'

/** Die Vorgabe steht hier und nicht in der Umgebung: ein frischer Clone hat keine. */
const defaultAiModelName = 'gpt-5'

/**
 * Ohne Schlüssel wird gar nicht erst gefragt: die Schaltfläche sagt es, statt beim Drücken zu
 * scheitern. Die Anwendung bleibt im Übrigen vollständig bedienbar.
 */
export function isAiConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY)
}

/**
 * Wie lange auf eine Antwort gewartet wird. Ohne Grenze bliebe die Karte im Wartezustand
 * stehen, bis der Redakteur die Seite neu lädt — und ein Wartezustand ohne Ende ist
 * ununterscheidbar von einem Fehlschlag, der nur nicht gemeldet wurde.
 */
export const aiRequestTimeoutMs = 90_000

export function aiModelName(): string {
  return process.env.AI_MODEL || defaultAiModelName
}

/**
 * Das eingerichtete Modell. Es entsteht erst beim Fragen, weil der Schlüssel aus der Umgebung
 * kommt und ein Modul, das ihn beim Laden läse, ohne ihn gar nicht erst importierbar wäre.
 */
export function configuredAiModel(): LanguageModel {
  return openai(aiModelName())
}

/**
 * Der kleinste Denkaufwand, den das Modell kennt. Die Vorgabe von `gpt-5` ist ein Vielfaches
 * davon, und der Unterschied ist am Bildschirm zu spüren: derselbe Aufruf gegen denselben
 * Draft brauchte gemessen 45 Sekunden statt 3,5 — bei gleich vielen Anweisungen.
 *
 * Das ist keine Sparmaßnahme, sondern die Art der Aufgabe. Der Vorschlagsweg ist eine
 * Rückfrage im Gespräch: der Redakteur wartet, die Karte steht, und die Regeln stehen dem
 * Modell bereits ausformuliert vor Augen. Zu suchen gibt es nichts.
 */
const aiReasoningOptions = { openai: { reasoningEffort: 'minimal' } } as const

export async function askModelForChanges(
  model: LanguageModel,
  context: AiContext,
  signal?: AbortSignal,
): Promise<AiAnswer> {
  const { output } = await generateText({
    model,
    output: Output.object({ schema: aiAnswerSchema }),
    system: aiInstructions,
    prompt: aiPrompt(context),
    providerOptions: aiReasoningOptions,
    abortSignal: signal,
  })

  return output
}
