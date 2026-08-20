import Link from 'next/link'
import { cn } from '@/ui/cn'
import type { DraftSaveState, DraftSummary } from './draft'
import { DraftTitleField } from './draft-title-field'
import { TargetFormatBadge } from './target-format-badge'

/**
 * Was der Speicherstand sagt. Ein Fehlschlag steht als Ansage da und nicht als Beiläufigkeit:
 * er ist das Einzige hier, was der Redakteur beantworten muss.
 */
const saveStateNotices: Record<DraftSaveState, { text: string; dot: string; role: 'status' | 'alert' }> = {
  saved: { text: 'Gespeichert', dot: 'bg-emerald-700', role: 'status' },
  unsaved: { text: 'Nicht gespeichert', dot: 'bg-muted', role: 'status' },
  saving: { text: 'Wird gespeichert …', dot: 'bg-muted', role: 'status' },
  failed: { text: 'Speichern fehlgeschlagen', dot: 'bg-deletion', role: 'alert' },
}

/**
 * Der Kopfbereich der Editor-Seite: Rückweg zur Liste, Titel zum Umbenennen, Zielformat und
 * der Speicherstand.
 */
export function DraftHeader({
  draft,
  saveState,
}: {
  draft: DraftSummary
  saveState: DraftSaveState
}) {
  const notice = saveStateNotices[saveState]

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
        <div
          role={notice.role}
          className={cn(
            'text-control flex shrink-0 items-center gap-2',
            saveState === 'failed' ? 'text-deletion font-semibold' : 'text-muted',
          )}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', notice.dot)} aria-hidden="true" />
          {notice.text}
        </div>
      </div>
    </header>
  )
}
