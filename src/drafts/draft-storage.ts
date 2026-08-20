/**
 * Der Datenzugriff auf Drafts — die einzige Stelle, die weiß, dass das Dokument als
 * serialisiertes JSON in einer Textspalte liegt und das Zielformat als Zeichenkette.
 */
import { prisma } from '@/db/prisma'
import type { Thread } from '@/threads/thread'
import { messageAuthorSchema } from '@/threads/thread-schema'
import type { Suggestion } from '@/suggestions/suggestion'
import { decisionSnapshotSchema, suggestionStatusSchema } from '@/suggestions/suggestion-schema'
import { editorDocumentSchema, type EditorDocument } from '@/editor/document'
import {
  targetFormatSchema,
  type Draft,
  type DraftSummary,
  type NewDraft,
  type RenameDraft,
} from './draft'
import type { SaveDraft } from './save-draft'

type SuggestionRow = {
  id: string
  reason: string
  status: string
  decision: string | null
  createdAt: Date
}

type ThreadRow = {
  id: string
  quotedText: string
  createdAt: Date
  messages: { id: string; author: string; body: string; createdAt: Date }[]
  suggestions: SuggestionRow[]
}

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

  // Ein frisch angelegter Draft hat noch keine Threads — gesagt, nicht stillschweigend
  // angenommen.
  return toDraft(row, [])
}

/** Benennt die Spalte, die es schreibt: ein Streuoperator ließe die Nutzlast mehr setzen. */
export async function renameDraftRecord(rename: RenameDraft): Promise<void> {
  await prisma.draft.update({ where: { id: rename.id }, data: { title: rename.title } })
}

/**
 * Schreibt den Stand eines Drafts: Dokument, Threads und Nachrichten in **einer**
 * Transaktion. Getrennte Schreibvorgänge ließen nach einem Fehler in der Mitte ein Dokument
 * zurück, dessen Anker auf Threads zeigen, die es nicht gibt — oder umgekehrt.
 *
 * Wortlaut, Anlegezeit und jede geschriebene Nachricht stehen einmal fest: die Zeilen werden
 * angelegt, wenn sie fehlen, und nie fortgeschrieben.
 */
export async function saveDraftRecord(save: SaveDraft): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    await transaction.draft.update({
      where: { id: save.id },
      data: { doc: JSON.stringify(save.doc) },
    })

    await transaction.thread.deleteMany({
      where: { draftId: save.id, id: { notIn: save.threads.map((thread) => thread.id) } },
    })

    for (const thread of save.threads) {
      // Die Zugehörigkeit steht im `where` und nicht nur im `create`: sonst griffe eine
      // Nutzlast mit der Kennung eines fremden Threads dessen Zeile, hängte ihre Nachrichten
      // an das fremde Gespräch und meldete Gelingen. So findet der Upsert nichts, versucht
      // anzulegen und scheitert an der schon vergebenen Kennung — laut statt still.
      await transaction.thread.upsert({
        where: { id: thread.id, draftId: save.id },
        create: {
          id: thread.id,
          draftId: save.id,
          quotedText: thread.quotedText,
          createdAt: thread.createdAt,
        },
        update: {},
      })

      for (const message of thread.messages) {
        await transaction.message.upsert({
          where: { id: message.id, threadId: thread.id },
          // Benannt wie beim Umbenennen, aus demselben Grund: ein Streuoperator ließe die
          // Nutzlast mehr setzen, als hier gemeint ist.
          create: {
            id: message.id,
            threadId: thread.id,
            author: message.author,
            body: message.body,
            createdAt: message.createdAt,
          },
          update: {},
        })
      }

      await transaction.suggestion.deleteMany({
        where: {
          threadId: thread.id,
          id: { notIn: thread.suggestions.map((suggestion) => suggestion.id) },
        },
      })

      for (const suggestion of thread.suggestions) {
        // Die einzige Zeile, die fortgeschrieben wird — und nur um das, was das Entscheiden
        // schreibt. Begründung und Anlegezeit stehen wie überall sonst einmal fest.
        const decided = {
          status: suggestion.status,
          decision: suggestion.decision && JSON.stringify(suggestion.decision),
        }

        // Erst schreiben, was diesem Thread gehört, und nur anlegen, wenn es dort nichts gab:
        // sonst griffe eine Nutzlast mit der Kennung eines fremden Vorschlags dessen Zeile.
        // So scheitert das Anlegen an der schon vergebenen Kennung — laut statt still.
        const { count } = await transaction.suggestion.updateMany({
          where: { id: suggestion.id, threadId: thread.id },
          data: decided,
        })

        if (count === 0) {
          await transaction.suggestion.create({
            data: {
              id: suggestion.id,
              threadId: thread.id,
              reason: suggestion.reason,
              createdAt: suggestion.createdAt,
              ...decided,
            },
          })
        }
      }
    }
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

/**
 * Die Anlegereihenfolge, und bei gleicher Zeit die Kennung: sonst hinge die Reihenfolge an
 * der Einfügereihenfolge der Datenbank. Wo die Threads in der Seitenleiste stehen, entscheidet
 * ohnehin ihre Stelle im Text — diese Reihenfolge ist der Stichentscheid darunter.
 */
const byCreation: ({ createdAt: 'asc' } | { id: 'asc' })[] = [{ createdAt: 'asc' }, { id: 'asc' }]

export async function getDraftById(id: string): Promise<Draft | null> {
  const row = await prisma.draft.findUnique({
    where: { id },
    include: {
      threads: {
        orderBy: byCreation,
        include: {
          messages: { orderBy: byCreation },
          suggestions: { orderBy: byCreation },
        },
      },
    },
  })

  return row ? toDraft(row, row.threads) : null
}

/**
 * Die Threads stehen als eigenes Argument und nicht als Feld der Zeile: ein stillschweigendes
 * „keine geladen heißt keine da“ machte aus einer Abfrage ohne `include` einen Draft ohne
 * Threads — und der nächste Speichervorgang löschte sie alle aus der Datenbank.
 */
function toDraft(row: DraftRow, threads: ThreadRow[]): Draft {
  return {
    ...toDraftSummary(row),
    doc: editorDocumentSchema.parse(JSON.parse(row.doc)),
    threads: threads.map(toThread),
  }
}

function toThread(row: ThreadRow): Thread {
  return {
    id: row.id,
    quotedText: row.quotedText,
    createdAt: row.createdAt,
    messages: row.messages.map((message) => ({
      id: message.id,
      author: messageAuthorSchema.parse(message.author),
      body: message.body,
      createdAt: message.createdAt,
    })),
    suggestions: row.suggestions.map(toSuggestion),
  }
}

function toSuggestion(row: SuggestionRow): Suggestion {
  return {
    id: row.id,
    reason: row.reason,
    status: suggestionStatusSchema.parse(row.status),
    createdAt: row.createdAt,
    decision: row.decision ? decisionSnapshotSchema.parse(JSON.parse(row.decision)) : null,
  }
}

function toDraftSummary(row: Omit<DraftRow, 'doc'>): DraftSummary {
  return {
    id: row.id,
    title: row.title,
    targetFormat: targetFormatSchema.parse(row.targetFormat),
    updatedAt: row.updatedAt,
  }
}
