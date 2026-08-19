import { describe, expect, it } from 'vitest'
import { blockKindOf } from './block-kind'
import { bulletList, heading, paragraph, text } from './test-documents'

describe('Blockart eines Blocks', () => {
  it('liest den Absatz', () => {
    expect(blockKindOf(paragraph(text('Baum')))).toBe('paragraph')
  })

  it('liest die Überschriftsstufe als eigene Blockart', () => {
    expect(blockKindOf(heading(2, text('Baum')))).toBe('heading2')
    expect(blockKindOf(heading(3, text('Baum')))).toBe('heading3')
  })

  it('kennt für alles andere keine Blockart', () => {
    expect(blockKindOf(bulletList(paragraph(text('Baum'))))).toBeNull()
  })
})
