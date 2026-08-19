import { describe, expect, it } from 'vitest'
import '@/db/test-database'
import { deleted, documentOf, paragraph, text } from '@/suggestions/test-documents'
import type { Suggestion } from '@/suggestions/suggestion'
import type { Thread } from '@/threads/thread'
import { createDraftRecord, getDraftById, saveDraftRecord } from './draft-storage'
import { loadDraft } from './load-draft'

const angelegt = new Date('2026-08-19T10:00:00Z')

/** Eine offene Zeile, deren Auszeichnung im Dokument fehlt — der Redakteur hat sie weggetippt. */
const withoutMarkup: Suggestion = {
  id: 's1',
  reason: 'Genauer.',
  status: 'pending',
  createdAt: angelegt,
  decision: null,
}

const thread: Thread = {
  id: 't1',
  quotedText: 'Baumpflege',
  createdAt: angelegt,
  messages: [],
  suggestions: [withoutMarkup],
}

/** Im Dokument steht dagegen die Auszeichnung eines Vorschlags, zu dem es keine Zeile gibt. */
const inconsistentDocument = documentOf(
  paragraph(text('Baum'), deleted('pflege', 's9')),
).toJSON()

const cleanDocument = documentOf(paragraph(text('Baumpflege'))).toJSON()

async function createInconsistentDraft() {
  const draft = await createDraftRecord(
    { title: 'Baumpflege', targetFormat: 'linkedin-post' },
    cleanDocument,
  )
  await saveDraftRecord({ id: draft.id, doc: inconsistentDocument, threads: [thread] })

  return draft
}

describe('einen Draft laden', () => {
  it('gleicht Zeilen und Auszeichnungen ab', async () => {
    const draft = await createInconsistentDraft()

    const loaded = await loadDraft(draft.id)

    expect(loaded?.doc).toEqual(cleanDocument)
    expect(loaded?.threads[0].suggestions).toEqual([])
  })

  it('schreibt zurück, was es bereinigt hat', async () => {
    const draft = await createInconsistentDraft()

    await loadDraft(draft.id)

    const stored = await getDraftById(draft.id)
    expect(stored?.doc).toEqual(cleanDocument)
    expect(stored?.threads[0].suggestions).toEqual([])
  })

  it('lässt einen stimmigen Draft unangetastet', async () => {
    const draft = await createDraftRecord(
      { title: 'Baumpflege', targetFormat: 'linkedin-post' },
      cleanDocument,
    )
    await saveDraftRecord({ id: draft.id, doc: cleanDocument, threads: [] })
    const before = await getDraftById(draft.id)

    expect(await loadDraft(draft.id)).toEqual(before)
  })

  it('meldet einen unbekannten Draft als nicht vorhanden', async () => {
    expect(await loadDraft('gibtesnicht')).toBeNull()
  })
})
