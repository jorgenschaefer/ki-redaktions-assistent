'use client'

import { useId } from 'react'
import { cn } from '@/ui/cn'
import { HintBar } from '@/ui/hint-bar'
import { titleMaxLength, type DraftSummary } from './draft'
import { useRenameDraft } from './use-rename-draft'

/**
 * Der Titel im Kopfbereich ist ein Feld ohne Rahmen: er liest sich als Überschrift und zeigt
 * erst beim Überfahren, dass er sich anfassen lässt. Gespeichert wird beim Verlassen — auch das,
 * was die Eingabetaste abschließt, denn sonst hinge der getippte Titel unsichtbar in der Luft.
 *
 * Der Hinweis liegt über dem Inhalt statt in der Zeile, damit der Kopfbereich nicht springt,
 * und hängt am Feld, damit ihn auch erreicht, wer nach dem Ansagen dorthin zurückkehrt. Er
 * berichtet, was mit der Eingabe geschehen ist, und behauptet nicht, das Feld sei ungültig —
 * nach der Wiederherstellung steht darin ein gültiger Titel.
 */
export function DraftTitleField({ draft }: { draft: DraftSummary }) {
  const { title, hint, changeTitle, forgetHint, renameDraft } = useRenameDraft(draft.id, draft.title)
  const hintId = `${useId()}-hint`

  return (
    <div className="relative min-w-0 flex-1">
      <input
        aria-label="Titel"
        aria-describedby={hint ? hintId : undefined}
        value={title}
        maxLength={titleMaxLength}
        onChange={(event) => changeTitle(event.target.value)}
        onFocus={forgetHint}
        onBlur={() => void renameDraft()}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
        className={cn(
          'text-ink placeholder:text-muted rounded-control w-full border bg-transparent px-1.5 py-0.5 font-serif text-lg tracking-tight outline-none',
          'hover:border-rule focus:border-rule-strong',
          hint ? 'border-stale-rule' : 'border-transparent',
        )}
      />
      {hint ? (
        <div id={hintId} className="absolute top-full left-0 z-10 mt-1 w-max max-w-full">
          <HintBar role="alert">{hint}</HintBar>
        </div>
      ) : null}
    </div>
  )
}
