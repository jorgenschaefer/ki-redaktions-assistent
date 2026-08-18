import { notFound } from 'next/navigation'
import { DraftHeader } from '@/drafts/draft-header'
import { getDraftById } from '@/drafts/draft-storage'

/** Der Draft wird bei jedem Aufruf frisch geladen; ein vorgerendeter Stand wäre falsch. */
export const dynamic = 'force-dynamic'

export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const draft = await getDraftById(id)
  if (!draft) notFound()

  return (
    <div className="flex min-h-screen flex-col">
      <DraftHeader draft={draft} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <section
          aria-label="Dokument"
          className="max-w-reading text-reading mx-auto font-serif"
        />
      </main>
    </div>
  )
}
