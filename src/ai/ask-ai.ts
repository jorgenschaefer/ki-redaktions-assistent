/**
 * Die KI in einem Thread fragen: der Kontext entsteht hier, auf dem Server, aus dem
 * gespeicherten Stand — nicht aus einer zweiten Kopie des Dokuments im Browser, die niemand
 * geprüft hat.
 *
 * **Geschrieben wird nichts.** Der Aufruf gibt Antworttext und geprüfte Anweisungen zurück;
 * angewandt werden sie im Browser gegen den lebenden Zustand des Editors. Deshalb ist ein
 * Fehlschlag hier folgenlos: es wurde nie etwas angewandt.
 */
import type { LanguageModel } from 'ai'
import { z } from 'zod'
import { getDraftById } from '@/drafts/draft-storage'
import { draftIdSchema } from '@/drafts/draft'
import { editorSchema } from '@/editor/extensions'
import { committedText } from '@/suggestions/committed-text'
import { findMarkedPlaces } from '@/threads/marked-place'
import type { Thread } from '@/threads/thread'
import type { AiAnswer } from './ai-answer'
import type { AiContext, AiThreadContext } from './ai-context'
import { askModelForChanges } from './ask-model'

/** Die Kennungen kommen aus der geladenen Seite; geprüft werden sie trotzdem. */
export const askAiSchema = z.object({
  draftId: draftIdSchema,
  threadId: z.string({ error: 'Die Kennung des Threads fehlt.' }).trim().min(1),
})

export type AskAi = z.infer<typeof askAiSchema>

/**
 * Ein Fehlschlag trägt keinen Grund über die Leitung. Der Redakteur bekommt seinen Grund
 * ohnehin nicht von hier: ob ein Schlüssel eingerichtet ist und ob der Thread noch einen
 * Anker hat, rechnet die Karte aus dem aus, was vor ihr steht — schneller und ohne Runde zum
 * Server. Ein zweiter, nie gelesener Satz derselben Gründe wiche von jenem nur ab.
 *
 * Was der Betrieb wissen muss, steht im Protokoll und nicht in der Antwort.
 */
export type AskAiResult = { ok: true; answer: AiAnswer } | { ok: false }

export async function askAiInThread(
  asked: AskAi,
  model: LanguageModel,
  signal?: AbortSignal,
): Promise<AskAiResult> {
  const context = await aiContextOf(asked)
  if (!context.ok) return context

  try {
    return { ok: true, answer: await askModelForChanges(model, context.context, signal) }
  } catch (failure) {
    // Ein Fehlschlag, eine Zeitüberschreitung und eine unlesbare Antwort sind dasselbe
    // Ereignis für den Redakteur: es ist nichts entstanden, und nichts hat sich geändert.
    // Wer den Dienst betreibt, braucht dagegen den Unterschied — ein abgelehnter Schlüssel
    // sieht sonst aus wie ein stummes Modell, und beide Male steht im Zugriffsprotokoll
    // nichts als ein POST mit Status 200.
    console.error('Der Modellaufruf ist gescheitert:', reasonOf(failure))

    return { ok: false }
  }
}

/**
 * Vom Fehlschlag geht sein **Grund** ins Protokoll und nicht er selbst. Der Fehler des SDK
 * trägt die gesendete Nutzlast an sich, und die ist der ganze Draft samt jeder Zeile jedes
 * Threads; Node druckt die eigenen Felder eines Fehlers mit aus. Ein Protokoll hat ein
 * anderes Publikum als die Anwendung — der Text des Redakteurs gehört nicht hinein.
 *
 * Der Status kommt mit, weil er die Fälle trennt, für die die Zeile da ist: abgelehnter
 * Schlüssel, Mengenbegrenzung, stummer Dienst.
 */
function reasonOf(failure: unknown): string {
  if (!(failure instanceof Error)) return String(failure)

  const status = 'statusCode' in failure ? ` (HTTP ${String(failure.statusCode)})` : ''

  return `${failure.name}: ${failure.message}${status}`
}

type AiContextOutcome = { ok: true; context: AiContext } | { ok: false }

/**
 * Der Kontext steht **vor** dem Aufruf fest: fehlt der Thread oder seine markierte Stelle,
 * wird gar nicht erst gefragt. Ein Aufruf ohne Ziel kostet nur Zeit und Geld.
 */
async function aiContextOf(asked: AskAi): Promise<AiContextOutcome> {
  const draft = await getDraftById(asked.draftId)
  if (!draft) return { ok: false }

  const thread = draft.threads.find((candidate) => candidate.id === asked.threadId)
  if (!thread) return { ok: false }

  const doc = editorSchema.nodeFromJSON(draft.doc)
  // Kein Anker ist keine Störung, sondern ein Zustand: der Redakteur hat die Textstelle
  // weggeschrieben, und es gibt keine Spanne mehr, in der ein Zitat aufzulösen wäre. Die
  // Karte sagt das von sich aus; hier wird nur nicht gefragt.
  const markedPlace = findMarkedPlaces(doc).get(thread.id)
  if (!markedPlace) return { ok: false }

  return {
    ok: true,
    context: {
      title: draft.title,
      targetFormat: draft.targetFormat,
      committedText: committedText(doc),
      markedPlaceText: committedText(doc, markedPlace),
      thread: asConversation(thread),
      otherThreads: draft.threads
        .filter((candidate) => candidate.id !== thread.id)
        .map(asConversation),
    },
  }
}

function asConversation(thread: Thread): AiThreadContext {
  return {
    quotedText: thread.quotedText,
    messages: thread.messages.map((message) => ({ author: message.author, body: message.body })),
  }
}
