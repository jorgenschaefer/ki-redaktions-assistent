/**
 * Was die Karte über „KI fragen“ weiß. Der Zustand entsteht im Hook aus dreierlei — ob ein
 * Schlüssel eingerichtet ist, ob der Thread noch einen Anker hat und ob gerade gefragt wird —
 * und die Karte stellt ihn nur dar.
 */
export type AskAiState =
  | 'ready'
  | 'asking'
  | 'failed'
  | 'not-configured'
  | 'without-anchor'
  | 'not-ready'

/**
 * Warum gerade nicht gefragt werden kann, in einem Satz. `ready`, `asking` und `not-ready`
 * haben nichts zu erklären: die Schaltfläche selbst sagt dort schon alles. Vor allem
 * `not-ready` schweigt — dass das Dokument noch nicht steht, ist kein Befund über den Text,
 * und ein Satz darüber wäre für den Bruchteil einer Sekunde zu lesen und falsch.
 *
 * `without-anchor` schweigt hier ebenfalls: die verlorene Textstelle betrifft die ganze Karte
 * und steht deshalb oben an ihr, ob ein Schlüssel eingerichtet ist oder nicht. Zwei Streifen
 * sagten denselben Satz zweimal.
 */
export const askAiHints: Record<AskAiState, string | null> = {
  ready: null,
  asking: null,
  'not-ready': null,
  failed: 'Die KI hat nicht geantwortet. Ihr Text ist unverändert.',
  'not-configured': 'Kein Schlüssel eingerichtet — ANTHROPIC_API_KEY gehört in .env.local.',
  'without-anchor': null,
}

/** Ein Fehlschlag sperrt nicht: derselbe Thread darf es noch einmal versuchen. */
export function canAskAi(state: AskAiState): boolean {
  return state === 'ready' || state === 'failed'
}
