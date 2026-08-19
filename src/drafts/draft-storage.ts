/**
 * Der Datenzugriff auf Drafts — die einzige Stelle, die weiß, dass das Dokument als
 * serialisiertes JSON in einer Textspalte liegt und das Zielformat als Zeichenkette.
 */
import { prisma } from '@/db/prisma'
import { editorDocumentSchema, type EditorDocument } from '@/editor/document'
import {
  targetFormatSchema,
  type Draft,
  type DraftSummary,
  type NewDraft,
  type RenameDraft,
} from './draft'
import type { SaveDraftDocument } from './save-draft-document'

type DraftRow = {
  id: string
  title: string
  targetFormat: string
  doc: string
  updatedAt: Date
}

const summaryColumns = { id: true, title: true, targetFormat: true, updatedAt: true } as const

export async function createDraftRecord(newDraft: NewDraft, doc: EditorDocument): Promise<Draft> {
  const row = await prisma.draft.create({
    data: {
      title: newDraft.title,
      targetFormat: newDraft.targetFormat,
      doc: JSON.stringify(doc),
    },
  })

  return toDraft(row)
}

/** Benennt die Spalte, die es schreibt: ein Streuoperator ließe die Nutzlast mehr setzen. */
export async function renameDraftRecord(rename: RenameDraft): Promise<void> {
  await prisma.draft.update({ where: { id: rename.id }, data: { title: rename.title } })
}

/**
 * Schreibt das Dokument eines Drafts. Benennt wie das Umbenennen die eine Spalte, die es
 * schreibt: was der Browser sonst noch mitschickt, wählt hier keine.
 */
export async function saveDraftDocumentRecord(save: SaveDraftDocument): Promise<void> {
  await prisma.draft.update({
    where: { id: save.id },
    data: { doc: JSON.stringify(save.doc) },
  })
}

/**
 * Löscht den Draft. Er ist die Aggregatwurzel: was an ihm hängt, fällt mit ihm, und zwar über
 * die Kaskade am Fremdschlüssel der Kindzeile — hier steht bewusst keine Liste dessen, was
 * zum Aggregat gehört, die neben dem Schema veralten könnte.
 */
export async function deleteDraftRecord(id: string): Promise<void> {
  await prisma.draft.delete({ where: { id } })
}

export async function getDraftsByLastChange(): Promise<DraftSummary[]> {
  const rows = await prisma.draft.findMany({
    select: summaryColumns,
    // Die Kennung entscheidet bei gleicher Änderungszeit; sonst hinge die Reihenfolge
    // gleich alter Drafts an der Einfügereihenfolge der Datenbank.
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
  })

  return rows.map(toDraftSummary)
}

export async function getDraftById(id: string): Promise<Draft | null> {
  const row = await prisma.draft.findUnique({ where: { id } })

  return row ? toDraft(row) : null
}

function toDraft(row: DraftRow): Draft {
  return { ...toDraftSummary(row), doc: editorDocumentSchema.parse(JSON.parse(row.doc)) }
}

function toDraftSummary(row: Omit<DraftRow, 'doc'>): DraftSummary {
  return {
    id: row.id,
    title: row.title,
    targetFormat: targetFormatSchema.parse(row.targetFormat),
    updatedAt: row.updatedAt,
  }
}
