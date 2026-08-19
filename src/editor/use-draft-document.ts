'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useEditor, useEditorState } from '@tiptap/react'
import type { Editor, JSONContent } from '@tiptap/react'
import { saveDraftDocumentAction } from '@/drafts/draft-actions'
import { suggestionBreakGuardKey } from '@/suggestions/suggestion-break-guard'
import type { Draft, DraftSaveState } from '@/drafts/draft'
import { editorExtensions } from './extensions'

/**
 * Der Editor eines Drafts und der Weg, seinen Stand zu schreiben.
 *
 * Dasselbe Schema und dieselben Plugins wie der browserlose Zustand, gegen den die Mechanik
 * geprüft wird — deshalb die geteilte Extension-Liste und keine zweite daneben.
 *
 * Geschrieben wird an festen Auslösern: beim Verlassen des Textfelds und bevor die Seite aus
 * dem Blick gerät. Entprelltes Schreiben während des Tippens ist ausdrücklich zurückgestellt.
 */
export function useDraftDocument(draft: Draft): {
  editor: Editor | null
  saveState: DraftSaveState
  hint: string | null
} {
  const [saveState, setSaveState] = useState<DraftSaveState>('saved')

  /**
   * Ob etwas aussteht, steht als Verweis und nicht als Zustand da: die Auslöser laufen aus
   * Ereignissen heraus und nach einem `await` — sie müssen den Stand von *dann* sehen, nicht
   * den, der beim Anmelden des Ereignisses eingefroren wurde.
   */
  const unsavedChanges = useRef(false)

  /**
   * Speichervorgänge laufen nacheinander. Gleichzeitig entschieden die Antwortzeiten, welches
   * Dokument zuletzt in der Spalte steht.
   */
  const lastWrite = useRef<Promise<void>>(Promise.resolve())

  const editor = useEditor({
    extensions: editorExtensions,
    // Der Anfangszustand, kein mitgeführter Wert: der Editor führt das Dokument ab hier
    // selbst, und ein späteres Nachschieben aus dem Server überschriebe, was gerade getippt
    // wird. Das lose JSON der Spalte trägt Tiptaps eigene Typgestalt nicht; ob es zum Schema
    // passt, entscheidet ohnehin erst `nodeFromJSON` hier.
    content: draft.doc as JSONContent,

    // Der Editor entsteht erst im Browser: serverseitig gerendert warnte React über einen
    // Baum, den die Hydratation nicht wiedererkennt.
    immediatelyRender: false,

    editorProps: {
      attributes: {
        'aria-label': 'Dokument',
        class: 'text-reading font-serif outline-none',
      },
    },

    onUpdate: () => {
      unsavedChanges.current = true
      setSaveState('unsaved')
    },

    onBlur: () => void saveDocument(),
  })

  const saveDocument = useCallback(async () => {
    async function writeDocument() {
      if (!editor || !unsavedChanges.current) return

      const written = editor.getJSON()
      unsavedChanges.current = false

      const result = await saveDraftDocumentAction({ id: draft.id, doc: written }).catch(() => null)

      if (!result?.ok) {
        unsavedChanges.current = true
        setSaveState('failed')

        return
      }

      // Wer während des Schreibens weitergetippt hat, steht schon wieder ungespeichert da.
      if (!unsavedChanges.current) setSaveState('saved')
    }

    lastWrite.current = lastWrite.current.then(writeDocument)

    await lastWrite.current
  }, [draft.id, editor])

  /**
   * Die zweite Hälfte der Auslöser: das Textfeld verliert den Fokus nicht, wenn der Tab
   * wechselt oder das Fenster zugeht.
   */
  useEffect(() => {
    const saveBeforeLeaving = () => void saveDocument()
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') saveBeforeLeaving()
    }

    document.addEventListener('visibilitychange', saveWhenHidden)
    window.addEventListener('beforeunload', saveBeforeLeaving)

    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden)
      window.removeEventListener('beforeunload', saveBeforeLeaving)
    }
  }, [saveDocument])

  /** Was der Umbruchschutz abgelehnt hat, steht am Zustand des Editors und gehört gezeigt. */
  const hint = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      (current && suggestionBreakGuardKey.getState(current.state)) ?? null,
  })

  return { editor, saveState, hint }
}
