import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import '@/db/test-database'
import { deleteDraftRecord, getDraftsByLastChange } from '@/drafts/draft-storage'
import { loadDraft } from '@/drafts/load-draft'
import { editorSchema } from '@/editor/extensions'
import { createEditorState } from '@/editor/editor-state'
import { committedText } from '@/suggestions/committed-text'
import { acceptSuggestion, rejectSuggestion } from '@/suggestions/decide-suggestion'
import { findSuggestionKind } from '@/suggestions/suggestion-kind'
import { seedDemoDraft } from './demo-draft'

beforeEach(async () => {
  await seedDemoDraft()
})

async function demoDraft() {
  const [summary] = await getDraftsByLastChange()
  const draft = await loadDraft(summary.id)
  if (!draft) throw new Error('Der Demo-Draft steht nicht in der Datenbank.')

  return draft
}

describe('Der Demo-Draft', () => {
  it('steht nach dem Seed auf der Startseite', async () => {
    const drafts = await getDraftsByLastChange()

    expect(drafts.map((draft) => draft.title)).toEqual([expect.stringContaining('Stadtbäume')])
  })

  it('trägt einen geschriebenen Text über Stadtbäume', async () => {
    const draft = await demoDraft()

    expect(committedText(editorSchema.nodeFromJSON(draft.doc))).toContain('Straßenbaum')
  })

  it('trägt einen Thread mit der Frage des Redakteurs an der markierten Stelle', async () => {
    const { threads } = await demoDraft()

    expect(threads).toHaveLength(1)
    expect(threads[0].quotedText).toContain('Warum gerade Bäume')
    expect(threads[0].messages[0]).toMatchObject({ author: 'redakteur' })
  })

  it('trägt die Antwort der KI mit je einem offenen Vorschlag zum Einfügen, Löschen und Umtypen', async () => {
    const draft = await demoDraft()
    const [thread] = draft.threads
    const doc = editorSchema.nodeFromJSON(draft.doc)

    expect(thread.messages.map((message) => message.author)).toEqual(['redakteur', 'ki'])
    // Ohne Abstand entschiede bei gleicher Millisekunde die Kennung, wer zuerst dasteht.
    expect(thread.messages[0].createdAt.getTime()).toBeLessThan(
      thread.messages[1].createdAt.getTime(),
    )
    expect(thread.suggestions.map((suggestion) => suggestion.status)).toEqual([
      'pending',
      'pending',
      'pending',
    ])
    // In der Reihenfolge, in der die Antwort sie aufzählt — so stehen sie auch auf der Karte.
    expect(
      thread.suggestions.map((suggestion) => findSuggestionKind(doc, suggestion.id)),
    ).toEqual(['setBlockType', 'delete', 'insert'])
  })

  it.each([
    ['übernehmen', acceptSuggestion],
    ['verwerfen', rejectSuggestion],
  ])('lässt jeden seiner Vorschläge ohne Schlüssel %s', async (_decision, decide) => {
    const draft = await demoDraft()
    let state = createEditorState(editorSchema.nodeFromJSON(draft.doc))

    const decided = draft.threads[0].suggestions.map((suggestion) => {
      const outcome = decide(state, suggestion.id)
      if (outcome.ok) state = state.apply(outcome.transaction)

      return outcome.ok
    })

    expect(decided).toEqual([true, true, true])
  })

  it('legt sich bei einem zweiten Seed nicht noch einmal an', async () => {
    await seedDemoDraft()

    expect(await getDraftsByLastChange()).toHaveLength(1)
  })

  /**
   * Sonst bliebe eine leere Zeile stehen, die der Abgleich oben für den fertigen Demo-Draft
   * hält — und kein weiterer Seed käme je wieder an ihr vorbei.
   */
  it('hinterlässt keine Zeile, wenn das Bauen der Vorschläge scheitert', async () => {
    await deleteDraftRecord((await getDraftsByLastChange())[0].id)

    onTestFinished(() => {
      vi.doUnmock('@/ai/apply-ai-answer')
      vi.resetModules()
    })
    vi.resetModules()
    vi.doMock('@/ai/apply-ai-answer', () => ({
      applyAiAnswer: () => {
        throw new Error('Ein Kommando hat abgelehnt.')
      },
    }))
    const { seedDemoDraft: seedWithFailingCommand } = await import('./demo-draft')

    await expect(seedWithFailingCommand()).rejects.toThrow()
    expect(await getDraftsByLastChange()).toEqual([])
  })
})
