/**
 * Ein vollständig bestückter `EditorState` ohne Browser: dasselbe Schema und dieselben
 * Plugins des Vorschlags-Moduls wie im Editor, aber ohne Tiptaps `Editor`, der ein DOM
 * verlangt.
 *
 * Die Undo-Historie kommt hier unmittelbar aus ProseMirror statt über Tiptaps Extension —
 * dieselbe Umsetzung, und die Vorschlagsmechanik entscheidet sich an ihr: eine Transaktion
 * der Historie darf Auszeichnungen wiederherstellen, jede andere nicht.
 */
import { history } from '@tiptap/pm/history'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { EditorState } from '@tiptap/pm/state'
import { createSuggestionPlugins } from '@/suggestions/suggestion-plugins'
import { editorSchema } from './extensions'

export function createEditorState(doc?: ProseMirrorNode): EditorState {
  return EditorState.create({
    schema: editorSchema,
    doc,
    plugins: [history(), ...createSuggestionPlugins()],
  })
}
