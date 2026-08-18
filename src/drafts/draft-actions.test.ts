import { readFile } from 'node:fs/promises'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import '@/db/test-database'
import { revalidatePath } from 'next/cache'
import { getDraftById } from './draft-storage'
import { createDraftAction } from './draft-actions'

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
    expect((await getDraftById(result.draftId))?.doc).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    })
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

async function getDraftsCount() {
  const { prisma } = await import('@/db/prisma')
  return prisma.draft.count()
}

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
