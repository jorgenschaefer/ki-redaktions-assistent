import Link from 'next/link'
import { formatRelativeTime } from '@/ui/relative-time'
import type { DraftSummary } from './draft'
import { TargetFormatBadge } from './target-format-badge'

/**
 * Der Bezugszeitpunkt wird hereingereicht statt aus der Uhr gelesen: die Liste entsteht
 * serverseitig, und ihre Zeitangaben sollen zu einem Zeitpunkt gehören, nicht zu vielen.
 */
export function DraftList({ drafts, now }: { drafts: DraftSummary[]; now: Date }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {drafts.map((draft) => (
        <li key={draft.id}>
          <Link
            href={`/drafts/${draft.id}`}
            className="border-rule bg-paper-raised shadow-card rounded-card hover:border-rule-strong focus-visible:outline-ink flex items-center gap-4 border px-4 py-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className="min-w-0 flex-1 truncate font-serif text-lg tracking-tight">
              {draft.title}
            </span>
            <TargetFormatBadge targetFormat={draft.targetFormat} />
            <span className="text-muted text-note w-28 text-right">
              {formatRelativeTime(draft.updatedAt, now)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
