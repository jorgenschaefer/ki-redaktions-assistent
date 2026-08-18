import { describe, expect, it } from 'vitest'
import '@/db/test-database'
import { prisma } from '@/db/prisma'
import type { NewDraft } from './draft'
import { createEmptyDocument } from '@/editor/document'
import { createDraftRecord, getDraftById, getDraftsByLastChange } from './draft-storage'

const emptyDocument = createEmptyDocument()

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
