/**
 * Die Plugins dieses Moduls an **einer** Stelle: der Editor bekommt sie über die geteilte
 * Extension-Liste, der browserlose Zustand der Mechanik-Prüfungen direkt.
 *
 * Zwei getrennte Listen liefen auseinander, und die Mechanik-Prüfungen liefen dann gegen
 * einen Zustand ohne genau die Invarianten, die sie voraussetzen — sie bestünden falsch.
 */
import { Extension } from '@tiptap/core'
import type { Plugin } from '@tiptap/pm/state'
import { createSuggestionBreakGuard } from './suggestion-break-guard'
import { createSuggestionMarkupGuard } from './suggestion-markup-guard'

export function createSuggestionPlugins(): Plugin[] {
  return [createSuggestionMarkupGuard(), createSuggestionBreakGuard()]
}

/** Die Einbindung in den Editor über die geteilte Extension-Liste. */
export const SuggestionPlugins = Extension.create({
  name: 'suggestionPlugins',

  addProseMirrorPlugins() {
    return createSuggestionPlugins()
  },
})
