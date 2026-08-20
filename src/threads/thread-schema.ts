/**
 * Die Prüfung eines Threads am Rand des Servers. Sie steht neben `thread.ts` und nicht darin,
 * damit die Oberfläche die Typen ohne Zod mitziehen kann.
 */
import { z } from 'zod'
import { suggestionSchema } from '@/suggestions/suggestion-schema'

export const messageAuthors = ['redakteur', 'ki'] as const

/** Auch beim Lesen geprüft: die Spalte hält eine Zeichenkette, keine Aufzählung. */
export const messageAuthorSchema = z.enum(messageAuthors)

/**
 * Kennungen entstehen im Browser, weil sie schon in der Ankermarke stehen, bevor es eine Zeile
 * gibt. Geprüft werden sie trotzdem — sie kommen von dort auch zurück.
 */
const identitySchema = z.string().trim().min(1)

export const messageSchema = z.object({
  id: identitySchema,
  author: messageAuthorSchema,
  body: z.string().trim().min(1, 'Bitte schreiben Sie etwas.'),
  createdAt: z.coerce.date(),
})

export const threadSchema = z.object({
  id: identitySchema,
  /**
   * Nie leer: `canAnchorThread` gibt es allein dafür, dass kein Thread ohne festgeschriebenen
   * Wortlaut entsteht — die Karte stünde sonst ohne Kopf da und trüge keinen zugänglichen
   * Namen. Was das Kommando verweigert, nimmt die Grenze auch nicht an.
   */
  quotedText: z.string().trim().min(1),
  createdAt: z.coerce.date(),
  messages: z.array(messageSchema),
  suggestions: z.array(suggestionSchema),
})
