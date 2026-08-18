import { DraftList } from '@/drafts/draft-list'
import { getDraftsByLastChange } from '@/drafts/draft-storage'
import { NewDraftDialog } from '@/drafts/new-draft-dialog'
import { EmptyState } from '@/ui/empty-state'

/** Die Liste liest bei jedem Aufruf aus der Datenbank; ein vorgerendeter Stand wäre falsch. */
export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const drafts = await getDraftsByLastChange()
  const now = new Date()

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-6 py-14">
      <header className="flex items-end justify-between gap-6">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">Drafts</h1>
          <p className="text-muted text-note mt-1">
            Zuletzt geändert zuerst. Ein Klick öffnet den Editor.
          </p>
        </div>
        <NewDraftDialog />
      </header>

      {drafts.length > 0 ? (
        <DraftList drafts={drafts} now={now} />
      ) : (
        <div className="border-rule bg-paper-raised shadow-card rounded-card border">
          <EmptyState
            title="Noch kein Draft"
            description="Ein Draft ist ein Entwurf mit Titel und Zielformat, an dem Sie schreiben, Änderungen vorschlagen und Stellen kommentieren."
            action={<NewDraftDialog />}
          />
        </div>
      )}
    </main>
  )
}
