import { readFile } from 'node:fs/promises'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import '@/db/test-database'
import { revalidatePath } from 'next/cache'
import { createDraftRecord, getDraftById } from './draft-storage'
import { createEmptyDocument } from '@/editor/document'
import { editorSchema } from '@/editor/extensions'
import {
  createDraftAction,
  deleteDraftAction,
  renameDraftAction,
  saveDraftAction,
} from './draft-actions'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

beforeEach(() => vi.clearAllMocks())

describe('Endpunkt „Draft anlegen“', () => {
  it('legt den Draft an und nennt ihn beim Namen', async () => {
    const result = await createDraftAction({
      title: '  Baumpflege  ',
      targetFormat: 'linkedin-post',
    })

    expect(result).toEqual({ ok: true, draftId: expect.any(String) })
    if (!result.ok) throw new Error('unerreichbar')
    expect(await getDraftById(result.draftId)).toMatchObject({ title: 'Baumpflege' })
  })

  /**
   * Der Router des Browsers hält seinen Eintrag für die Startseite fest. Ohne diese
   * Entwertung zeigte der Zurück-Schritt aus dem frischen Editor eine Liste ohne ihn.
   */
  it('entwertet die Startseite, damit der neue Draft dort auftaucht', async () => {
    await createDraftAction({ title: 'Baumpflege', targetFormat: 'linkedin-post' })

    expect(revalidatePath).toHaveBeenCalledWith('/')
  })

  it('entwertet nichts, wenn die Nutzlast abgewiesen wird', async () => {
    await createDraftAction({ title: '', targetFormat: 'linkedin-post' })

    expect(revalidatePath).not.toHaveBeenCalled()
  })

  /**
   * Die Nutzlast kommt aus dem Browser: was das Schema nicht kennt, darf nicht bis in die
   * Zeile durchschlagen — sonst wählte der Aufrufer die Kennung des Drafts selbst.
   */
  it('lässt untergeschobene Felder fallen, statt sie zu speichern', async () => {
    const result = await createDraftAction({
      title: 'Baumpflege',
      targetFormat: 'linkedin-post',
      id: 'untergeschoben',
      doc: '"kaputt"',
    })

    expect(result).toMatchObject({ ok: true })
    if (!result.ok) throw new Error('unerreichbar')
    expect(result.draftId).not.toBe('untergeschoben')
    expect(await getDraftById('untergeschoben')).toBeNull()
    expect((await getDraftById(result.draftId))?.doc).toEqual(createEmptyDocument())
  })

  it('weist einen leeren Titel mit einer Meldung am Feld ab', async () => {
    const result = await createDraftAction({ title: '   ', targetFormat: 'linkedin-post' })

    expect(result).toEqual({
      ok: false,
      fieldErrors: { title: 'Bitte geben Sie einen Titel an.' },
    })
  })

  it('weist ein unbekanntes Zielformat ab', async () => {
    const result = await createDraftAction({ title: 'Baumpflege', targetFormat: 'tweet' })

    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unerreichbar')
    expect(result.fieldErrors.targetFormat).toMatch(/\S/)
  })

  it('weist eine Nutzlast ab, die gar kein Objekt ist, ohne etwas anzulegen', async () => {
    expect(await createDraftAction('Baumpflege')).toMatchObject({ ok: false })
    expect(await createDraftAction(null)).toMatchObject({ ok: false })
    expect(await createDraftAction({ title: 'Baumpflege' })).toMatchObject({ ok: false })

    expect(await getDraftsCount()).toBe(0)
  })
})

async function createExistingDraft() {
  return createDraftRecord({ title: 'Baumpflege', targetFormat: 'linkedin-post' }, createEmptyDocument())
}

async function getDraftsCount() {
  const { prisma } = await import('@/db/prisma')
  return prisma.draft.count()
}

describe('Endpunkt „Draft umbenennen“', () => {
  it('setzt den neuen Titel und schneidet Leerraum ab', async () => {
    const draft = await createExistingDraft()

    const result = await renameDraftAction({ id: draft.id, title: '  Redispatch 2.0  ' })

    expect(result).toEqual({ ok: true })
    expect(await getDraftById(draft.id)).toMatchObject({ title: 'Redispatch 2.0' })
  })

  /**
   * Beides ist nötig und löst Verschiedenes: die Liste zeigt den neuen Titel, und der
   * festgehaltene Router-Eintrag der Editor-Seite zeigt ihn beim Zurückkommen ebenfalls.
   */
  it('entwertet Startseite und Editor-Seite des Drafts', async () => {
    const draft = await createExistingDraft()

    await renameDraftAction({ id: draft.id, title: 'Redispatch 2.0' })

    expect(revalidatePath).toHaveBeenCalledWith('/')
    expect(revalidatePath).toHaveBeenCalledWith(`/drafts/${draft.id}`)
  })

  it('weist einen leeren Titel mit einer Meldung am Feld ab und ändert nichts', async () => {
    const draft = await createExistingDraft()

    const result = await renameDraftAction({ id: draft.id, title: '   ' })

    expect(result).toEqual({ ok: false, fieldErrors: { title: 'Bitte geben Sie einen Titel an.' } })
    expect(await getDraftById(draft.id)).toMatchObject({ title: 'Baumpflege' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('weist einen Titel ab, der keine Überschrift mehr ist', async () => {
    const draft = await createExistingDraft()

    const result = await renameDraftAction({ id: draft.id, title: 'x'.repeat(201) })

    expect(result).toMatchObject({ ok: false })
    expect(await getDraftById(draft.id)).toMatchObject({ title: 'Baumpflege' })
  })

  it('weist eine Nutzlast ohne brauchbare Kennung ab, ohne etwas anzufassen', async () => {
    const draft = await createExistingDraft()

    for (const input of [null, 'Redispatch', { title: 'Redispatch' }, { id: '  ', title: 'X' }]) {
      expect(await renameDraftAction(input)).toMatchObject({ ok: false })
    }

    expect(await getDraftById(draft.id)).toMatchObject({ title: 'Baumpflege' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  /** Was das Schema nicht kennt, darf nicht bis in die Zeile durchschlagen. */
  it('lässt untergeschobene Felder fallen, statt sie zu speichern', async () => {
    const draft = await createExistingDraft()

    await renameDraftAction({
      id: draft.id,
      title: 'Redispatch 2.0',
      targetFormat: 'editorial-paragraph',
      doc: '"kaputt"',
    })

    expect(await getDraftById(draft.id)).toMatchObject({
      title: 'Redispatch 2.0',
      targetFormat: 'linkedin-post',
      doc: { type: 'doc', content: [{ type: 'paragraph' }] },
    })
  })
})

describe('Endpunkt „Draft löschen“', () => {
  it('entfernt den Draft', async () => {
    const draft = await createExistingDraft()

    const result = await deleteDraftAction({ id: draft.id })

    expect(result).toEqual({ ok: true })
    expect(await getDraftById(draft.id)).toBeNull()
  })

  it('entwertet Startseite und Editor-Seite des Drafts', async () => {
    const draft = await createExistingDraft()

    await deleteDraftAction({ id: draft.id })

    expect(revalidatePath).toHaveBeenCalledWith('/')
    expect(revalidatePath).toHaveBeenCalledWith(`/drafts/${draft.id}`)
  })

  it('weist eine Nutzlast ohne brauchbare Kennung ab, ohne etwas zu löschen', async () => {
    const draft = await createExistingDraft()

    for (const input of [null, 'draft-1', {}, { id: '  ' }, { id: 42 }]) {
      expect(await deleteDraftAction(input)).toEqual({ ok: false })
    }

    expect(await getDraftById(draft.id)).not.toBeNull()
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

describe('Endpunkt „Draft speichern“', () => {
  const writtenDocument = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            marks: [{ type: 'deletion', attrs: { suggestionId: 's1', quotedText: 'Baum' } }],
            text: 'Baum',
          },
        ],
      },
    ],
  }

  /** Geschrieben wird, was das Schema aus der Nutzlast macht — nicht die Nutzlast selbst. */
  const storedDocument = editorSchema.nodeFromJSON(writtenDocument).toJSON()

  it('schreibt das Dokument samt Auszeichnungen', async () => {
    const draft = await createExistingDraft()

    const result = await saveDraftAction({ id: draft.id, doc: writtenDocument, threads: [] })

    expect(result).toEqual({ ok: true })
    expect((await getDraftById(draft.id))?.doc).toEqual(storedDocument)
  })

  it('schreibt Threads, Nachrichten und Vorschläge mit dem Dokument', async () => {
    const draft = await createExistingDraft()
    const thread = {
      id: 't1',
      quotedText: 'Baum',
      createdAt: new Date('2026-08-19T10:00:00Z'),
      messages: [
        {
          id: 'm1',
          author: 'redakteur',
          body: 'Klingt zu technisch.',
          createdAt: new Date('2026-08-19T10:00:00Z'),
        },
      ],
      suggestions: [
        {
          id: 's1',
          reason: '„Busch“ ist geläufiger.',
          status: 'pending',
          createdAt: new Date('2026-08-19T10:05:00Z'),
          decision: null,
        },
      ],
    }

    const result = await saveDraftAction({ id: draft.id, doc: writtenDocument, threads: [thread] })

    expect(result).toEqual({ ok: true })
    expect((await getDraftById(draft.id))?.threads).toEqual([thread])
  })

  it('entwertet Startseite und Editor-Seite des Drafts', async () => {
    const draft = await createExistingDraft()

    await saveDraftAction({ id: draft.id, doc: writtenDocument, threads: [] })

    expect(revalidatePath).toHaveBeenCalledWith('/')
    expect(revalidatePath).toHaveBeenCalledWith(`/drafts/${draft.id}`)
  })

  /**
   * Die Nutzlast kommt aus dem Browser, und die Spalte ist die einzige Positionsquelle der
   * offenen Vorschläge: was nicht zum Schema des Editors passt, darf gar nicht erst hinein.
   */
  /**
   * Der Redakteur bekommt „fehlgeschlagen", und mehr wäre ihm nicht geholfen. Wer den Dienst
   * betreibt, stünde ohne diese Zeile vor nichts: eine Server Action antwortet auch im
   * Fehlschlag mit Status 200. Das Dokument selbst gehört dabei nicht ins Protokoll.
   */
  it('schreibt den Grund einer abgewiesenen Nutzlast ins Protokoll, ohne das Dokument', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const draft = await createExistingDraft()
    const geheim = 'Vertraulicher Absatz des Redakteurs'

    await saveDraftAction({
      id: draft.id,
      doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: geheim }] }] },
      threads: [{ id: '', quotedText: 'Baum', createdAt: new Date(), messages: [], suggestions: [] }],
    })

    const written = logged.mock.calls.flat().map(String).join(' ')
    expect(written).toContain('Speichern hat die Nutzlast abgewiesen')
    expect(written).not.toContain(geheim)
  })

  it('weist ein Dokument ab, das nicht zum Editor-Schema passt', async () => {
    const draft = await createExistingDraft()

    const result = await saveDraftAction({
      id: draft.id,
      doc: { type: 'doc', content: [{ type: 'blockquote' }] },
      threads: [],
    })

    expect(result).toEqual({ ok: false })
    expect((await getDraftById(draft.id))?.doc).toEqual(createEmptyDocument())
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  /** Jede für sich unbrauchbar: ohne Kennung, ohne Begründung, mit fremdem Status, mit halbem Schnappschuss. */
  const unusableSuggestions = [
    { reason: 'Genauer.', status: 'pending', createdAt: new Date(), decision: null },
    { id: '  ', reason: 'Genauer.', status: 'pending', createdAt: new Date(), decision: null },
    { id: 's1', reason: '  ', status: 'pending', createdAt: new Date(), decision: null },
    { id: 's1', reason: 'Genauer.', status: 'entschieden', createdAt: new Date(), decision: null },
    {
      id: 's1',
      reason: 'Genauer.',
      status: 'accepted',
      createdAt: new Date(),
      decision: { kind: 'replace', deletedText: 'Baum' },
    },
    {
      id: 's1',
      reason: 'Genauer.',
      status: 'accepted',
      createdAt: new Date(),
      decision: { kind: 'setBlockType', from: 'paragraph', to: 'überschrift' },
    },
  ]

  it('weist eine Nutzlast ohne brauchbares Dokument ab, ohne etwas zu schreiben', async () => {
    const draft = await createExistingDraft()

    for (const input of [
      null,
      'Baumpflege',
      { id: draft.id },
      { id: draft.id, doc: 'kein Dokument' },
      { id: '  ', doc: writtenDocument, threads: [] },
      { doc: writtenDocument, threads: [] },
      { id: draft.id, doc: writtenDocument },
      { id: draft.id, doc: writtenDocument, threads: [{ id: 't1', quotedText: 'Baum' }] },
      // Ein Wortlaut aus Leerraum ist keiner: `canAnchorThread` lässt so einen Thread gar
      // nicht erst entstehen, und die Karte stünde ohne Kopf da.
      {
        id: draft.id,
        doc: writtenDocument,
        threads: [
          {
            id: 't1',
            quotedText: '   ',
            createdAt: new Date('2026-08-19T10:00:00Z'),
            messages: [],
            suggestions: [],
          },
        ],
      },
      {
        id: draft.id,
        doc: writtenDocument,
        threads: [
          {
            id: 't1',
            quotedText: 'Baum',
            createdAt: new Date('2026-08-19T10:00:00Z'),
            messages: [{ id: 'm1', author: 'niemand', body: 'Hm.', createdAt: new Date() }],
            suggestions: [],
          },
        ],
      },
      ...unusableSuggestions.map((unusable) => ({
        id: draft.id,
        doc: writtenDocument,
        threads: [
          {
            id: 't1',
            quotedText: 'Baum',
            createdAt: new Date('2026-08-19T10:00:00Z'),
            messages: [],
            suggestions: [unusable],
          },
        ],
      })),
    ]) {
      expect(await saveDraftAction(input)).toEqual({ ok: false })
    }

    expect((await getDraftById(draft.id))?.doc).toEqual(createEmptyDocument())
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('lässt untergeschobene Felder fallen, statt sie zu speichern', async () => {
    const draft = await createExistingDraft()

    await saveDraftAction({
      id: draft.id,
      doc: writtenDocument,
      threads: [],
      title: 'untergeschoben',
      targetFormat: 'editorial-paragraph',
    })

    expect(await getDraftById(draft.id)).toMatchObject({
      title: 'Baumpflege',
      targetFormat: 'linkedin-post',
      doc: storedDocument,
    })
  })
})

describe('Form der Endpunkte', () => {
  /**
   * `'use server'` ist eine Zeichenkette, die kein Typ prüft. Fällt sie weg, wird aus dem
   * Endpunkt eine gewöhnliche Funktion, die im Browser-Bündel landet — gemeldet erst von
   * `next build`, der nicht in `npm run check` läuft.
   */
  it('macht die Endpunkte der Draft-Verwaltung zu Server Actions', async () => {
    const source = await readFile(new URL('./draft-actions.ts', import.meta.url), 'utf8')

    expect(source.trimStart()).toMatch(/^['"]use server['"]/)
  })
})
