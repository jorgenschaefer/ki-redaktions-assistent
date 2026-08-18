import { readFile } from 'node:fs/promises'
import { getSchema } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import { createEmptyDocument } from './document'
import { editorExtensions } from './extensions'

describe('leeres Dokument', () => {
  it('ist unter dem geteilten Schema gültig und enthält keinen Text', () => {
    const document = getSchema(editorExtensions).nodeFromJSON(createEmptyDocument())

    expect(document.type.name).toBe('doc')
    expect(document.textContent).toBe('')
    expect(document.check()).toBeUndefined()
  })

  it('entsteht aus dem Schema, nicht aus geschriebenem JSON', async () => {
    const source = await readFile(new URL('./document.ts', import.meta.url), 'utf8')

    expect(source).toMatch(/getSchema/)
    expect(source).not.toMatch(/'doc'|"doc"/)
  })
})
