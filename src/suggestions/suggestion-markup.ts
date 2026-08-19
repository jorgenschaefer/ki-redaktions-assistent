/**
 * Die Auszeichnungen, mit denen ein Vorschlag im Dokument steht.
 */
import { Extension, Mark } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'

/**
 * `inclusive: false` hält an den Rändern getippten Text aus dem Vorschlag heraus.
 * `excludes: ''` hebt ProseMirrors Vorgabe auf, dass eine Marke ihresgleichen verdrängt:
 * ohne die Angabe entfernte eine zweite Löschung die erste lautlos, und ein Vorschlag
 * verschwände ohne Ereignis und ohne Statuswechsel.
 */
const markupMarkSettings = { inclusive: false, excludes: '' }

/**
 * Die Kennungen bleiben aus dem Markup heraus: gespeichert wird ProseMirror-JSON, und im
 * HTML hätten sie keinen Abnehmer — wohl aber der Zwischenspeicher, aus dem eingefügter
 * Inhalt seine Auszeichnungen ohnehin nicht mitbringen darf.
 */
const markupAttribute = { default: null, rendered: false }

/**
 * Welche Kennung jede Auszeichnung trägt: die ihres Vorschlags oder die ihres Threads. Die
 * eine Aufstellung, an der Wächter und Invariantenprüfung sich bedienen — zwei Listen
 * verlören dieselbe Marke an verschiedenen Stellen, und der Verlust bliebe stumm.
 */
export type MarkupIdentityAttribute = 'suggestionId' | 'threadId'

export const markupIdentityAttributes: Record<string, MarkupIdentityAttribute> = {
  insertion: 'suggestionId',
  deletion: 'suggestionId',
  threadAnchor: 'threadId',
}

/** Die Marken, die einen Vorschlag oder einen Thread-Anker ausmachen. */
export const markupMarkNames = Object.keys(markupIdentityAttributes)

/**
 * Die Kennungen, die ein Textstück unter dieser Auszeichnung trägt; kennungslose zählen
 * nicht — sie gehören zu nichts, und die Invariantenprüfung meldet sie eigens.
 */
export function markupIdentitiesOf(
  node: ProseMirrorNode,
  identityAttribute: MarkupIdentityAttribute,
): string[] {
  return node.marks
    .filter((mark) => markupIdentityAttributes[mark.type.name] === identityAttribute)
    .map((mark) => mark.attrs[identityAttribute])
    .filter((identity): identity is string => typeof identity === 'string')
}

export const Insertion = Mark.create({
  ...markupMarkSettings,
  name: 'insertion',

  addAttributes() {
    return { suggestionId: markupAttribute }
  },

  renderHTML() {
    return ['ins', 0]
  },
})

/**
 * Der festgehaltene Wortlaut steht an der Marke und nicht in einem Speicher daneben, weil er
 * über „Text geändert“ entscheidet: die Undo-Historie führt das Dokument mit, alles daneben
 * nicht.
 */
export const Deletion = Mark.create({
  ...markupMarkSettings,
  name: 'deletion',

  addAttributes() {
    return { suggestionId: markupAttribute, quotedText: markupAttribute }
  },

  renderHTML() {
    return ['del', 0]
  },
})

/**
 * Der Anker trägt allein die Thread-Kennung. Den verankerten Wortlaut führt der Thread
 * selbst, weil er seine Marke überleben muss: ist die Textstelle gelöscht, ist die Marke weg
 * und der Wortlaut wird gerade dann noch gebraucht.
 */
export const ThreadAnchor = Mark.create({
  ...markupMarkSettings,
  name: 'threadAnchor',

  addAttributes() {
    return { threadId: markupAttribute }
  },

  renderHTML() {
    return ['span', 0]
  },
})

/** Die drei Blockarten, zwischen denen ein Vorschlag wechseln kann. */
export const blockKinds = ['paragraph', 'heading2', 'heading3'] as const

export type BlockKind = (typeof blockKinds)[number]

/**
 * Ein Blockart-Vorschlag steht in **einem** Attribut: entweder ein Block trägt einen
 * Vorschlag samt Ausgangs- und Zielart oder keinen. Drei einzelne Attribute könnten halb
 * gesetzt sein.
 */
export type BlockTypeChange = {
  suggestionId: string
  from: BlockKind
  to: BlockKind
}

/**
 * Ein Blockart-Vorschlag hat keine Marke — er ist ein Attribut an dem Block, den er ändern
 * will. Die Ausgangsart steht mit im Dokument, weil sie über „Text geändert“ entscheidet und
 * beim Rückgängig mitlaufen muss; sie ist das Gegenstück zum Wortlaut der Löschung.
 */
export const BlockTypeChangeAttribute = Extension.create({
  name: 'blockTypeChange',

  addGlobalAttributes() {
    return [{ types: ['paragraph', 'heading'], attributes: { blockTypeChange: markupAttribute } }]
  },
})
