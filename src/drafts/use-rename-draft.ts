'use client'

import { useRef, useState } from 'react'
import { draftTitleSchema } from './draft'
import { renameDraftAction } from './draft-actions'

/** Ein abgewiesener Titel ist weg; der Hinweis sagt, was stattdessen im Feld steht. */
const restoredSuffix = 'Der vorherige Titel ist wiederhergestellt.'

const failedHint = 'Der Titel konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.'

/**
 * Der Schreibweg zum Umbenennen eines Drafts: das Feld gibt her, was der Redakteur getippt hat,
 * und beim Verlassen entscheidet dieser Weg, ob daraus ein Titel wird. Ein leerer Titel kostet
 * keine Runde zum Server — er fällt hier auf den zuletzt gespeicherten zurück und erklärt es.
 * Der Endpunkt prüft dieselbe Eingabe noch einmal; seine Beanstandung geht ans Feld.
 */
export function useRenameDraft(draftId: string, initialTitle: string) {
  const [title, setTitle] = useState(initialTitle)
  const [hint, setHint] = useState<string | null>(null)

  /**
   * Was der Server hält — als Verweis, nicht als Zustand: der Vergleich unten läuft nach einem
   * `await` und muss den Wert von *dann* sehen, nicht den, der beim Aufruf eingefroren wurde.
   */
  const savedTitle = useRef(initialTitle)

  /**
   * Umbenennungen laufen nacheinander. Gleichzeitig ließen sie die Antwortzeiten entscheiden,
   * welcher Titel zuletzt in der Datenbank steht — und das Feld zeigte dann einen anderen.
   */
  const lastWrite = useRef<Promise<void>>(Promise.resolve())

  async function writeTitle(nextTitle: string) {
    if (nextTitle === savedTitle.current) return

    const result = await renameDraftAction({ id: draftId, title: nextTitle }).catch(() => null)

    if (result === null) {
      setHint(failedHint)
      return
    }
    if (!result.ok) {
      setHint(result.fieldErrors.title ?? failedHint)
      return
    }

    savedTitle.current = nextTitle
    setHint(null)
  }

  return {
    title,
    hint,

    /** Tippen räumt den Hinweis weg: er gehörte zum vorigen Versuch. */
    changeTitle(nextTitle: string) {
      setTitle(nextTitle)
      setHint(null)
    },

    /** Wer das Feld wieder anfasst, hat den Hinweis gelesen — er soll dann nicht stehen bleiben. */
    forgetHint() {
      setHint(null)
    },

    async renameDraft() {
      const parsed = draftTitleSchema.safeParse(title)
      if (!parsed.success) {
        setTitle(savedTitle.current)
        setHint(`${parsed.error.issues[0].message} ${restoredSuffix}`)
        return
      }

      // Der abgeschnittene Titel ist der, der zählt: „ Baumpflege “ meint denselben.
      setTitle(parsed.data)

      lastWrite.current = lastWrite.current.then(() => writeTitle(parsed.data))

      await lastWrite.current
    },
  }
}
