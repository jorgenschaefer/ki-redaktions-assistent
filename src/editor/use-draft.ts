'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useEditor, useEditorState } from '@tiptap/react'
import type { Editor, JSONContent } from '@tiptap/react'
import { saveDraftAction } from '@/drafts/draft-actions'
import { suggestionBreakGuardKey } from '@/suggestions/suggestion-break-guard'
import type { Draft, DraftSaveState } from '@/drafts/draft'
import { anchorThread } from '@/threads/anchor-thread'
import { deleteThread as deleteThreadFromDocument } from '@/threads/delete-thread'
import { threadsInDocumentOrder } from '@/threads/marked-place'
import type { Message, Thread } from '@/threads/thread'
import { editorExtensions } from './extensions'

/**
 * Der Stand eines Drafts im Browser: sein Editor, seine Threads und der Weg, beides zu
 * schreiben.
 *
 * Dasselbe Schema und dieselben Plugins wie der browserlose Zustand, gegen den die Mechanik
 * geprüft wird — deshalb die geteilte Extension-Liste und keine zweite daneben.
 *
 * Geschrieben wird an festen Auslösern: beim Verlassen des Textfelds und bevor die Seite aus
 * dem Blick gerät. Entprelltes Schreiben während des Tippens ist ausdrücklich zurückgestellt.
 */
export function useDraft(draft: Draft): {
  editor: Editor | null
  saveState: DraftSaveState
  hint: string | null
  threads: Thread[]
  commentOnSelection: (body: string) => void
  replyToThread: (threadId: string, body: string) => void
  deleteThread: (threadId: string) => void
} {
  const [saveState, setSaveState] = useState<DraftSaveState>('saved')

  /**
   * Die Threads führt der Browser ab hier selbst, wie das Dokument auch: der Anker steht im
   * Text, die Karte daneben, und beides geht in **einem** Speichervorgang zurück.
   */
  const [threads, setThreads] = useState<Thread[]>(draft.threads)

  /**
   * Derselbe Stand für die Auslöser, die aus einem Ereignis heraus und nach einem `await`
   * laufen: sie brauchen die Threads von *dann*, nicht die des Renderns, das ihren Zuhörer
   * angemeldet hat. Geschrieben wird er in `changeThreads` und sonst nirgends.
   */
  const currentThreads = useRef(threads)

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

    onBlur: () => void saveDraft(),
  })

  const saveDraft = useCallback(async () => {
    async function writeDraft() {
      if (!editor || !unsavedChanges.current) return

      const written = editor.getJSON()
      unsavedChanges.current = false

      const result = await saveDraftAction({
        id: draft.id,
        doc: written,
        threads: currentThreads.current,
      }).catch(() => null)

      if (!result?.ok) {
        unsavedChanges.current = true
        setSaveState('failed')

        return
      }

      // Wer während des Schreibens weitergetippt hat, steht schon wieder ungespeichert da.
      if (!unsavedChanges.current) setSaveState('saved')
    }

    lastWrite.current = lastWrite.current.then(writeDraft)

    await lastWrite.current
  }, [draft.id, editor])

  /**
   * Die zweite Hälfte der Auslöser: das Textfeld verliert den Fokus nicht, wenn der Tab
   * wechselt oder das Fenster zugeht.
   */
  useEffect(() => {
    const saveBeforeLeaving = () => void saveDraft()
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') saveBeforeLeaving()
    }

    document.addEventListener('visibilitychange', saveWhenHidden)
    window.addEventListener('beforeunload', saveBeforeLeaving)

    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden)
      window.removeEventListener('beforeunload', saveBeforeLeaving)
    }
  }, [saveDraft])

  /**
   * Der eine Weg, auf dem sich die Threads ändern — und der den neuen Stand gleich schreibt.
   * Antworten und Löschen finden an der Karte statt, und dabei verliert das Textfeld nie den
   * Fokus: ohne diesen Auslöser überstünde keine der beiden Änderungen einen Reload, während
   * der Kopfbereich weiter „Gespeichert“ sagte.
   */
  const changeThreads = useCallback(
    (change: (current: Thread[]) => Thread[]) => {
      currentThreads.current = change(currentThreads.current)
      setThreads(currentThreads.current)
      unsavedChanges.current = true
      setSaveState('unsaved')

      void saveDraft()
    },
    [saveDraft],
  )

  /**
   * Eine Textstelle kommentieren: der Anker geht ins Dokument, die Karte in die Seitenleiste.
   * Beides entsteht zusammen — ein Thread ohne Anker wäre von seinem ersten Augenblick an
   * einer, dessen Stelle es nicht gibt.
   */
  const commentOnSelection = useCallback(
    (body: string) => {
      if (!editor) return

      const { from, to } = editor.state.selection
      const { transaction, thread } = anchorThread(editor.state, { from, to })

      editor.view.dispatch(transaction)
      changeThreads((current) => [
        ...current,
        { ...thread, createdAt: new Date(), messages: [writtenByRedakteur(body)], suggestions: [] },
      ])
    },
    [changeThreads, editor],
  )

  /** Eine Antwort hängt hinten an; was einmal geschrieben ist, wird nie fortgeschrieben. */
  const replyToThread = useCallback(
    (threadId: string, body: string) => {
      changeThreads((current) =>
        current.map((thread) =>
          thread.id === threadId
            ? { ...thread, messages: [...thread.messages, writtenByRedakteur(body)] }
            : thread,
        ),
      )
    },
    [changeThreads],
  )

  /** Löschen fragt nicht nach: es nimmt dem Dokument den Thread und der Seitenleiste die Karte. */
  const deleteThread = useCallback(
    (threadId: string) => {
      const deleted = currentThreads.current.find((thread) => thread.id === threadId)

      if (editor && deleted) {
        for (const transaction of deleteThreadFromDocument(editor.state, deleted)) {
          editor.view.dispatch(transaction)
        }
      }

      changeThreads((current) => current.filter((thread) => thread.id !== threadId))
    },
    [changeThreads, editor],
  )

  /** Was der Umbruchschutz abgelehnt hat, steht am Zustand des Editors und gehört gezeigt. */
  const hint = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      (current && suggestionBreakGuardKey.getState(current.state)) ?? null,
  })

  /**
   * Wo ein Thread steht, entscheidet sein Anker — und der wandert mit jeder Bearbeitung. Das
   * Dokument kommt deshalb aus dem Zustand des Editors und nicht aus dem geladenen Draft.
   */
  const doc = useEditorState({ editor, selector: ({ editor: current }) => current?.state.doc })
  const threadsInOrder = useMemo(
    () => (doc ? threadsInDocumentOrder(threads, doc) : threads),
    [doc, threads],
  )

  return {
    editor,
    saveState,
    hint,
    threads: threadsInOrder,
    commentOnSelection,
    replyToThread,
    deleteThread,
  }
}

/**
 * Eine Nachricht, wie der Redakteur sie schreibt. Die Kennung entsteht im Browser, weil die
 * Nachricht dort schon in der Karte steht, bevor ein Speichervorgang sie kennt.
 */
function writtenByRedakteur(body: string): Message {
  return { id: crypto.randomUUID(), author: 'redakteur', body, createdAt: new Date() }
}
