import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { aiAnswerSchema } from './ai-answer'

const textInstruction = {
  type: 'text',
  quote: 'Parkbetreiber',
  replacement: 'Stadtparkbetreiber',
  reason: 'Genauer.',
}

function answerWith(...instructions: unknown[]) {
  return { reply: 'Ich habe zwei Stellen gefunden.', instructions }
}

describe('Die Antwort des Modells', () => {
  it('nimmt eine Textanweisung an', () => {
    const parsed = aiAnswerSchema.safeParse(answerWith(textInstruction))

    expect(parsed).toMatchObject({ success: true })
  })

  it('nimmt eine Blockart-Anweisung an', () => {
    const parsed = aiAnswerSchema.safeParse(
      answerWith({
        type: 'block',
        quote: 'Baumpflege',
        blockType: 'heading2',
        reason: 'Das ist die Überschrift des Absatzes.',
      }),
    )

    expect(parsed).toMatchObject({ success: true })
  })

  it('weist eine Blockart zurück, die es nicht gibt', () => {
    const parsed = aiAnswerSchema.safeParse(
      answerWith({ type: 'block', quote: 'Baumpflege', blockType: 'heading1', reason: 'Größer.' }),
    )

    expect(parsed).toMatchObject({ success: false })
  })

  it('weist eine Anweisung ohne bekannte Form zurück', () => {
    const parsed = aiAnswerSchema.safeParse(
      answerWith({ type: 'rewrite', quote: 'Baumpflege', reason: 'Neu geschrieben.' }),
    )

    expect(parsed).toMatchObject({ success: false })
  })

  /** Eine Vorschlagszeile ohne Begründung ist keine — der Speichervorgang wiese sie ohnehin ab. */
  it('weist eine Anweisung ohne Begründung zurück', () => {
    const parsed = aiAnswerSchema.safeParse(answerWith({ ...textInstruction, reason: '  ' }))

    expect(parsed).toMatchObject({ success: false })
  })

  /** Ohne Antworttext stünde eine leere Nachricht im Thread; die Nachricht selbst verlangt einen. */
  it('weist eine Antwort ohne Text zurück', () => {
    const parsed = aiAnswerSchema.safeParse({ reply: '   ', instructions: [] })

    expect(parsed).toMatchObject({ success: false })
  })

  /** Eine Antwort ohne verwertbare Anweisung ist keine fehlerhafte Antwort. */
  it('nimmt eine Antwort ganz ohne Anweisung an', () => {
    const parsed = aiAnswerSchema.safeParse({ reply: 'Mir fällt nichts auf.', instructions: [] })

    expect(parsed).toMatchObject({ success: true })
  })

  /** Was das Schema nicht kennt, darf nicht bis in die Kommandos durchschlagen. */
  it('lässt untergeschobene Felder fallen', () => {
    const parsed = aiAnswerSchema.parse(answerWith({ ...textInstruction, suggestionId: 'fremd' }))

    expect(parsed.instructions[0]).not.toHaveProperty('suggestionId')
  })
})

/**
 * Das Schema geht als `response_format` an OpenAI, und dessen strenger Modus lässt nur eine
 * Teilmenge von JSON Schema zu. Was er ablehnt, merkt man sonst erst am ersten echten Aufruf
 * — die Suite bliebe grün, weil im Test ein gefälschtes Modell antwortet.
 */
describe('Die Antwortform als JSON Schema', () => {
  const asJsonSchema = () => JSON.stringify(z.toJSONSchema(aiAnswerSchema))

  /** `oneOf` ist im strengen Modus verboten; erlaubt ist allein `anyOf`. */
  it('drückt die Auswahl der Anweisungsarten als `anyOf` aus', () => {
    expect(asJsonSchema()).not.toContain('"oneOf"')
    expect(asJsonSchema()).toContain('"anyOf"')
  })
})
