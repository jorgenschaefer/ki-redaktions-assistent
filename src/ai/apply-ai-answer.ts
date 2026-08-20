/**
 * Was aus einer Antwort des Modells wird: Anweisung für Anweisung durch die Kommandos, die
 * jede andere Vorschlagsquelle auch benutzt, und heraus kommen das neue Dokument, die
 * Nachricht der KI und die zu schreibenden Vorschlagszeilen.
 *
 * Das Modul kennt weder Browser noch React noch Datenbank: es bekommt einen `EditorState` und
 * gibt Transaktionen zurück. Geschrieben wird anderswo — hier entsteht nur, was zu schreiben
 * ist. So geht der Seed denselben Weg wie die Oberfläche.
 */
import type { EditorState, Transaction } from '@tiptap/pm/state'
import { suggestChange, type ChangeInstruction, type ChangeRejection } from '@/suggestions/suggest-change'
import type { Suggestion } from '@/suggestions/suggestion'
import type { DocumentRange } from '@/suggestions/suggestion-range'
import type { Message } from '@/threads/thread'
import type { AiAnswer } from './ai-answer'

/**
 * Der Thread, in dem gefragt wurde, so viel davon wie dieses Modul braucht: seine Kennung und
 * die Spanne, innerhalb derer ein Zitat aufgelöst werden darf.
 */
export type AskedThread = { id: string; markedPlace: DocumentRange }

/**
 * Die Kennung des Threads steht dabei, weil Nachricht und Vorschlagszeilen ohne sie nirgends
 * hingehörten — sie hängen an ihm, nicht am Draft.
 *
 * Der Zustand steht neben den Transaktionen: der Editor schickt die Transaktionen an seine
 * Ansicht, wer ohne Browser arbeitet nimmt den Zustand.
 */
export type AppliedAiAnswer = {
  threadId: string
  transactions: Transaction[]
  state: EditorState
  message: Message
  suggestions: Suggestion[]
}

export function applyAiAnswer(
  state: EditorState,
  thread: AskedThread,
  answer: AiAnswer,
): AppliedAiAnswer {
  const transactions: Transaction[] = []
  const suggestions: Suggestion[] = []
  const discarded: DiscardedInstruction[] = []

  let current = state
  let markedPlace = thread.markedPlace

  for (const instruction of answer.instructions) {
    // Jede Anweisung wird gegen den Stand **nach** der vorigen geprüft: zwei Anweisungen
    // derselben Antwort können dieselbe Stelle treffen, und die zweite muss das merken.
    const outcome = suggestChange(current, instruction, markedPlace)

    if (!outcome.ok) {
      discarded.push({ instruction, rejection: outcome.rejection })
      continue
    }

    transactions.push(outcome.transaction)
    current = outcome.state
    markedPlace = outcome.markedPlace
    suggestions.push(pendingSuggestion(outcome.suggestion, suggestions.length))
  }

  return {
    threadId: thread.id,
    transactions,
    state: current,
    message: answerMessage(answer.reply, discarded),
    suggestions,
  }
}

type DiscardedInstruction = { instruction: ChangeInstruction; rejection: ChangeRejection }

/**
 * Die Anlegezeit trägt den Platz in der Antwort als Millisekunde: gelesen werden die Zeilen
 * nach ihr, und trügen alle dieselbe, entschiede die Kennung — die Karte zeigte die Vorschläge
 * dann in einer anderen Reihenfolge als der Antworttext sie aufzählt.
 */
function pendingSuggestion(created: { id: string; reason: string }, position: number): Suggestion {
  return {
    id: created.id,
    reason: created.reason,
    status: 'pending',
    createdAt: new Date(Date.now() + position),
    decision: null,
  }
}

/**
 * Die verworfenen Anweisungen stehen **in der Nachricht** und nicht neben ihr: was der Thread
 * über sie sagt, muss einen Reload überstehen, und gespeichert wird von einer Antwort allein
 * die Nachricht. Ein Hinweis daneben wäre mit dem nächsten Laden verschwunden.
 */
function answerMessage(reply: string, discarded: DiscardedInstruction[]): Message {
  const body =
    discarded.length === 0
      ? reply
      : [reply, '', 'Nicht übernommen:', ...discarded.map(asLine)].join('\n')

  return { id: crypto.randomUUID(), author: 'ki', body, createdAt: new Date() }
}

function asLine({ instruction, rejection }: DiscardedInstruction): string {
  return `- „${instruction.quote}“ — ${rejectionReasons[rejection]}`
}

/** Jeder Ablehnungsgrund des Kommandos in den Worten, die im Thread stehen sollen. */
const rejectionReasons: Record<ChangeRejection, string> = {
  'quote-not-found': 'kommt in der markierten Stelle nicht vor',
  'quote-ambiguous': 'kommt in der markierten Stelle mehrfach vor',
  'crosses-block-boundary': 'reicht über eine Absatzgrenze',
  'line-break-in-replacement': 'würde einen neuen Absatz einfügen',
  'overlaps-pending': 'überschneidet einen offenen Vorschlag',
  'block-in-list-item': 'liegt in einem Listenpunkt',
  'no-change': 'ändert nichts',
}
