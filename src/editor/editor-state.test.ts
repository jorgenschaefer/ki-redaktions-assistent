import { describe, expect, it } from 'vitest'
import { createSuggestionPlugins } from '@/suggestions/suggestion-plugins'
import { createEditorState } from './editor-state'
import { editorSchema } from './extensions'

describe('Zustand ohne Browser', () => {
  it('baut auf dem geteilten Schema auf', () => {
    expect(createEditorState().schema).toBe(editorSchema)
  })

  it('trägt jedes Plugin des Vorschlags-Moduls', () => {
    const moduleKeys = createSuggestionPlugins().map((plugin) => plugin.spec.key)

    expect(createEditorState().plugins.map((plugin) => plugin.spec.key)).toEqual(
      expect.arrayContaining(moduleKeys),
    )
  })
})
