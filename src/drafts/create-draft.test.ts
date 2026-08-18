import { beforeEach, describe, expect, it, vi } from 'vitest'
import '@/db/test-database'
import { createEmptyDocument } from '@/editor/document'
import { createDraft } from './create-draft'
import { getDraftById } from './draft-storage'

/**
 * Ausgespäht statt ersetzt: ein geschriebenes Literal im Aufrufer sähe heute genauso aus wie
 * das erzeugte Dokument und fiele erst auf, wenn sich das geteilte Schema ändert.
 */
vi.mock('@/editor/document', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/editor/document')>()
  return { ...actual, createEmptyDocument: vi.fn(actual.createEmptyDocument) }
})

beforeEach(() => vi.clearAllMocks())

describe('Draft anlegen', () => {
  it('legt ihn mit dem leeren Dokument aus dem geteilten Schema an', async () => {
    const draft = await createDraft({ title: 'Baumpflege', targetFormat: 'linkedin-post' })

    expect(createEmptyDocument).toHaveBeenCalled()
    expect(draft.doc).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] })
  })

  it('macht ihn sofort wieder auffindbar', async () => {
    const draft = await createDraft({ title: 'Redispatch', targetFormat: 'editorial-paragraph' })

    expect(await getDraftById(draft.id)).toMatchObject({
      title: 'Redispatch',
      targetFormat: 'editorial-paragraph',
    })
  })
})
