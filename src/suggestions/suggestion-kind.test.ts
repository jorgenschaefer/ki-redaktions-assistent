import { describe, expect, it } from 'vitest'
import { findSuggestionKind } from './suggestion-kind'
import { blockTypeChanged, deleted, documentOf, inserted, paragraph, text } from './test-documents'

describe('Vorschlagsart aus den Auszeichnungen', () => {
  it('heißt insert, wenn nur eingefügt wird', () => {
    const doc = documentOf(paragraph(text('Baum'), inserted('pflege', 's1')))

    expect(findSuggestionKind(doc, 's1')).toBe('insert')
  })

  it('heißt delete, wenn nur gelöscht wird', () => {
    const doc = documentOf(paragraph(deleted('Baum', 's1'), text('pflege')))

    expect(findSuggestionKind(doc, 's1')).toBe('delete')
  })

  it('heißt replace, wenn beides ausgezeichnet ist', () => {
    const doc = documentOf(paragraph(deleted('Baum', 's1'), inserted('Busch', 's1')))

    expect(findSuggestionKind(doc, 's1')).toBe('replace')
  })

  it('heißt setBlockType am Blockart-Vorschlag, der keine Marke trägt', () => {
    const doc = documentOf(blockTypeChanged('s1', text('Baum')))

    expect(findSuggestionKind(doc, 's1')).toBe('setBlockType')
  })

  it('rechnet den Blockart-Vorschlag eines anderen Vorschlags nicht mit', () => {
    const doc = documentOf(blockTypeChanged('s1', inserted('Baum', 's2')))

    expect(findSuggestionKind(doc, 's2')).toBe('insert')
    expect(findSuggestionKind(doc, 's1')).toBe('setBlockType')
  })

  it('kennt einen Vorschlag ohne Auszeichnung im Dokument nicht', () => {
    const doc = documentOf(paragraph(inserted('Baum', 's1')))

    expect(findSuggestionKind(doc, 's2')).toBeNull()
  })
})
