import { z } from 'zod'
import { describe, expect, it } from 'vitest'
import {
  deleteDraftSchema,
  newDraftSchema,
  renameDraftSchema,
  targetFormatLabels,
  toFieldErrors,
} from './draft'

describe('neuer Draft', () => {
  it('nimmt Titel und Zielformat an und schneidet Leerraum ab', () => {
    const parsed = newDraftSchema.parse({ title: '  Baumpflege  ', targetFormat: 'linkedin-post' })

    expect(parsed).toEqual({ title: 'Baumpflege', targetFormat: 'linkedin-post' })
  })

  it('weist einen leeren Titel mit einer Meldung am Feld ab', () => {
    const result = newDraftSchema.safeParse({ title: '', targetFormat: 'linkedin-post' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]).toMatchObject({
      path: ['title'],
      message: 'Bitte geben Sie einen Titel an.',
    })
  })

  it('meldet auch einen Titel, der gar keine Zeichenkette ist, auf Deutsch', () => {
    for (const title of [undefined, null, 42]) {
      const result = newDraftSchema.safeParse({ title, targetFormat: 'linkedin-post' })

      expect(result.error?.issues[0]).toMatchObject({
        path: ['title'],
        message: 'Bitte geben Sie einen Titel an.',
      })
    }
  })

  it('weist einen Titel aus reinem Leerraum ebenso ab', () => {
    const result = newDraftSchema.safeParse({ title: '   ', targetFormat: 'linkedin-post' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['title'])
  })

  it('weist einen Titel ab, der keine Überschrift mehr ist', () => {
    const result = newDraftSchema.safeParse({
      title: 'x'.repeat(201),
      targetFormat: 'linkedin-post',
    })

    expect(result.error?.issues[0]).toMatchObject({
      path: ['title'],
      message: 'Der Titel darf höchstens 200 Zeichen lang sein.',
    })
    expect(newDraftSchema.safeParse({ title: 'x'.repeat(200), targetFormat: 'linkedin-post' }).success).toBe(true)
  })

  it('kennt nur die beiden Zielformate der Spezifikation', () => {
    const result = newDraftSchema.safeParse({ title: 'A', targetFormat: 'tweet' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]).toMatchObject({
      path: ['targetFormat'],
      message: 'Bitte wählen Sie ein Zielformat.',
    })
    expect(targetFormatLabels).toEqual({
      'linkedin-post': 'LinkedIn-Post',
      'editorial-paragraph': 'Redaktioneller Absatz',
    })
  })
})

describe('Feldmeldungen', () => {
  it('sammelt je Feld eine Meldung', () => {
    const result = newDraftSchema.safeParse({ title: '', targetFormat: 'tweet' })

    expect(result.success).toBe(false)
    if (result.success) throw new Error('unerreichbar')
    expect(toFieldErrors(result.error)).toEqual({
      title: 'Bitte geben Sie einen Titel an.',
      targetFormat: 'Bitte wählen Sie ein Zielformat.',
    })
  })

  it('nimmt bei mehreren Beanstandungen eines Feldes die erste', () => {
    const zweifach = z.object({ title: z.string().regex(/a/, 'Erste').regex(/b/, 'Zweite') })
    const result = zweifach.safeParse({ title: 'x' })

    expect(result.success).toBe(false)
    if (result.success) throw new Error('unerreichbar')
    expect(toFieldErrors(result.error)).toEqual({ title: 'Erste' })
  })

  it('lässt eine Beanstandung ohne Feld weg, statt sie einem Feld zuzuschlagen', () => {
    const result = newDraftSchema.safeParse('Baumpflege')

    expect(result.success).toBe(false)
    if (result.success) throw new Error('unerreichbar')
    expect(toFieldErrors(result.error)).toEqual({})
  })
})

describe('Draft umbenennen', () => {
  it('nimmt Kennung und neuen Titel an und schneidet Leerraum ab', () => {
    const parsed = renameDraftSchema.parse({ id: 'draft-1', title: '  Redispatch 2.0  ' })

    expect(parsed).toEqual({ id: 'draft-1', title: 'Redispatch 2.0' })
  })

  /** Umbenennen und Anlegen halten denselben Titel für gültig; eine zweite Regel wiche ab. */
  it('hält am Titel dieselben Regeln wie das Anlegen', () => {
    for (const title of ['', '   ', undefined, null, 42]) {
      expect(renameDraftSchema.safeParse({ id: 'draft-1', title }).error?.issues[0]).toMatchObject({
        path: ['title'],
        message: 'Bitte geben Sie einen Titel an.',
      })
    }

    expect(
      renameDraftSchema.safeParse({ id: 'draft-1', title: 'x'.repeat(201) }).error?.issues[0],
    ).toMatchObject({
      path: ['title'],
      message: 'Der Titel darf höchstens 200 Zeichen lang sein.',
    })
    expect(renameDraftSchema.safeParse({ id: 'draft-1', title: 'x'.repeat(200) }).success).toBe(true)
  })

  it('verlangt eine Kennung, statt eine leere zu übernehmen', () => {
    for (const id of ['', '   ', undefined, null, 42]) {
      expect(renameDraftSchema.safeParse({ id, title: 'Redispatch' }).error?.issues[0]?.path).toEqual([
        'id',
      ])
    }
  })
})

describe('Draft löschen', () => {
  it('nimmt die Kennung des Drafts an', () => {
    expect(deleteDraftSchema.parse({ id: 'draft-1' })).toEqual({ id: 'draft-1' })
  })

  it('verlangt eine Kennung, statt einen beliebigen Draft zu treffen', () => {
    for (const id of ['', '   ', undefined, null, 42]) {
      expect(deleteDraftSchema.safeParse({ id }).error?.issues[0]?.path).toEqual(['id'])
    }
  })
})
