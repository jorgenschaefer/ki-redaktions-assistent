import Link from 'next/link'
import type { DraftSummary } from './draft'
import { DraftTitleField } from './draft-title-field'
import { TargetFormatBadge } from './target-format-badge'

/** Der Kopfbereich der Editor-Seite: Rückweg zur Liste, Titel zum Umbenennen, Zielformat. */
export function DraftHeader({ draft }: { draft: DraftSummary }) {
  return (
    <header className="border-rule bg-paper-raised/70 border-b">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-4 px-6 py-3">
        <Link
          href="/"
          className="text-muted text-control hover:text-ink focus-visible:outline-ink shrink-0 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Alle Drafts
        </Link>
        <span className="bg-rule h-5 w-px shrink-0" aria-hidden="true" />
        <DraftTitleField draft={draft} />
        <TargetFormatBadge targetFormat={draft.targetFormat} />
      </div>
    </header>
  )
}
