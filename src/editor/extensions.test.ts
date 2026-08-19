import { readFile } from 'node:fs/promises'
import { getSchema } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import { editorExtensions } from './extensions'

describe('geteilte Extension-Liste', () => {
  it('leitet ein Schema mit Absatz als Textblock ab', () => {
    const schema = getSchema(editorExtensions)

    expect(schema.topNodeType.name).toBe('doc')
    expect(Object.keys(schema.nodes)).toContain('paragraph')
  })

  it('enthält genau die vorgesehenen Knoten und Marken', () => {
    const schema = getSchema(editorExtensions)

    expect(Object.keys(schema.nodes).sort()).toEqual([
      'bulletList',
      'doc',
      'heading',
      'listItem',
      'paragraph',
      'text',
    ])
    expect(Object.keys(schema.marks).sort()).toEqual([
      'bold',
      'deletion',
      'insertion',
      'italic',
      'threadAnchor',
    ])
  })

  it('kennt als Überschrift nur die Stufen 2 und 3', () => {
    const schema = getSchema(editorExtensions)

    const parsedTags = schema.nodes.heading.spec.parseDOM?.map((rule) => rule.tag)
    expect(parsedTags).toEqual(['h2', 'h3'])
    expect(schema.nodes.heading.create().attrs.level).toBe(2)
  })

  it('führt Undo-Historie und Platzhalter mit', () => {
    const names = editorExtensions.map((extension) => extension.name)

    expect(names).toContain('undoRedo')
    expect(names).toContain('placeholder')
  })

  it('trägt keine Client-Direktive, damit der Server dieselbe Liste importieren kann', async () => {
    const source = await readFile(new URL('./extensions.ts', import.meta.url), 'utf8')

    expect(source).not.toMatch(/^\s*['"]use client['"]/m)
    expect(source).not.toMatch(/@tiptap\/react/)
  })

  it('stellt eine Überschrift ohne Stufen-Attribut im Markup dar', () => {
    const schema = getSchema(editorExtensions)
    const heading = schema.nodes.heading.create({ level: 3 })

    expect(schema.nodes.heading.spec.toDOM?.(heading)).toEqual(['h3', {}, 0])
  })

  it('hält den deutschen Platzhaltertext fest', () => {
    const placeholder = editorExtensions.find((extension) => extension.name === 'placeholder')

    expect(placeholder?.options.placeholder).toBe('Schreiben Sie hier Ihren Draft …')
  })
})
