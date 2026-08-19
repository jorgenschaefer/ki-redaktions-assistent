/**
 * Die markierte Stelle: die Spanne von der ersten bis zur letzten Ankermarke eines Threads,
 * einschließlich allem, was dazwischen unmarkiert steht. Innerhalb ihrer darf die KI ändern,
 * und in ihr wird ein Zitat aufgelöst.
 *
 * Dieselbe Erste-bis-letzte-Regel wie beim Wortlaut eines Vorschlags, und aus demselben Grund:
 * getippter Text verliert seine Auszeichnung, sodass ein Anker im Regelbetrieb Löcher bekommt.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { findMarkupRanges, type DocumentRange } from '@/suggestions/suggestion-range'
import type { Thread } from './thread'

export function findMarkedPlaces(doc: ProseMirrorNode): Map<string, DocumentRange> {
  return findMarkupRanges(doc, 'threadId')
}

/**
 * Die Reihenfolge der Seitenleiste: Threads stehen dort, wo ihre Stelle im Text steht.
 * Beginnen zwei Anker an derselben Position — Anker dürfen einander überlappen —, entscheidet
 * die Anlegereihenfolge; ohne diesen Stichentscheid hinge sie an der Aufzählung des Dokuments.
 * Zuletzt die Kennung, wie die Datenbank auch: zwei Threads derselben Millisekunde stünden
 * sonst in der Reihenfolge, in der sie hereingereicht wurden.
 */
export function threadsInDocumentOrder(threads: Thread[], doc: ProseMirrorNode): Thread[] {
  const places = findMarkedPlaces(doc)
  const startOf = (thread: Thread) => places.get(thread.id)?.from ?? Number.POSITIVE_INFINITY

  return [...threads].sort(
    (one, other) =>
      startOf(one) - startOf(other) ||
      one.createdAt.getTime() - other.createdAt.getTime() ||
      one.id.localeCompare(other.id),
  )
}
