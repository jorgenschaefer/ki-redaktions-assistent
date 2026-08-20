/**
 * Was das Modell zu sehen bekommt, und in welchen Worten. Der Kontext entsteht auf dem Server
 * aus dem gespeicherten Stand — nicht aus einer zweiten, ungeprüften Kopie des Dokuments im
 * Browser.
 *
 * Das Fachgebiet steht in keiner Regel: **worum** es geht, sagen Titel, Zielformat und Text des
 * Drafts, **was** zu tun ist, sagt das Gespräch. Stünde ein Gebiet in den Anweisungen, zöge das
 * Modell dessen Sprache in jeden Draft, der von etwas anderem handelt.
 *
 * Der Dokumenttext ist durchweg der **festgeschriebene**: sähe das Modell den Text offener
 * Einfügungen, hielte es ihn für bereits geschrieben, und ein zurückkommendes Zitat fußte auf
 * Zeichen, die im Text so nie standen.
 */
import { targetFormatLabels, type TargetFormat } from '@/drafts/draft'
import { blockKinds } from '@/suggestions/block-kind'
import type { MessageAuthor } from '@/threads/thread'

/** Ein Gespräch, wie das Modell es liest: sein verankerter Wortlaut und sein Verlauf. */
export type AiThreadContext = {
  quotedText: string
  messages: { author: MessageAuthor; body: string }[]
}

export type AiContext = {
  /** Worum es geht, in einer Zeile — die Regeln nennen kein Fachgebiet mehr. */
  title: string
  targetFormat: TargetFormat
  committedText: string
  markedPlaceText: string
  thread: AiThreadContext
  /** Die Gespräche zu den übrigen Stellen des Drafts — sie sagen, was anderswo schon gilt. */
  otherThreads: AiThreadContext[]
}

/**
 * Die Regeln stehen getrennt vom Stoff, damit sie über alle Aufrufe eines Drafts hinweg
 * unverändert bleiben. Sie wiederholen, was die Kommandos ohnehin erzwingen — eine Anweisung,
 * die sie bricht, wird verworfen und der Aufruf ist umsonst gewesen.
 */
export const aiInstructions = [
  'Du bist Redaktionsassistenz für kurze deutschsprachige Texte.',
  '',
  'Du schreibst den Text nicht neu. Du schlägst einzelne, begründete Änderungen vor.',
  '',
  'Regeln für jede Änderungsanweisung:',
  '- Ändere ausschließlich Text innerhalb der markierten Stelle.',
  '- `quote` muss **wörtlich und genau einmal** in der markierten Stelle vorkommen.',
  '- `quote` darf keinen Zeilenumbruch enthalten: eine Änderung liegt in genau einem Absatz.',
  '- `replacement` darf keinen Zeilenumbruch enthalten: ein Ersatz bleibt in dem einen Absatz,',
  '  in dem sein `quote` steht. Ein zweiter Absatz lässt sich nicht vorschlagen.',
  '- Zwei Anweisungen derselben Antwort dürfen sich nicht überschneiden.',
  '- `{ "type": "text" }` ersetzt `quote` durch `replacement`; ein leeres `replacement` löscht.',
  '- `{ "type": "block" }` ändert die Blockart des Absatzes, der `quote` enthält, und lässt',
  // Dieselbe Aufstellung, gegen die die Antwort geprüft wird. Ausgeschrieben wiche der
  // Regeltext still von ihr ab, sobald eine Art dazukäme: das Schema nähme die neue an, das
  // Modell erführe nie von ihr, und nichts fiele auf.
  `  seinen Text unberührt. Mögliche Werte: ${blockKinds.map((kind) => `\`${kind}\``).join(', ')}.`,
  '- `reason` ist ein kurzer deutscher Satz, der die Änderung begründet.',
  '',
  'Fällt dir nichts auf, antworte mit einer leeren Liste von Anweisungen und sage es in `reply`.',
].join('\n')

export function aiPrompt(context: AiContext): string {
  return [
    `Titel des Drafts: ${context.title}`,
    `Zielformat des Drafts: ${targetFormatLabels[context.targetFormat]}`,
    '',
    section('Der Text des Drafts', context.committedText),
    section('Die markierte Stelle, innerhalb derer du ändern darfst', context.markedPlaceText),
    section('Das Gespräch zu dieser Stelle', conversation(context.thread)),
    context.otherThreads.length > 0
      ? section(
          'Die Gespräche zu den übrigen Stellen des Drafts',
          context.otherThreads.map(conversation).join('\n\n'),
        )
      : '',
  ]
    .filter((part) => part.length > 0)
    .join('\n')
}

function section(heading: string, body: string): string {
  return `## ${heading}\n\n${body}\n`
}

const authorLabels: Record<MessageAuthor, string> = { redakteur: 'Redakteur', ki: 'Du' }

function conversation(thread: AiThreadContext): string {
  return [
    `Verankert an: „${thread.quotedText}“`,
    ...thread.messages.map((message) => `${authorLabels[message.author]}: ${message.body}`),
  ].join('\n')
}
