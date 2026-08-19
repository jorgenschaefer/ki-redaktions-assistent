'use server'

/**
 * Der Endpunkt, hinter dem die KI steht. Wie jede andere Server Action ist er zugleich der
 * Aufruf der Oberfläche und der Controller, der ihn entgegennimmt: er prüft die Nutzlast an
 * der Grenze, setzt das eingerichtete Modell davor und reicht von dort nur Geprüftes weiter.
 *
 * Er entwertet nichts, weil er nichts schreibt — der Browser wendet die Anweisungen an und
 * schreibt danach über den gewöhnlichen Speicherweg.
 */
import { askAiInThread, askAiSchema, type AskAiResult } from './ask-ai'
import { aiRequestTimeoutMs, configuredAiModel, isAiConfigured } from './ask-model'

export async function askAiInThreadAction(input: unknown): Promise<AskAiResult> {
  const parsed = askAiSchema.safeParse(input)
  if (!parsed.success) return { ok: false, reason: 'invalid' }

  // Ohne Schlüssel wird kein Aufruf versucht. Die Schaltfläche sagt das schon vorher; hier
  // steht es noch einmal, weil der Endpunkt aus dem Browser erreichbar ist.
  if (!isAiConfigured()) return { ok: false, reason: 'not-configured' }

  return askAiInThread(
    parsed.data,
    configuredAiModel(),
    AbortSignal.timeout(aiRequestTimeoutMs),
  )
}
