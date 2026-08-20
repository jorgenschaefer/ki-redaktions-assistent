/**
 * Der Thread als Entität am Draft: eine an einer Textstelle verankerte Karte mit ihrem
 * Verlauf. Es gibt keine Art und keinen Erledigt-Zustand — ein Thread ist entweder ein
 * Gespräch mit der KI oder eine Notiz an sich selbst, und das entscheidet allein sein Verlauf.
 */
import type { Suggestion } from '@/suggestions/suggestion'
import type { SuggestionOnCard } from '@/suggestions/suggestion-on-card'

/**
 * Die Verfasser einer Nachricht, als Aufstellung und daraus abgeleiteter Typ — wie das
 * Zielformat am Draft und der Status am Vorschlag. Zwei getrennte Listen wichen still
 * voneinander ab: einen Verfasser nur hier zu ergänzen typcheckt überall durch, und danach
 * wiese der Speicher-Endpunkt jede Nutzlast mit so einer Nachricht ohne Grund ab.
 */
export const messageAuthors = ['redakteur', 'ki'] as const

export type MessageAuthor = (typeof messageAuthors)[number]

/** Chronologisch und unveränderlich: eine geschriebene Nachricht wird nie fortgeschrieben. */
export type Message = {
  id: string
  author: MessageAuthor
  body: string
  createdAt: Date
}

/**
 * `quotedText` wird **einmal beim Anlegen** festgehalten und nie fortgeschrieben: er ist die
 * Beschriftung der Karte und wird gerade dann noch gebraucht, wenn die Ankermarke verschwunden
 * ist.
 */
export type Thread = {
  id: string
  quotedText: string
  createdAt: Date
  messages: Message[]
  /** Was die KI in diesem Thread vorgeschlagen hat — offen wie entschieden. */
  suggestions: Suggestion[]
}

/**
 * Derselbe Thread, wie die Seitenleiste ihn zeigt: um das ergänzt, was allein das Dokument
 * weiß. Beides steht hier und nicht in `Thread`, weil es nichts ist, was gespeichert würde —
 * es wird bei jeder Bearbeitung neu gelesen.
 */
export type ThreadOnCard = Omit<Thread, 'suggestions'> & {
  /** Ob seine Textstelle noch dasteht. Ohne sie bleibt der Karte allein ihr Wortlaut. */
  anchored: boolean
  suggestions: SuggestionOnCard[]
}

/**
 * Eine Nachricht, wie der Redakteur sie schreibt. Die Kennung entsteht hier und nicht in der
 * Datenbank, weil die Nachricht in der Karte steht, bevor ein Speichervorgang sie kennt.
 */
export function writtenByRedakteur(body: string, createdAt = new Date()): Message {
  return { id: crypto.randomUUID(), author: 'redakteur', body, createdAt }
}

/**
 * Eine Antwort des Redakteurs hängt hinten an. Was einmal geschrieben ist, wird nie
 * fortgeschrieben — der Verlauf wächst, er ändert sich nicht.
 */
export function replyToThread(threads: Thread[], threadId: string, body: string): Thread[] {
  return changedThread(threads, threadId, (thread) => ({
    ...thread,
    messages: [...thread.messages, writtenByRedakteur(body)],
  }))
}

/**
 * Was die KI geantwortet hat, zieht in den Thread ein: ihre Nachricht in den Verlauf, ihre
 * Vorschläge in die Zeilen daneben. Beides gehört zusammen und geht in **einem**
 * Speichervorgang zurück — eine Nachricht ohne ihre Vorschläge wäre ein Versprechen, das das
 * Dokument nicht hält.
 */
export function answerFromAiInThread(
  threads: Thread[],
  threadId: string,
  answer: { message: Message; suggestions: Suggestion[] },
): Thread[] {
  return changedThread(threads, threadId, (thread) => ({
    ...thread,
    messages: [...thread.messages, answer.message],
    suggestions: [...thread.suggestions, ...answer.suggestions],
  }))
}

/**
 * Die entschiedene Zeile tritt an die Stelle der offenen. Wie sie danach aussieht, entscheidet
 * das Vorschlagsmodul; hier steht allein, wo sie hingehört.
 */
export function decidedSuggestionInThread(
  threads: Thread[],
  threadId: string,
  decided: Suggestion,
): Thread[] {
  return changedThread(threads, threadId, (thread) => ({
    ...thread,
    suggestions: thread.suggestions.map((suggestion) =>
      suggestion.id === decided.id ? decided : suggestion,
    ),
  }))
}

/** Dieselbe Liste, in der ein Thread ersetzt ist. Einen unbekannten zu ändern ändert nichts. */
function changedThread(
  threads: Thread[],
  threadId: string,
  change: (thread: Thread) => Thread,
): Thread[] {
  return threads.map((thread) => (thread.id === threadId ? change(thread) : thread))
}
