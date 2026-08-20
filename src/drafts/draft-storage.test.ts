import { describe, expect, it } from 'vitest'
import '@/db/test-database'
import { prisma } from '@/db/prisma'
import type { NewDraft, RenameDraft } from './draft'
import type { SaveDraft } from './save-draft'
import { createEmptyDocument } from '@/editor/document'
import type { Message, Thread } from '@/threads/thread'
import type { Suggestion } from '@/suggestions/suggestion'
import {
  createDraftRecord,
  deleteDraftRecord,
  getDraftById,
  getDraftsByLastChange,
  renameDraftRecord,
  saveDraftRecord,
} from './draft-storage'

const emptyDocument = createEmptyDocument()

/** Ein Dokument, wie es aus dem Editor kommt: mit offener Löschung, Einfügung und Anker. */
const markedDocument = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      attrs: { blockTypeChange: { suggestionId: 's1', from: 'paragraph', to: 'heading2' } },
      content: [
        {
          type: 'text',
          marks: [{ type: 'deletion', attrs: { suggestionId: 's2', quotedText: 'Baum' } }],
          text: 'Baum',
        },
        {
          type: 'text',
          marks: [{ type: 'insertion', attrs: { suggestionId: 's2' } }],
          text: 'Busch',
        },
        {
          type: 'text',
          marks: [{ type: 'threadAnchor', attrs: { threadId: 't1' } }],
          text: 'pflege',
        },
      ],
    },
  ],
}

/** Eine noch offene Vorschlagszeile zu den Marken im Dokument oben. */
const suggestion: Suggestion = {
  id: 's2',
  reason: '„Busch“ ist geläufiger.',
  status: 'pending',
  createdAt: new Date('2026-08-19T10:05:00Z'),
  decision: null,
}

/** Ein Thread, wie ihn der Browser nach dem Kommentieren einer Textstelle mitschickt. */
const thread: Thread = {
  id: 't1',
  quotedText: 'Süd-Tor-Beet',
  createdAt: new Date('2026-08-19T10:00:00Z'),
  suggestions: [],
  messages: [
    {
      id: 'm1',
      author: 'redakteur',
      body: 'Klingt zu technisch.',
      createdAt: new Date('2026-08-19T10:00:00Z'),
    },
  ],
}

/** Die Antwort der KI in diesem Thread — eine Nachricht, die noch nicht geschrieben ist. */
const reply: Message = {
  id: 'm2',
  author: 'ki',
  body: 'Kürzer geht auch.',
  createdAt: new Date('2026-08-19T11:00:00Z'),
}

/**
 * Ein Thread, an dem ein Speichervorgang scheitert: seine Nachricht trägt eine unbrauchbare
 * Anlegezeit. Er steht in der Nutzlast **hinter** allem, was tatsächlich geschrieben wird.
 */
const withUnwritableMessage: Thread = {
  ...thread,
  id: 't3',
  messages: [{ ...reply, id: 'm3', createdAt: new Date('kaputt') }],
}

/** Ein Draft, dessen Stand samt Thread schon in der Datenbank steht. */
async function createExistingDraftWith(existing: Thread) {
  const created = await createDraftRecord(
    { title: 'Baumpflege', targetFormat: 'linkedin-post' },
    emptyDocument,
  )
  await saveDraftRecord({ id: created.id, doc: markedDocument, threads: [existing] })

  return created
}

describe('Draft-Datenzugriff', () => {
  it('legt einen Draft mit Titel, Zielformat und Dokument an', async () => {
    const draft = await createDraftRecord(
      { title: 'Baumpflege', targetFormat: 'linkedin-post' },
      emptyDocument,
    )

    expect(draft).toMatchObject({
      title: 'Baumpflege',
      targetFormat: 'linkedin-post',
      doc: emptyDocument,
    })
    expect(draft.id).toMatch(/\S/)
  })

  it('liest einen angelegten Draft samt Dokument wieder ein', async () => {
    const created = await createDraftRecord(
      { title: 'Redispatch', targetFormat: 'editorial-paragraph' },
      emptyDocument,
    )

    expect(await getDraftById(created.id)).toEqual(created)
  })

  it('meldet einen unbekannten Draft als nicht vorhanden', async () => {
    expect(await getDraftById('gibtesnicht')).toBeNull()
  })

  it('meldet eine beschädigte Dokumentspalte laut, statt sie durchzureichen', async () => {
    await prisma.draft.create({
      data: { id: 'kaputt', title: 'Kaputt', targetFormat: 'linkedin-post', doc: 'kein JSON' },
    })
    await prisma.draft.create({
      data: { id: 'formlos', title: 'Formlos', targetFormat: 'linkedin-post', doc: '{"a":1}' },
    })
    await prisma.draft.create({
      data: { id: 'zahlart', title: 'Zahlart', targetFormat: 'linkedin-post', doc: '{"type":42}' },
    })
    await prisma.draft.create({
      data: {
        id: 'inhaltlos',
        title: 'Inhaltlos',
        targetFormat: 'linkedin-post',
        doc: '{"type":"doc","content":"kein Feld"}',
      },
    })

    await expect(getDraftById('kaputt')).rejects.toThrow()
    await expect(getDraftById('formlos')).rejects.toThrow()
    await expect(getDraftById('zahlart')).rejects.toThrow()
    await expect(getDraftById('inhaltlos')).rejects.toThrow()
  })

  /** Auch der Protokollschnappschuss ist eine Spalte, die von Hand beschrieben sein kann. */
  it('meldet einen beschädigten Protokollschnappschuss in der Zeile laut', async () => {
    const created = await createExistingDraftWith(thread)
    await prisma.suggestion.create({
      data: {
        id: 's4',
        threadId: thread.id,
        reason: 'Genauer.',
        status: 'accepted',
        decision: '{"kind":"replace"}',
        createdAt: new Date('2026-08-19T10:05:00Z'),
      },
    })

    await expect(getDraftById(created.id)).rejects.toThrow()
  })

  it('meldet ein unbekanntes Zielformat in der Zeile laut', async () => {
    await prisma.draft.create({
      data: { id: 'fremd', title: 'Fremd', targetFormat: 'tweet', doc: JSON.stringify(emptyDocument) },
    })

    await expect(getDraftById('fremd')).rejects.toThrow()
    await expect(getDraftsByLastChange()).rejects.toThrow()
  })

  /**
   * Der Datenzugriff benennt die Spalten, die er schreibt. Käme hier ein Streuoperator über
   * das Domänenobjekt zum Einsatz, entschiede die Nutzlast des Browsers über die Kennung.
   */
  it('schreibt nur Titel, Zielformat und Dokument — nichts sonst', async () => {
    const draft = await createDraftRecord(
      { title: 'Baumpflege', targetFormat: 'linkedin-post', id: 'untergeschoben' } as NewDraft,
      emptyDocument,
    )

    expect(draft.id).not.toBe('untergeschoben')
    expect(await getDraftById('untergeschoben')).toBeNull()
  })

  it('ordnet gleich alte Drafts stabil, statt sie dem Zufall zu überlassen', async () => {
    const gleichzeitig = new Date('2026-08-19T12:00:00Z')
    for (const title of ['A', 'B', 'C']) {
      const created = await createDraftRecord({ title, targetFormat: 'linkedin-post' }, emptyDocument)
      await prisma.draft.update({ where: { id: created.id }, data: { updatedAt: gleichzeitig } })
    }

    const first = (await getDraftsByLastChange()).map((summary) => summary.id)
    const second = (await getDraftsByLastChange()).map((summary) => summary.id)

    expect(first).toEqual(second)
    expect(first).toEqual([...first].sort().reverse())
  })

  it('gibt die Liste absteigend nach letzter Änderung zurück', async () => {
    const older = await createDraftRecord(
      { title: 'Älter', targetFormat: 'linkedin-post' },
      emptyDocument,
    )
    const newer = await createDraftRecord(
      { title: 'Neuer', targetFormat: 'linkedin-post' },
      emptyDocument,
    )
    await prisma.draft.update({
      where: { id: older.id },
      data: { updatedAt: new Date('2020-01-01T00:00:00Z') },
    })

    const summaries = await getDraftsByLastChange()

    expect(summaries.map((summary) => summary.title)).toEqual(['Neuer', 'Älter'])
    expect(summaries[0]).toEqual({
      id: newer.id,
      title: 'Neuer',
      targetFormat: 'linkedin-post',
      updatedAt: newer.updatedAt,
    })
  })
})

describe('Draft umbenennen', () => {
  it('setzt den neuen Titel und lässt Zielformat und Dokument stehen', async () => {
    const created = await createDraftRecord(
      { title: 'Baumpflege', targetFormat: 'linkedin-post' },
      emptyDocument,
    )

    await renameDraftRecord({ id: created.id, title: 'Redispatch 2.0' })

    expect(await getDraftById(created.id)).toMatchObject({
      id: created.id,
      title: 'Redispatch 2.0',
      targetFormat: 'linkedin-post',
      doc: emptyDocument,
    })
  })

  /** Dieselbe zweite Verteidigungslinie wie beim Anlegen: die Nutzlast wählt keine Spalte. */
  it('schreibt nur den Titel — nichts sonst', async () => {
    const created = await createDraftRecord(
      { title: 'Baumpflege', targetFormat: 'linkedin-post' },
      emptyDocument,
    )

    await renameDraftRecord({
      id: created.id,
      title: 'Redispatch 2.0',
      targetFormat: 'editorial-paragraph',
      doc: '"kaputt"',
    } as RenameDraft)

    expect(await getDraftById(created.id)).toMatchObject({
      targetFormat: 'linkedin-post',
      doc: emptyDocument,
    })
  })

  it('meldet einen unbekannten Draft laut, statt still nichts zu tun', async () => {
    await expect(renameDraftRecord({ id: 'gibtesnicht', title: 'Redispatch' })).rejects.toThrow()
  })

  /**
   * Umbenennen ist eine Änderung. Die Liste führt „zuletzt geändert zuerst“, also gehört der
   * umbenannte Draft an ihre Spitze — und nur weil das gilt, muss ein Verlassen des Feldes,
   * das nichts geändert hat, den Endpunkt gar nicht erst rufen.
   */
  it('gilt als Änderung und hebt den Draft an die Spitze der Liste', async () => {
    const older = await createDraftRecord(
      { title: 'Älter', targetFormat: 'linkedin-post' },
      emptyDocument,
    )
    const newer = await createDraftRecord(
      { title: 'Neuer', targetFormat: 'linkedin-post' },
      emptyDocument,
    )
    await prisma.draft.update({
      where: { id: older.id },
      data: { updatedAt: new Date('2020-01-01T00:00:00Z') },
    })
    await prisma.draft.update({
      where: { id: newer.id },
      data: { updatedAt: new Date('2020-01-02T00:00:00Z') },
    })
    expect(await getDraftTitles()).toEqual(['Neuer', 'Älter'])

    await renameDraftRecord({ id: older.id, title: 'Älter, umbenannt' })

    expect(await getDraftTitles()).toEqual(['Älter, umbenannt', 'Neuer'])
  })
})

async function getDraftTitles() {
  return (await getDraftsByLastChange()).map((summary) => summary.title)
}

describe('Dokument eines Drafts speichern', () => {
  /**
   * Der Reload wird hier gepinnt und nicht am Ladeweg der Route: schreiben, zurücklesen,
   * vergleichen. Was der Editor an Auszeichnungen mitbringt, muss Zeichen für Zeichen
   * zurückkommen — sie sind die einzige Positionsquelle der offenen Vorschläge.
   */
  it('liest das geschriebene Dokument samt Auszeichnungen unverändert zurück', async () => {
    const created = await createDraftRecord(
      { title: 'Baumpflege', targetFormat: 'linkedin-post' },
      emptyDocument,
    )

    await saveDraftRecord({ id: created.id, doc: markedDocument, threads: [] })

    expect((await getDraftById(created.id))?.doc).toEqual(markedDocument)
  })

  it('schreibt nur den Stand des Drafts — nichts sonst', async () => {
    const created = await createDraftRecord(
      { title: 'Baumpflege', targetFormat: 'linkedin-post' },
      emptyDocument,
    )

    await saveDraftRecord({
      id: created.id,
      doc: markedDocument,
      threads: [],
      title: 'untergeschoben',
    } as SaveDraft)

    expect(await getDraftById(created.id)).toMatchObject({
      title: 'Baumpflege',
      targetFormat: 'linkedin-post',
      doc: markedDocument,
    })
  })

  it('meldet einen unbekannten Draft laut, statt still nichts zu tun', async () => {
    await expect(
      saveDraftRecord({ id: 'gibtesnicht', doc: emptyDocument, threads: [] }),
    ).rejects.toThrow()
  })

  it('schreibt Threads und Nachrichten am Draft', async () => {
    const created = await createDraftRecord(
      { title: 'Baumpflege', targetFormat: 'linkedin-post' },
      emptyDocument,
    )

    await saveDraftRecord({ id: created.id, doc: markedDocument, threads: [thread] })

    expect((await getDraftById(created.id))?.threads).toEqual([thread])
  })

  /** Antworten hängen chronologisch hinten an. */
  it('schreibt die Vorschläge eines Threads mit', async () => {
    const created = await createDraftRecord(
      { title: 'Baumpflege', targetFormat: 'linkedin-post' },
      emptyDocument,
    )
    const withSuggestion = { ...thread, suggestions: [suggestion] }

    await saveDraftRecord({ id: created.id, doc: markedDocument, threads: [withSuggestion] })

    expect((await getDraftById(created.id))?.threads).toEqual([withSuggestion])
  })

  /**
   * Anders als eine Nachricht wird eine Vorschlagszeile **einmal** fortgeschrieben: beim
   * Entscheiden. Ohne diese Fortschreibung überstünde keine Entscheidung einen Reload.
   */
  it('schreibt den Statuswechsel eines entschiedenen Vorschlags fort', async () => {
    const created = await createExistingDraftWith({ ...thread, suggestions: [suggestion] })
    const accepted: Suggestion = {
      ...suggestion,
      status: 'accepted',
      decision: { kind: 'replace', deletedText: 'Baum', insertedText: 'Busch' },
    }

    await saveDraftRecord({
      id: created.id,
      doc: emptyDocument,
      threads: [{ ...thread, suggestions: [accepted] }],
    })

    expect((await getDraftById(created.id))?.threads[0].suggestions).toEqual([accepted])
  })

  it('schreibt bei einem Fehler in einer Vorschlagszeile nichts', async () => {
    const created = await createExistingDraftWith(thread)
    const unwritable = { ...suggestion, id: 's3', createdAt: new Date('kaputt') }

    await expect(
      saveDraftRecord({
        id: created.id,
        doc: emptyDocument,
        threads: [{ ...thread, suggestions: [suggestion, unwritable] }],
      }),
    ).rejects.toThrow()

    const reloaded = await getDraftById(created.id)
    expect(reloaded?.doc).toEqual(markedDocument)
    expect(reloaded?.threads).toEqual([thread])
  })

  /**
   * Die Vorschlagszeile ist die einzige, die fortgeschrieben wird — und damit die einzige, die
   * eine fremde Nutzlast greifen könnte. Die Zugehörigkeit steht deshalb im `where`.
   */
  it('greift keinen Vorschlag, der an einem fremden Thread hängt', async () => {
    const foreign = await createExistingDraftWith({ ...thread, suggestions: [suggestion] })
    const own = await createDraftRecord(
      { title: 'Anderer Draft', targetFormat: 'linkedin-post' },
      emptyDocument,
    )
    const ownThread = { ...thread, id: 't2', messages: [], suggestions: [] }
    await saveDraftRecord({ id: own.id, doc: emptyDocument, threads: [ownThread] })

    await expect(
      saveDraftRecord({
        id: own.id,
        doc: emptyDocument,
        threads: [{ ...ownThread, suggestions: [{ ...suggestion, status: 'accepted' }] }],
      }),
    ).rejects.toThrow()

    expect((await getDraftById(foreign.id))?.threads[0].suggestions).toEqual([suggestion])
  })

  it('löscht eine Vorschlagszeile, die nicht mehr mitkommt', async () => {
    const created = await createExistingDraftWith({ ...thread, suggestions: [suggestion] })

    await saveDraftRecord({ id: created.id, doc: emptyDocument, threads: [thread] })

    expect((await getDraftById(created.id))?.threads[0].suggestions).toEqual([])
  })

  it('hängt eine neue Nachricht an den Verlauf an', async () => {
    const created = await createExistingDraftWith(thread)

    await saveDraftRecord({
      id: created.id,
      doc: markedDocument,
      threads: [{ ...thread, messages: [...thread.messages, reply] }],
    })

    expect((await getDraftById(created.id))?.threads[0].messages).toEqual([
      ...thread.messages,
      reply,
    ])
  })

  /** Eine geschriebene Nachricht ist unveränderlich — auch gegen eine zweite Nutzlast. */
  it('schreibt eine bestehende Nachricht nicht fort', async () => {
    const created = await createExistingDraftWith(thread)

    await saveDraftRecord({
      id: created.id,
      doc: markedDocument,
      threads: [
        { ...thread, messages: [{ ...thread.messages[0], body: 'nachträglich geändert' }] },
      ],
    })

    expect((await getDraftById(created.id))?.threads[0].messages[0].body).toBe(
      'Klingt zu technisch.',
    )
  })

  /** Ein gelöschter Thread kommt nicht mehr mit — samt seinen Nachrichten. */
  it('löscht einen Thread, der nicht mehr mitkommt', async () => {
    const created = await createExistingDraftWith(thread)

    await saveDraftRecord({ id: created.id, doc: markedDocument, threads: [] })

    expect((await getDraftById(created.id))?.threads).toEqual([])
    expect(await prisma.message.count()).toBe(0)
  })

  /**
   * Threads gehören genau einem Draft. Eine Nutzlast, die die Kennung eines fremden Threads
   * trägt, darf ihn nicht greifen — sonst hinge die untergeschobene Nachricht am fremden
   * Gespräch, während der Endpunkt Gelingen meldete.
   */
  it('greift keinen Thread, der an einem anderen Draft hängt', async () => {
    const owner = await createExistingDraftWith(thread)
    const other = await createDraftRecord(
      { title: 'Fremder Entwurf', targetFormat: 'linkedin-post' },
      emptyDocument,
    )

    await expect(
      saveDraftRecord({
        id: other.id,
        doc: markedDocument,
        threads: [
          {
            ...thread,
            messages: [
              ...thread.messages,
              {
                id: 'm-fremd',
                author: 'ki',
                body: 'untergeschoben',
                createdAt: new Date('2026-08-19T12:00:00Z'),
              },
            ],
          },
        ],
      }),
    ).rejects.toThrow()

    expect((await getDraftById(owner.id))?.threads).toEqual([thread])
    expect((await getDraftById(other.id))?.threads).toEqual([])
  })

  /**
   * Ein Speichervorgang schreibt alles oder nichts: bricht er in der Mitte ab, steht weder
   * das Dokument in der Spalte noch ein Thread daneben. Sonst zeigten Anker im Dokument auf
   * Threads, die es nicht gibt.
   */
  it('schreibt bei einem Fehler in der Mitte nichts', async () => {
    const created = await createExistingDraftWith(thread)
    const unwritable = { ...thread, id: 't2', createdAt: new Date('kaputt') }

    await expect(
      saveDraftRecord({
        id: created.id,
        doc: emptyDocument,
        threads: [thread, unwritable],
      }),
    ).rejects.toThrow()

    const reloaded = await getDraftById(created.id)
    expect(reloaded?.doc).toEqual(markedDocument)
    expect(reloaded?.threads).toEqual([thread])
  })

  /**
   * Gezählt wird über die Tabellen und nicht über den zurückgelesenen Draft: eine Zeile, die
   * den Fehlschlag überlebt, hängt an einem Thread, den es nicht mehr gibt, und fiele beim
   * Lesen über den Draft nicht auf.
   */
  it('lässt bei einem Fehler in der Mitte weder Thread-Zeile noch Nachricht stehen', async () => {
    const created = await createExistingDraftWith(thread)
    // Eine **neue** Nachricht und eine **neue** Thread-Zeile: was schon dasteht, würde gar
    // nicht erst angefasst, und der Test wäre so blind wie einer ganz ohne Nutzlast.
    const withReply = { ...thread, messages: [...thread.messages, reply] }
    const secondThread = { ...thread, id: 't2', messages: [] }

    // Der Fehler kommt zuletzt: säße er weiter vorn, bliebe eine Nachrichtenschleife hinter
    // der Transaktion unerreicht — und der Test sähe die verwaisten Zeilen nicht, die sie
    // zurückließe.
    await expect(
      saveDraftRecord({
        id: created.id,
        doc: emptyDocument,
        threads: [withReply, secondThread, withUnwritableMessage],
      }),
    ).rejects.toThrow()

    expect(await prisma.thread.count()).toBe(1)
    expect(await prisma.message.count()).toBe(1)
  })

  /**
   * Auch das Löschen gehört in die Transaktion. Bliebe es nach einem Fehlschlag stehen, wäre
   * ein Thread fort, dessen Anker im Dokument noch steht — und kein zweiter Versuch brächte
   * ihn zurück, denn die Nutzlast, die ihn weggelassen hat, kennt ihn nicht mehr.
   */
  it('löscht bei einem Fehler in der Mitte keine weggelassene Thread-Zeile', async () => {
    const created = await createExistingDraftWith(thread)
    const dropped = { ...thread, id: 't0', messages: [] }
    await saveDraftRecord({ id: created.id, doc: markedDocument, threads: [thread, dropped] })

    // Die Nutzlast lässt `dropped` weg: ohne den Fehler wäre seine Zeile fort.
    await expect(
      saveDraftRecord({
        id: created.id,
        doc: emptyDocument,
        threads: [thread, withUnwritableMessage],
      }),
    ).rejects.toThrow()

    expect(await prisma.thread.count({ where: { id: dropped.id } })).toBe(1)
  })
})

describe('Draft löschen', () => {
  /** Der Draft ist die Aggregatwurzel: was an ihm hängt, fällt mit ihm. */
  it('nimmt beim Löschen alles mit, was am Draft hängt', async () => {
    const created = await createExistingDraftWith(thread)

    await deleteDraftRecord(created.id)

    expect(await getDraftById(created.id)).toBeNull()
    expect(await prisma.thread.count()).toBe(0)
    expect(await prisma.message.count()).toBe(0)
    expect(await prisma.suggestion.count()).toBe(0)
  })

  it('lässt die anderen Drafts stehen', async () => {
    const doomed = await createDraftRecord(
      { title: 'Verworfen', targetFormat: 'linkedin-post' },
      emptyDocument,
    )
    const kept = await createDraftRecord(
      { title: 'Behalten', targetFormat: 'linkedin-post' },
      emptyDocument,
    )

    await deleteDraftRecord(doomed.id)

    expect((await getDraftsByLastChange()).map((summary) => summary.id)).toEqual([kept.id])
  })

  it('meldet einen unbekannten Draft laut, statt still nichts zu tun', async () => {
    await expect(deleteDraftRecord('gibtesnicht')).rejects.toThrow()
  })
})
