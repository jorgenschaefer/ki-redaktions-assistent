/**
 * Die Form, in der das Modell antwortet, und ihre Prüfung am Rand. Sie steht neben den
 * Kommandos und nicht darin: was hier hereinkommt, ist Fremdeingabe wie jede Nutzlast aus dem
 * Browser — nur ohne Formular davor.
 *
 * Eine Antwort, die dem Schema nicht genügt, ist ein Fehlschlag und schreibt nichts.
 */
import { z } from 'zod'
import type { ChangeInstruction } from '@/suggestions/suggest-change'
import { blockKinds } from '@/suggestions/block-kind'

/** Eine Anweisung ohne Begründung wäre eine Vorschlagszeile ohne Begründung — es gibt keine. */
const reasonSchema = z.string().trim().min(1)

/**
 * Die Zuordnung zum Typ der Kommandos ist eine Zusage an den Übersetzer: weicht die Wireform
 * von dem ab, was `suggestChange` entgegennimmt, scheitert schon der Typecheck und nicht erst
 * der erste Modellaufruf.
 *
 * `union` und nicht `discriminatedUnion`, obwohl `type` genau der Unterscheider wäre: das
 * Schema geht als `response_format` an OpenAI, und dessen strenger Modus lässt `oneOf` nicht
 * zu — `discriminatedUnion` schreibt aber genau das, `union` dagegen das erlaubte `anyOf`.
 * Geprüft wird dieselbe Menge von Anweisungen; allein die Fehlermeldung einer verworfenen
 * Antwort nennt nicht mehr den Zweig, an dem es lag.
 */
const changeInstructionSchema: z.ZodType<ChangeInstruction> = z.union([
  z.object({
    type: z.literal('text'),
    quote: z.string(),
    replacement: z.string(),
    reason: reasonSchema,
  }),
  z.object({
    type: z.literal('block'),
    quote: z.string(),
    blockType: z.enum(blockKinds),
    reason: reasonSchema,
  }),
])

/**
 * Der Antworttext steht auch dann im Thread, wenn keine einzige Anweisung dabei ist — eine
 * leere Liste ist deshalb gültig, ein leerer Text nicht: die Nachricht verlangt einen Körper.
 */
export const aiAnswerSchema = z.object({
  reply: z.string().trim().min(1),
  instructions: z.array(changeInstructionSchema),
})

export type AiAnswer = z.infer<typeof aiAnswerSchema>
