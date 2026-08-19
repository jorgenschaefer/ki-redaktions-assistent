import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { describe, expect, it } from 'vitest'
import { editorSchema as schema } from '@/editor/extensions'
import { findSuggestionInvariantViolations } from './suggestion-invariants'

function inserted(text: string, suggestionId: string): ProseMirrorNode {
  return schema.text(text, [schema.marks.insertion.create({ suggestionId })])
}

function deleted(text: string, suggestionId: string): ProseMirrorNode {
  return schema.text(text, [schema.marks.deletion.create({ suggestionId, quotedText: text })])
}

function paragraph(...content: ProseMirrorNode[]): ProseMirrorNode {
  return schema.nodes.paragraph.create(null, content)
}

function blockTypeChanged(suggestionId: string, text: string): ProseMirrorNode {
  const blockTypeChange = { suggestionId, from: 'paragraph', to: 'heading2' }

  return schema.nodes.paragraph.create({ blockTypeChange }, schema.text(text))
}

function documentOf(...blocks: ProseMirrorNode[]): ProseMirrorNode {
  return schema.topNodeType.create(null, blocks)
}

describe('Invariante eines offenen Vorschlags', () => {
  it('meldet einen Vorschlag, dessen Marken in zwei Blöcken liegen', () => {
    const doc = documentOf(paragraph(deleted('Baum', 's1')), paragraph(inserted('pflege', 's1')))

    const violations = findSuggestionInvariantViolations(doc)

    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('s1')
  })

  it('meldet einen Vorschlag, in dessen Bereich ein anderer liegt', () => {
    const doc = documentOf(
      paragraph(deleted('Baum', 's1'), inserted('neu', 's2'), inserted('pflege', 's1')),
    )

    const violations = findSuggestionInvariantViolations(doc)

    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('s1')
    expect(violations[0]).toContain('s2')
  })

  it('lässt unmarkierten Nutzertext im Inneren und zwei getrennte Vorschläge im Block zu', () => {
    const doc = documentOf(
      paragraph(
        deleted('Baum', 's1'),
        schema.text('eigener Text'),
        inserted('pflege', 's1'),
        schema.text(' und '),
        inserted('mehr', 's2'),
      ),
    )

    expect(findSuggestionInvariantViolations(doc)).toEqual([])
  })

  it('meldet ein Zeichen, das zugleich eingefügt und gelöscht werden soll', () => {
    const both = schema.text('Baum', [
      schema.marks.insertion.create({ suggestionId: 's1' }),
      schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'Baum' }),
    ])

    const violations = findSuggestionInvariantViolations(documentOf(paragraph(both)))

    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('Baum')
  })

  it('meldet einen Blockart-Vorschlag, der an zwei Blöcken hängt', () => {
    const doc = documentOf(blockTypeChanged('s1', 'Baum'), blockTypeChanged('s1', 'Pflege'))

    const violations = findSuggestionInvariantViolations(doc)

    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('s1')
  })

  it('lässt je einen Blockart-Vorschlag an je einem Block zu', () => {
    const doc = documentOf(blockTypeChanged('s1', 'Baum'), blockTypeChanged('s2', 'Pflege'))

    expect(findSuggestionInvariantViolations(doc)).toEqual([])
  })

  it('meldet eine Auszeichnung, die zu keinem Vorschlag gehört', () => {
    const orphanMark = paragraph(schema.text('Baum', [schema.marks.deletion.create()]))
    const orphanAttribute = schema.nodes.paragraph.create(
      { blockTypeChange: { from: 'paragraph', to: 'heading2' } },
      schema.text('Pflege'),
    )

    const violations = findSuggestionInvariantViolations(documentOf(orphanMark, orphanAttribute))

    expect(violations).toHaveLength(2)
    expect(violations.join(' ')).toContain('deletion')
    expect(violations.join(' ')).toContain('blockTypeChange')
  })

  it('meldet einen Vorschlag, der als Marke und als Blockart-Vorschlag in zwei Blöcken steht', () => {
    const doc = documentOf(paragraph(deleted('Baum', 's1')), blockTypeChanged('s1', 'Pflege'))

    const violations = findSuggestionInvariantViolations(doc)

    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('s1')
  })

  it('meldet einen Anker ohne Thread-Kennung', () => {
    const orphan = paragraph(schema.text('Baum', [schema.marks.threadAnchor.create()]))

    const violations = findSuggestionInvariantViolations(documentOf(orphan))

    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('threadAnchor')
  })

  it('meldet zwei einander überlappende Vorschläge ein einziges Mal', () => {
    const overlapping = schema.text('bau', [
      schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'bau' }),
      schema.marks.insertion.create({ suggestionId: 's2' }),
    ])
    const doc = documentOf(paragraph(deleted('Baum', 's1'), overlapping, inserted('neu', 's2')))

    const violations = findSuggestionInvariantViolations(doc)

    expect(violations.filter((violation) => violation.includes('überschneiden'))).toHaveLength(1)
  })

  it('lässt zwei unmittelbar aneinandergrenzende Vorschläge zu', () => {
    const doc = documentOf(paragraph(deleted('Baum', 's1'), inserted('pflege', 's2')))

    expect(findSuggestionInvariantViolations(doc)).toEqual([])
  })

  it('meldet einen über zwei Blöcke verteilten Vorschlag nur einmal', () => {
    const doc = documentOf(
      paragraph(deleted('Baum', 's1')),
      paragraph(inserted('pflege', 's1'), inserted('X', 's2')),
    )

    const violations = findSuggestionInvariantViolations(doc)

    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('Blöcken')
  })

  it('meldet einen Blockart-Vorschlag ohne Ausgangs- oder Zielart', () => {
    const halfSet = schema.nodes.paragraph.create(
      { blockTypeChange: { suggestionId: 's1', to: 'heading2' } },
      schema.text('Baum'),
    )

    const violations = findSuggestionInvariantViolations(documentOf(halfSet))

    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('blockTypeChange')
  })
})
