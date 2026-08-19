'use client'

import { Button } from '@/ui/button'
import { HintBar } from '@/ui/hint-bar'
import { cn } from '@/ui/cn'
import { blockKindLabels } from './block-kind'
import type { SuggestionDecision } from './decide-suggestion'
import type { DecisionSnapshot } from './suggestion'
import { suggestionKindLabels } from './suggestion-kind'
import { suggestionMarkupLabels } from './suggestion-markup'
import { isOpenOnCard, type SuggestionOnCard, type SuggestionOnCardState } from './suggestion-on-card'

type SuggestionEntryProps = {
  suggestion: SuggestionOnCard
  onDecide: (suggestionId: string, decision: SuggestionDecision) => void
}

/**
 * Ein Vorschlag auf der Karte: was er ändert, warum, und die beiden Wege, ihn loszuwerden.
 *
 * Er ist zugleich das Ziel, auf das der Fokus nach einer Entscheidung wandert — deshalb ist er
 * anfahrbar, ohne in der Tabulatorreihenfolge zu stehen.
 */
export function SuggestionEntry({ suggestion, onDecide }: SuggestionEntryProps) {
  const { id, reason, change, state } = suggestion
  const kindLabel = change && suggestionKindLabels[change.kind]
  const open = isOpenOnCard(suggestion)

  return (
    <li
      aria-label={kindLabel ? `Vorschlag: ${kindLabel}` : 'Vorschlag'}
      data-suggestion={id}
      data-open={open ? '' : undefined}
      tabIndex={-1}
      className={cn(
        'border-rule rounded-card flex flex-col gap-2 border p-2.5',
        // Der Fokus wandert nach jeder Entscheidung hierher; ohne Marke landete er im Nichts.
        'focus-visible:outline-ink focus-visible:outline-2 focus-visible:outline-offset-2',
        state === 'open' ? 'bg-paper-raised' : 'bg-paper-sunken/50',
      )}
    >
      <div className="text-label flex items-baseline gap-2 font-semibold tracking-wider uppercase">
        {kindLabel ? <span className="text-muted">{kindLabel}</span> : null}
        {decidedLabels[state] ? (
          <span className="text-ink-soft">{decidedLabels[state]}</span>
        ) : null}
      </div>

      {change ? <ChangeDiff change={change} /> : null}

      <p className="text-note text-ink-soft">{reason}</p>

      {warnings[state] ? <HintBar>{warnings[state]}</HintBar> : null}

      {open ? (
        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            disabled={state !== 'open'}
            onClick={() => onDecide(id, 'accept')}
          >
            Übernehmen
          </Button>
          <Button onClick={() => onDecide(id, 'reject')}>Verwerfen</Button>
        </div>
      ) : null}
    </li>
  )
}

/** Nur diese Zustände haben etwas zu erklären; die übrigen sagt die Karte selbst. */
const warnings: Partial<Record<SuggestionOnCardState, string>> = {
  'text-changed':
    'Text geändert. Der Wortlaut unter diesem Vorschlag steht so nicht mehr da; er kann nur noch verworfen werden.',
  'markup-gone':
    'Textstelle gelöscht. Von diesem Vorschlag steht nichts mehr im Text; er kann nur noch verworfen werden.',
  'block-in-list-item':
    'Der Block steht in einer Aufzählung; dort gibt es die vorgeschlagene Blockart nicht. Er kann nur noch verworfen werden.',
}

const decidedLabels: Partial<Record<SuggestionOnCardState, string>> = {
  accepted: 'Übernommen',
  rejected: 'Verworfen',
}

/**
 * Was der Vorschlag ändert, in denselben Elementen wie im Fließtext: durchgestrichen, was
 * gehen soll, unterstrichen, was kommen soll. Ein Blockart-Vorschlag hat keinen Wortlaut und
 * nennt seinen Übergang deshalb in Worten.
 */
function ChangeDiff({ change }: { change: DecisionSnapshot }) {
  if (change.kind === 'setBlockType') {
    return (
      <p className="border-rule bg-paper rounded-control text-note border px-2.5 py-1.5">
        {`${blockKindLabels[change.from]} → ${blockKindLabels[change.to]}`}
      </p>
    )
  }

  const deletedText = change.kind === 'insert' ? null : change.deletedText
  const insertedText = change.kind === 'delete' ? null : change.insertedText

  return (
    <div className="border-rule bg-paper rounded-control flex flex-col gap-1 border px-2.5 py-1.5 font-serif text-note">
      {deletedText === null ? null : (
        <p className="flex gap-2">
          <span aria-hidden className="text-deletion font-sans font-bold">
            −
          </span>
          {/* Was das Zeichen und die Durchstreichung zeigen, sagt dieser Text — nur zu hören. */}
          <span className="sr-only">{suggestionMarkupLabels.deletion}:</span>
          <del
            aria-label={suggestionMarkupLabels.deletion}
            className="break-words whitespace-pre-wrap"
          >
            {deletedText}
          </del>
        </p>
      )}
      {insertedText === null ? null : (
        <p className="flex gap-2">
          <span aria-hidden className="text-insertion font-sans font-bold">
            +
          </span>
          <span className="sr-only">{suggestionMarkupLabels.insertion}:</span>
          <ins
            aria-label={suggestionMarkupLabels.insertion}
            className="break-words whitespace-pre-wrap"
          >
            {insertedText}
          </ins>
        </p>
      )}
    </div>
  )
}
