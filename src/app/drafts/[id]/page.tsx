import { notFound } from 'next/navigation'
import { loadDraft } from '@/drafts/load-draft'
import { DraftWorkspace } from '@/editor/draft-workspace'

/** Der Draft wird bei jedem Aufruf frisch geladen; ein vorgerendeter Stand wäre falsch. */
export const dynamic = 'force-dynamic'

export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const draft = await loadDraft(id)
  if (!draft) notFound()

  return <DraftWorkspace draft={draft} />
}
