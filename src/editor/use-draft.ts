'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useEditor, useEditorState } from '@tiptap/react'
import type { Editor, JSONContent } from '@tiptap/react'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { askAiInThreadAction } from '@/ai/ai-actions'
import { applyAiAnswer } from '@/ai/apply-ai-answer'
import { canAskAi, type AskAiState } from '@/ai/ask-ai-state'
import { saveDraftAction } from '@/drafts/draft-actions'
import {
  acceptSuggestion,
  rejectSuggestion,
  type SuggestionDecision,
} from '@/suggestions/decide-suggestion'
import { suggestionBreakGuardKey } from '@/suggestions/suggestion-break-guard'
import { suggestionsOnCard } from '@/suggestions/suggestion-on-card'
import type { Draft, DraftSaveState } from '@/drafts/draft'
import { createSaveDraftSchedule, type SaveDraftSchedule } from '@/drafts/save-draft-schedule'
import { anchorThread } from '@/threads/anchor-thread'
import { deleteThread as deleteThreadFromDocument } from '@/threads/delete-thread'
import { findMarkedPlaces, threadsInDocumentOrder } from '@/threads/marked-place'
import { writtenByRedakteur, type Thread, type ThreadOnCard } from '@/threads/thread'
import { transferableDocument } from './document'
import { editorExtensions } from './extensions'

/**
 * Der Stand eines Drafts im Browser: sein Editor, seine Threads und der Weg, beides zu
 * schreiben.
 *
 * Dasselbe Schema und dieselben Plugins wie der browserlose Zustand, gegen den die Mechanik
 * geprüft wird — deshalb die geteilte Extension-Liste und keine zweite daneben.
 *
 * Geschrieben wird entprellt, während getippt wird, und sofort bei jedem einzelnen Akt: beim
 * Verlassen des Textfelds, bei jeder Änderung an den Threads, vor einem KI-Aufruf und auf
 * jedem Weg aus der Seite. Wann genau, entscheidet `save-draft-schedule`; hier steht nur, was
 * als Anlass zählt.
 */
export function useDraft(
  draft: Draft,
  aiConfigured: boolean,
): {
  editor: Editor | null
  saveState: DraftSaveState
  hint: string | null
  threads: ThreadOnCard[]
  commentOnSelection: (body: string) => void
  replyToThread: (threadId: string, body: string) => void
  deleteThread: (threadId: string) => void
  /** Gibt zurück, ob wirklich entschieden wurde: ein Kommando kann ablehnen. */
  decideSuggestion: (
    threadId: string,
    suggestionId: string,
    decision: SuggestionDecision,
  ) => boolean
  askAi: (threadId: string) => Promise<void>
  askAiState: (threadId: string) => AskAiState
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

    // Tippen ist ein Strom und wird entprellt; den Zeitpunkt kennt allein der Zeitplan.
    onUpdate: () => schedule.noteChange(),

    onBlur: () => void saveDraft(),

    // Das Dokument wandert mit jeder Transaktion, und die Seitenleiste hängt daran. Bleibt der
    // Inhalt gleich, ist es derselbe Knoten und React rendert nicht neu.
    onTransaction: ({ editor: current }) => setChangedDoc(current.state.doc),
  })

  /**
   * Wo ein Thread steht und ob er noch einen Anker hat, entscheidet das Dokument — und das
   * wandert mit jeder Bearbeitung. Es kommt deshalb aus dem Zustand des Editors und nicht aus
   * dem geladenen Draft.
   */
  const [changedDoc, setChangedDoc] = useState<ProseMirrorNode | null>(null)

  // Vor der ersten Transaktion gibt es keinen gemerkten Stand; dann gilt der des Editors. Ein
  // Nachziehen im Effekt käme zu spät — es läuft erst nach dem Zeichnen, und bis dahin sähe
  // jede Karte einen verlorenen Anker.
  const doc = changedDoc ?? editor?.state.doc ?? null

  /**
   * Der Schreibweg von *jetzt*. Der Zeitplan entsteht einmal und lebt länger als jedes
   * einzelne Rendern; ohne diesen Verweis schriebe sein Zeitgeber den Editor von damals.
   */
  const writeDraft = useRef(async (): Promise<boolean> => true)

  writeDraft.current = async () => {
    if (!editor) return true

    const result = await saveDraftAction({
      id: draft.id,
      doc: transferableDocument(editor.getJSON()),
      threads: currentThreads.current,
    }).catch(() => null)

    return Boolean(result?.ok)
  }

  const scheduled = useRef<SaveDraftSchedule | null>(null)
  const schedule = (scheduled.current ??= createSaveDraftSchedule({
    write: () => writeDraft.current(),
    report: setSaveState,
  }))

  /**
   * Ob geschrieben wurde, kommt zurück: der KI-Aufruf hängt daran. Er darf nicht losgehen,
   * solange der Server einen anderen Stand vor sich hat als der Redakteur — er baute seinen
   * Kontext sonst aus einem Dokument, das es so nicht mehr gibt.
   */
  const saveDraft = useCallback(() => schedule.flush(), [schedule])

  /**
   * Die Wege aus der Seite, auf denen das Textfeld den Fokus nicht verliert — und der Weg
   * zurück ins Netz, auf dem ein liegengebliebener Stand sofort hinausgehört.
   */
  useEffect(() => {
    const saveNow = () => void schedule.flush()
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') saveNow()
    }

    document.addEventListener('visibilitychange', saveWhenHidden)
    window.addEventListener('beforeunload', saveNow)
    window.addEventListener('online', saveNow)

    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden)
      window.removeEventListener('beforeunload', saveNow)
      window.removeEventListener('online', saveNow)

      // Der eine Weg, den kein Ereignis meldet: eine Navigation im Router nimmt den
      // Arbeitsbereich aus dem Baum, ohne dass die Seite entladen wird und ohne dass das
      // Textfeld den Fokus verliert. Ohne diesen Abruf wäre der letzte Satz fort.
      void schedule.flush()
      schedule.stop()
    }
  }, [schedule])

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

      // Eine Karte ist ein einzelner Akt und kein Strom: sie wird nicht entprellt.
      schedule.noteChange()
      void saveDraft()
    },
    [saveDraft, schedule],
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

  /**
   * Einen Vorschlag entscheiden: das Dokument verliert seine Auszeichnungen, die Zeile behält
   * als Protokoll, was er war. Beides geht in einem Speichervorgang zurück — der Fokus bleibt
   * dabei in der Seitenleiste, das Textfeld verliert ihn nie, und ohne diesen Auslöser
   * überstünde von mehreren Entscheidungen hintereinander keine einzige einen Reload.
   */
  const decideSuggestion = useCallback(
    (threadId: string, suggestionId: string, decision: SuggestionDecision): boolean => {
      const decided = currentThreads.current
        .find((thread) => thread.id === threadId)
        ?.suggestions.find((suggestion) => suggestion.id === suggestionId)

      if (!editor || decided?.status !== 'pending') return false

      const outcome =
        decision === 'accept'
          ? acceptSuggestion(editor.state, suggestionId)
          : rejectSuggestion(editor.state, suggestionId)

      // Eine Zeile, von der im Dokument nichts mehr steht, bleibt zu verwerfen — dort ist nur
      // nichts mehr zu tun, und ohne Auszeichnung gibt es auch nichts zu protokollieren.
      // Jede andere Ablehnung ist eine Sperre und lässt Dokument wie Zeile, wie sie waren.
      if (!outcome.ok && !(decision === 'reject' && outcome.rejection === 'not-pending')) {
        return false
      }

      if (outcome.ok) editor.view.dispatch(outcome.transaction)

      changeThreads((current) =>
        current.map((thread) =>
          thread.id === threadId
            ? {
                ...thread,
                suggestions: thread.suggestions.map((suggestion) =>
                  suggestion.id === suggestionId
                    ? {
                        ...suggestion,
                        status: decidedStatuses[decision],
                        decision: outcome.ok ? outcome.decision : null,
                      }
                    : suggestion,
                ),
              }
            : thread,
        ),
      )

      return true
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
   * Was gerade läuft und was zuletzt scheiterte, je Thread. Ein Fehlschlag bleibt stehen, bis
   * dieselbe Karte es erneut versucht — er ist das, was sie an der Stelle der Schaltfläche
   * zeigt, und er sperrt nichts.
   */
  const [askPhases, setAskPhases] = useState<ReadonlyMap<string, 'asking' | 'failed'>>(new Map())

  const setAskPhase = useCallback((threadId: string, phase: 'asking' | 'failed' | null) => {
    setAskPhases((current) => {
      const next = new Map(current)
      if (phase) next.set(threadId, phase)
      else next.delete(threadId)

      return next
    })
  }, [])

  /** Ein Thread ohne Ankermarke hat keine markierte Stelle mehr — und damit kein Ziel. */
  const anchoredThreadIds = useMemo(() => new Set(doc ? findMarkedPlaces(doc).keys() : []), [doc])

  /**
   * Was die Seitenleiste zeigt: die Threads in der Reihenfolge ihrer Stelle im Text, jeder um
   * das ergänzt, was allein das Dokument weiß.
   *
   * Solange der Editor nicht steht, gilt jeder Thread als verankert. „Anker verloren“ wäre
   * hier eine Behauptung über den Text des Redakteurs, und eine falsche.
   */
  const threadsOnCard = useMemo(
    (): ThreadOnCard[] =>
      (doc ? threadsInDocumentOrder(threads, doc) : threads).map((thread) => ({
        ...thread,
        anchored: doc ? anchoredThreadIds.has(thread.id) : true,
        suggestions: suggestionsOnCard(doc, thread.suggestions),
      })),
    [anchoredThreadIds, doc, threads],
  )

  const askAiStateOf = useCallback(
    (threadId: string): AskAiState => {
      if (!aiConfigured) return 'not-configured'
      // Solange der Editor nicht steht, ist über den Anker nichts bekannt. „Verloren“ wäre
      // hier eine Behauptung über den Text des Redakteurs, und eine falsche.
      if (!doc) return 'not-ready'
      if (!anchoredThreadIds.has(threadId)) return 'without-anchor'

      return askPhases.get(threadId) ?? 'ready'
    },
    [aiConfigured, anchoredThreadIds, askPhases, doc],
  )

  /**
   * Die KI in einem Thread fragen. Der Server ruft allein das Modell; angewandt wird hier,
   * gegen den **lebenden** Zustand des Editors — deshalb bleibt das Textfeld während des
   * Aufrufs bedienbar, und ein Fehlschlag lässt schlicht alles, wie es war.
   */
  const askAi = useCallback(
    async (threadId: string) => {
      if (!editor || !canAskAi(askAiStateOf(threadId))) return

      setAskPhase(threadId, 'asking')

      // Erst schreiben, dann fragen. Der Server baut seinen Kontext aus dem
      // gespeicherten Stand, und der soll derselbe sein, den der Redakteur vor sich hat.
      if (!(await saveDraft())) return void setAskPhase(threadId, 'failed')

      const result = await askAiInThreadAction({ draftId: draft.id, threadId }).catch(() => null)
      if (!result?.ok) return void setAskPhase(threadId, 'failed')

      // Die markierte Stelle wird **nach** dem Aufruf frisch gelesen: der Redakteur hat
      // währenddessen weitergeschrieben, und die Spanne von vorher deckte fremden Text.
      const markedPlace = findMarkedPlaces(editor.state.doc).get(threadId)
      if (!markedPlace) return void setAskPhase(threadId, 'failed')

      try {
        const applied = applyAiAnswer(editor.state, { id: threadId, markedPlace }, result.answer)
        for (const transaction of applied.transactions) editor.view.dispatch(transaction)

        changeThreads((current) =>
          current.map((thread) =>
            thread.id === applied.threadId
              ? {
                  ...thread,
                  messages: [...thread.messages, applied.message],
                  suggestions: [...thread.suggestions, ...applied.suggestions],
                }
              : thread,
          ),
        )

        setAskPhase(threadId, null)
      } catch {
        // Auch das Anwenden kann scheitern — ein Kommando, dessen Auszeichnung ein Plugin
        // wegfiltert, wirft. Ohne diesen Fang bliebe die Karte für immer im Wartezustand.
        setAskPhase(threadId, 'failed')
      }
    },
    [askAiStateOf, changeThreads, draft.id, editor, saveDraft, setAskPhase],
  )

  return {
    editor,
    saveState,
    hint,
    threads: threadsOnCard,
    commentOnSelection,
    replyToThread,
    deleteThread,
    decideSuggestion,
    askAi,
    askAiState: askAiStateOf,
  }
}

const decidedStatuses = { accept: 'accepted', reject: 'rejected' } as const
