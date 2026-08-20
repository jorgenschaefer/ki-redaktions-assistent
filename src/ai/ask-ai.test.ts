import { inspect } from 'node:util'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/db/test-database'
import { prisma } from '@/db/prisma'
import { createDraftRecord, saveDraftRecord } from '@/drafts/draft-storage'
import type { Thread } from '@/threads/thread'
import { askAiInThread } from './ask-ai'
import {
  modelAnswering,
  modelFailingWith,
  modelFailingWithSentPayload,
  modelHangingUntilAborted,
} from './test-models'

afterEach(() => vi.restoreAllMocks())

/**
 * Ein Dokument mit einer offenen Einfügung im Anker: was das Modell sieht, ist der
 * festgeschriebene Text — der Text der Einfügung stand nie im Dokument.
 */
const documentWithThread = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          marks: [{ type: 'threadAnchor', attrs: { threadId: 't1' } }],
          text: 'Parkbetreiber',
        },
        { type: 'text', marks: [{ type: 'insertion', attrs: { suggestionId: 's1' } }], text: 'XYZ' },
        { type: 'text', text: ' müssen liefern' },
      ],
    },
    { type: 'paragraph', content: [{ type: 'text', text: 'Das Band trägt die ersten Blüten.' }] },
  ],
}

const askedThread: Thread = {
  id: 't1',
  quotedText: 'Parkbetreiber',
  createdAt: new Date('2026-08-19T10:00:00Z'),
  messages: [
    {
      id: 'm1',
      author: 'redakteur',
      body: 'Klingt zu technisch.',
      createdAt: new Date('2026-08-19T10:00:00Z'),
    },
  ],
  suggestions: [],
}

/** Ein zweiter Thread ohne Anker im Dokument — sein Gespräch gehört trotzdem in den Kontext. */
const otherThread: Thread = {
  id: 't2',
  quotedText: 'Steuerung',
  createdAt: new Date('2026-08-19T11:00:00Z'),
  messages: [
    {
      id: 'm2',
      author: 'redakteur',
      body: 'Hier bitte präzise bleiben.',
      createdAt: new Date('2026-08-19T11:00:00Z'),
    },
  ],
  suggestions: [],
}

const usableAnswer = JSON.stringify({
  reply: 'Ein Vorschlag.',
  instructions: [
    { type: 'text', quote: 'Parkbetreiber', replacement: 'Stadtparkbetreiber', reason: 'Genauer.' },
  ],
})

const failingModel = modelFailingWith('Netz weg')

/** Ein Stück des Drafts, das in keinem Protokoll auftauchen darf. */
const committedDraftText = 'Der Parkbetreiber plant die Pflege.'

/** Was das Modell zu lesen bekommt — alle Textteile der Nachrichten in einer Zeichenkette. */
function promptTextOf(model: { doGenerateCalls: { prompt: unknown }[] }): string {
  return JSON.parse(JSON.stringify(model.doGenerateCalls[0].prompt))
    .flatMap((message: { content: unknown }) =>
      typeof message.content === 'string'
        ? [message.content]
        : (message.content as { text?: string }[]).map((part) => part.text ?? ''),
    )
    .join('\n')
}

/** Der Abschnitt unter dieser Überschrift, ohne die folgenden. */
function sectionOf(prompt: string, heading: string): string {
  return (prompt.split(`## ${heading}`)[1] ?? '').split('\n## ')[0].trim()
}

const markedPlaceHeading = 'Die markierte Stelle, innerhalb derer du ändern darfst'

async function draftWithThreads(...threads: Thread[]): Promise<string> {
  const draft = await createDraftRecord(
    { title: 'Baumpflege', targetFormat: 'linkedin-post' },
    documentWithThread,
  )
  await saveDraftRecord({ id: draft.id, doc: documentWithThread, threads })

  return draft.id
}

describe('Die KI in einem Thread fragen', () => {
  it('gibt Antworttext und geprüfte Anweisungen zurück', async () => {
    const draftId = await draftWithThreads(askedThread)

    const result = await askAiInThread(
      { draftId, threadId: 't1' },
      modelAnswering(usableAnswer),
    )

    expect(result).toMatchObject({
      ok: true,
      answer: { reply: 'Ein Vorschlag.', instructions: [{ quote: 'Parkbetreiber' }] },
    })
  })

  /**
   * Der Titel sagt in einer Zeile, worum es geht — die Regeln sagen es nicht mehr. Ohne ihn
   * müsste das Modell den Gegenstand des Drafts aus dem Fließtext erraten.
   */
  it('zeigt dem Modell den Titel des Drafts', async () => {
    const draftId = await draftWithThreads(askedThread)
    const model = modelAnswering(usableAnswer)

    await askAiInThread({ draftId, threadId: 't1' }, model)

    expect(promptTextOf(model)).toContain('Baumpflege')
  })

  it('zeigt dem Modell das Zielformat, den Text, die Stelle und die Gespräche', async () => {
    const draftId = await draftWithThreads(askedThread, otherThread)
    const model = modelAnswering(usableAnswer)

    await askAiInThread({ draftId, threadId: 't1' }, model)
    const prompt = JSON.stringify(model.doGenerateCalls[0].prompt)

    expect(prompt).toContain('LinkedIn-Post')
    expect(prompt).toContain('Das Band trägt die ersten Blüten.')
    expect(prompt).toContain('Klingt zu technisch.')
    expect(prompt).toContain('Hier bitte präzise bleiben.')
  })

  /**
   * Der Text offener Einfügungen ist nie festgeschrieben worden. Sähe das Modell ihn, fußte
   * ein zurückkommendes Zitat auf Zeichen, die im Dokument so nie standen.
   */
  it('zeigt dem Modell den festgeschriebenen Text und nicht das rohe Dokument', async () => {
    const draftId = await draftWithThreads(askedThread)
    const model = modelAnswering(usableAnswer)

    await askAiInThread({ draftId, threadId: 't1' }, model)

    expect(JSON.stringify(model.doGenerateCalls[0].prompt)).not.toContain('XYZ')
  })

  /**
   * Die Stelle ist das Ziel und nicht der Text daneben: bekäme das Modell hier das ganze
   * Dokument, zitierte es Wörter von überall her, und jede Anweisung fiele beim Auflösen als
   * „nicht gefunden“ durch — lautlos und ohne einen einzigen Vorschlag.
   */
  it('zeigt dem Modell als markierte Stelle allein die Spanne des gefragten Threads', async () => {
    const draftId = await draftWithThreads(askedThread)
    const model = modelAnswering(usableAnswer)

    await askAiInThread({ draftId, threadId: 't1' }, model)

    expect(sectionOf(promptTextOf(model), markedPlaceHeading)).toBe('Parkbetreiber')
  })

  /** Die Regeln, ohne die das Modell Zitate liefert, die sich nicht auflösen lassen. */
  it('gibt dem Modell die Regeln mit, nach denen es antworten soll', async () => {
    const draftId = await draftWithThreads(askedThread)
    const model = modelAnswering(usableAnswer)

    await askAiInThread({ draftId, threadId: 't1' }, model)

    expect(promptTextOf(model)).toContain('genau einmal')
  })

  /** Der gefragte Thread steht unter seiner eigenen Überschrift — und nur dort. */
  it('führt das Gespräch des gefragten Threads nicht auch unter den übrigen', async () => {
    const draftId = await draftWithThreads(askedThread, otherThread)
    const model = modelAnswering(usableAnswer)

    await askAiInThread({ draftId, threadId: 't1' }, model)

    expect(promptTextOf(model).match(/Klingt zu technisch\./g)).toHaveLength(1)
  })

  /** Ohne Anker gibt es keine Stelle, innerhalb derer ein Zitat aufzulösen wäre. */
  it('fragt gar nicht erst, wenn der Thread seinen Anker verloren hat', async () => {
    const draftId = await draftWithThreads(askedThread, otherThread)
    const model = modelAnswering(usableAnswer)

    const result = await askAiInThread({ draftId, threadId: 't2' }, model)

    expect(result).toEqual({ ok: false })
    expect(model.doGenerateCalls).toEqual([])
  })

  it('weist einen Thread ab, den es an diesem Draft nicht gibt', async () => {
    const draftId = await draftWithThreads(askedThread)
    const model = modelAnswering(usableAnswer)

    const result = await askAiInThread({ draftId, threadId: 'fremd' }, model)

    expect(result).toMatchObject({ ok: false })
    expect(model.doGenerateCalls).toEqual([])
  })

  it('weist einen Draft ab, den es nicht gibt', async () => {
    const result = await askAiInThread(
      { draftId: 'gibt-es-nicht', threadId: 't1' },
      modelAnswering(usableAnswer),
    )

    expect(result).toMatchObject({ ok: false })
  })
})

describe('Ein gescheiterter Modellaufruf', () => {
  it('meldet den Fehlschlag, statt ihn zu werfen', async () => {
    const draftId = await draftWithThreads(askedThread)

    expect(await askAiInThread({ draftId, threadId: 't1' }, failingModel)).toEqual({
      ok: false,
    })
  })

  /**
   * Der Redakteur bekommt einen Satz, der ihm nichts zu tun gibt — mehr wäre ihm auch nicht
   * geholfen. Wer den Dienst betreibt, braucht dagegen den Grund, und ohne diese Zeile
   * verschwindet er im Fang: im Zugriffsprotokoll steht dann nur ein POST mit Status 200.
   */
  it('schreibt den Grund ins Protokoll, statt ihn zu verschlucken', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const draftId = await draftWithThreads(askedThread)

    await askAiInThread({ draftId, threadId: 't1' }, failingModel)

    expect(logged.mock.calls.flat().join(' ')).toContain('Netz weg')
  })

  /**
   * Der Fehler des SDK trägt die gesendete Nutzlast an sich, und die ist der ganze Draft
   * samt jeder Zeile jedes Threads. Wer ihn im Ganzen protokolliert, schreibt den Text des
   * Redakteurs in ein Protokoll, das ein anderes Publikum hat als die Anwendung —
   * ausgelöst von etwas so Beiläufigem wie einem abgelehnten Schlüssel.
   *
   * Gemessen wird, was `console.error` wirklich ausgäbe: Node druckt die eigenen Felder
   * eines Fehlers mit, `String(fehler)` sähe davon nichts.
   */
  it('schreibt den Grund ins Protokoll, aber nicht den Text des Drafts', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const draftId = await draftWithThreads(askedThread)

    await askAiInThread(
      { draftId, threadId: 't1' },
      modelFailingWithSentPayload('Schlüssel abgelehnt', committedDraftText),
    )

    const written = logged.mock.calls.flat().map((argument) => inspect(argument)).join(' ')
    expect(written).toContain('Schlüssel abgelehnt')
    expect(written).not.toContain(committedDraftText)
  })

  it('meldet eine schemawidrige Antwort als Fehlschlag', async () => {
    const draftId = await draftWithThreads(askedThread)
    const model = modelAnswering(JSON.stringify({ reply: 'Ja.', instructions: [{ type: 'rewrite' }] }))

    expect(await askAiInThread({ draftId, threadId: 't1' }, model)).toEqual({
      ok: false,
    })
  })

  it('meldet eine Zeitüberschreitung als Fehlschlag', async () => {
    const draftId = await draftWithThreads(askedThread)
    expect(
      await askAiInThread(
        { draftId, threadId: 't1' },
        modelHangingUntilAborted(),
        AbortSignal.timeout(5),
      ),
    ).toEqual({ ok: false })
  })

  /** Thread, Vorschläge und der Auszeichnungsbestand bleiben, wie sie standen. */
  it('schreibt bei jedem Fehlschlag nichts', async () => {
    const draftId = await draftWithThreads(askedThread)
    const before = await prisma.draft.findUniqueOrThrow({ where: { id: draftId } })

    await askAiInThread({ draftId, threadId: 't1' }, failingModel)

    expect(await prisma.message.count()).toBe(1)
    expect(await prisma.suggestion.count()).toBe(0)
    expect(await prisma.draft.findUniqueOrThrow({ where: { id: draftId } })).toEqual(before)
  })

  /** Der Server wendet auch bei gelungenem Aufruf nichts an — das tut der Browser. */
  it('schreibt auch bei gelungenem Aufruf nichts', async () => {
    const draftId = await draftWithThreads(askedThread)
    const before = await prisma.draft.findUniqueOrThrow({ where: { id: draftId } })

    await askAiInThread({ draftId, threadId: 't1' }, modelAnswering(usableAnswer))

    expect(await prisma.message.count()).toBe(1)
    expect(await prisma.suggestion.count()).toBe(0)
    expect(await prisma.draft.findUniqueOrThrow({ where: { id: draftId } })).toEqual(before)
  })
})
