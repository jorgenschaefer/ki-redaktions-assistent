/**
 * Der Demo-Draft, den ein frischer Clone nach dem Seed vorfindet: ein geschriebener Text, eine
 * kommentierte Stelle darin und die aufgezeichnete Antwort der KI darauf.
 *
 * Er entsteht über **dieselben Kommandos wie die Anwendung** — verankern, vorschlagen,
 * speichern. Geschriebenes Dokument-JSON mit Auszeichnungen könnte Zustände tragen, die der
 * Abgleich beim Laden wieder wegräumt; der Demo-Draft wäre dann leer, und niemand bemerkte es
 * vor dem ersten Blick eines Prüfers.
 */
import type { EditorState } from '@tiptap/pm/state'
import type { AiAnswer } from '@/ai/ai-answer'
import { applyAiAnswer } from '@/ai/apply-ai-answer'
import { createDraft } from '@/drafts/create-draft'
import { getDraftsByLastChange, saveDraftRecord } from '@/drafts/draft-storage'
import { createEditorState } from '@/editor/editor-state'
import { editorSchema } from '@/editor/extensions'
import { committedTextProjection } from '@/suggestions/committed-text'
import { anchorThread } from '@/threads/anchor-thread'
import { findMarkedPlaces } from '@/threads/marked-place'
import { writtenByRedakteur, type Thread } from '@/threads/thread'

const demoDraftTitle = 'Stadtbäume: die Klimaanlage vor der Haustür'

const demoParagraphs = [
  'Die Sommer werden heißer, und in engen Straßen staut sich die Wärme bis in die Nacht. Wer das ändern will, braucht Schatten, und zwar dort, wo Menschen wohnen, gehen und warten.',
  'Warum gerade Bäume',
  'Ein Straßenbaum kühlt auch die Luft um sich herum, wo ein Sonnensegel sehr schnell an seine Grenzen kommt. Er spendet außerdem Schatten, wenn die Sonne am höchsten steht.',
]

/** Die kommentierte Stelle: die Zwischenüberschrift und der Absatz darunter. */
const markedPlaceText = demoParagraphs.slice(1).join('\n')

const demoQuestion =
  'Die zweite Zeile ist als Zwischenüberschrift gemeint, steht aber als Absatz da. Im Text darunter stört mich die Wertung — und dass nicht dasteht, warum das gerade für Fußgänger zählt.'

/**
 * Die aufgezeichnete Antwort des Modells — Wort für Wort in der Form, in der sie über die
 * Leitung käme. Sie steht hier, damit der Seed keinen Schlüssel braucht; was aus ihr wird,
 * entscheidet danach dasselbe Kommando wie im Betrieb.
 */
const recordedAiAnswer: AiAnswer = {
  reply:
    'Drei Änderungen, jede einzeln zu entscheiden: die Zeile als Zwischenüberschrift auszeichnen, die Wertung streichen und den Nutzen für Fußgänger ausschreiben.',
  instructions: [
    {
      type: 'block',
      quote: 'Warum gerade Bäume',
      blockType: 'heading2',
      reason: 'Die Zeile gliedert den Text und sollte als Zwischenüberschrift ausgezeichnet sein.',
    },
    {
      type: 'text',
      quote: 'sehr schnell an seine Grenzen kommt',
      replacement: 'an seine Grenzen kommt',
      reason: '„sehr schnell“ wertet, ohne etwas zu belegen.',
    },
    {
      type: 'text',
      quote: 'Er spendet außerdem Schatten, wenn die Sonne am höchsten steht.',
      replacement:
        'Er spendet außerdem Schatten, wenn die Sonne am höchsten steht — genau dann, wenn Fußgänger ihn am meisten brauchen.',
      reason: 'Der Nutzen für die Menschen auf der Straße bleibt sonst zwischen den Zeilen.',
    },
  ],
}

/**
 * Spielt den Demo-Draft ein, wenn er noch nicht dasteht. Der Seed-Läufer wird von Hand
 * aufgerufen und läuft dabei auch schon mal ein zweites Mal; zwei gleiche Drafts nebeneinander
 * wären für einen Prüfer schlicht verwirrend.
 */
export async function seedDemoDraft(): Promise<boolean> {
  const seeded = await getDraftsByLastChange()
  if (seeded.some((draft) => draft.title === demoDraftTitle)) return false

  const written = createEditorState(writtenDemoText())
  const { transaction, thread } = anchorThread(written, markedPlaceIn(written))
  const commented = written.apply(transaction)

  const markedPlace = findMarkedPlaces(commented.doc).get(thread.id)
  if (!markedPlace) throw new Error('Der Demo-Thread hat keine markierte Stelle bekommen.')

  const answered = applyAiAnswer(commented, { id: thread.id, markedPlace }, recordedAiAnswer)

  // Was das Kommando ablehnt, stünde als Zeile in der Nachricht und fehlte als Vorschlag im
  // Text. Der Demo-Draft wäre damit halb so viel wert wie er verspricht — lieber laut hier.
  if (answered.suggestions.length !== recordedAiAnswer.instructions.length) {
    throw new Error(`Nur ${answered.suggestions.length} Vorschläge aus der Demo-Antwort.`)
  }

  // Die Frage steht eine Minute vor der Antwort, weil sie eine Minute vor ihr gestellt wurde.
  // Ohne diesen Abstand entschiede bei gleicher Millisekunde die Kennung, in welcher Reihenfolge
  // das Gespräch dasteht.
  const askedAt = new Date(answered.message.createdAt.getTime() - 60_000)

  // Die Zeile entsteht erst, wenn die Inhalte stehen: bräche das Bauen darüber ab, hielte der
  // Abgleich oben einen leeren Draft für den fertigen und kein weiterer Seed käme an ihm vorbei.
  const draft = await createDraft({ title: demoDraftTitle, targetFormat: 'linkedin-post' })

  await saveDraftRecord({
    id: draft.id,
    doc: answered.state.doc.toJSON(),
    threads: [
      {
        ...thread,
        createdAt: askedAt,
        messages: [writtenByRedakteur(demoQuestion, askedAt), answered.message],
        suggestions: answered.suggestions,
      } satisfies Thread,
    ],
  })

  return true
}

/**
 * Der Text entsteht aus dem geteilten Schema statt aus geschriebenem JSON: er trägt keine
 * Auszeichnung, und die entsteht gleich über die Kommandos.
 */
function writtenDemoText() {
  return editorSchema.topNodeType.create(
    null,
    demoParagraphs.map((paragraph) =>
      editorSchema.nodes.paragraph.create(null, editorSchema.text(paragraph)),
    ),
  )
}

/**
 * Die Stelle wird im festgeschriebenen Text gesucht und von dort ins Dokument zurückgerechnet
 * — dieselbe Projektion, mit der auch ein Zitat aufgelöst wird. Gezählte Positionen wichen
 * still ab, sobald ein Absatz umgeschrieben wird.
 */
function markedPlaceIn(state: EditorState) {
  const projection = committedTextProjection(state.doc)
  const start = projection.text.indexOf(markedPlaceText)
  if (start < 0) throw new Error('Die kommentierte Stelle steht nicht im Demo-Text.')

  return projection.rangeOf(start, markedPlaceText.length)
}
