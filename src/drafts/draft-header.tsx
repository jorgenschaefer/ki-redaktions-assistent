import Link from 'next/link'
import type { DraftSummary } from './draft'
import { TargetFormatBadge } from './target-format-badge'

/**
 * Der Kopfbereich der Editor-Seite. Das Titelfeld nimmt noch keine Änderung an — Umbenennen
 * ist ein eigener Schritt; bis dahin ist ein Feld, das stillschweigend verwirft, die
 * schlechtere Zusage als eines, das sichtbar nicht schreibt.
 */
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
        <input
          aria-label="Titel"
          readOnly
          value={draft.title}
          className="text-ink placeholder:text-muted min-w-0 flex-1 border-0 bg-transparent font-serif text-lg tracking-tight outline-none"
        />
        <TargetFormatBadge targetFormat={draft.targetFormat} />
      </div>
    </header>
  )
}
