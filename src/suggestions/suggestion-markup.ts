/**
 * Die Auszeichnungen, mit denen ein Vorschlag im Dokument steht.
 */
import { Extension, Mark } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { blockKindLabels, type BlockKind } from './block-kind'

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

export const markupIdentityAttributes = {
  insertion: 'suggestionId',
  deletion: 'suggestionId',
  threadAnchor: 'threadId',
} satisfies Record<string, MarkupIdentityAttribute>

/**
 * Welche Kennung die Marke dieses Namens trägt — **oder keine**, weil sie gar keine
 * Auszeichnung ist. `bold` und `italic` sind der Regelfall dieses `undefined`, und die
 * Aufrufer hängen daran: ein Wächter, der sie mitzählte, meldete jede Formatierung als
 * kennungslos. Als Aufstellung mit `Record<string, …>` sähe der Compiler dieses `undefined`
 * nicht, und der nötige Wächter läse sich wie ein überflüssiger.
 */
export function markupIdentityAttributeOf(
  markName: string,
): MarkupIdentityAttribute | undefined {
  return markupIdentityAttributes[markName as keyof typeof markupIdentityAttributes]
}

/** Die Marken, die einen Vorschlag oder einen Thread-Anker ausmachen. */
export const markupMarkNames = Object.keys(markupIdentityAttributes)

/**
 * Wie eine Auszeichnung heißt, wo sie nicht zu sehen ist. Sie steht im Fließtext und in der
 * Karte an derselben Stelle und trägt dort denselben Namen — zwei Fassungen erklärten
 * dasselbe Zeichen verschieden.
 */
export const suggestionMarkupLabels = {
  insertion: 'Vorgeschlagene Einfügung',
  deletion: 'Vorgeschlagene Löschung',
} as const

/**
 * Die Kennungen, die ein Textstück unter dieser Auszeichnung trägt; kennungslose zählen
 * nicht — sie gehören zu nichts, und die Invariantenprüfung meldet sie eigens.
 */
export function markupIdentitiesOf(
  node: ProseMirrorNode,
  identityAttribute: MarkupIdentityAttribute,
): string[] {
  return node.marks
    .filter((mark) => markupIdentityAttributeOf(mark.type.name) === identityAttribute)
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
    return ['ins', { 'aria-label': suggestionMarkupLabels.insertion }, 0]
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
    return ['del', { 'aria-label': suggestionMarkupLabels.deletion }, 0]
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
 * Die eine Lesart des Attributs: entweder ein vollständiger Vorschlag oder keiner. Halb
 * gesetzt ist er weder darstellbar noch entscheidbar und zählt deshalb überall als **nicht
 * ausgezeichnet** — die Kennung allein macht noch keinen Vorschlag.
 *
 * Sie steht hier, weil drei Stellen dasselbe Attribut lesen: der Bereich, den es aufspannt,
 * der Abgleich beim Laden und die Invariantenprüfung. Lasen sie es verschieden, nähme der
 * Abgleich die Auszeichnung fort und ließe die Zeile stehen.
 */
export function blockTypeChangeOf(node: ProseMirrorNode): BlockTypeChange | null {
  const change = node.attrs.blockTypeChange as Partial<BlockTypeChange> | null
  if (!change?.suggestionId || !change.from || !change.to) return null

  return { suggestionId: change.suggestionId, from: change.from, to: change.to }
}

/**
 * Ein Blockart-Vorschlag hat keine Marke — er ist ein Attribut an dem Block, den er ändern
 * will. Die Ausgangsart steht mit im Dokument, weil sie über „Text geändert“ entscheidet und
 * beim Rückgängig mitlaufen muss; sie ist das Gegenstück zum Wortlaut der Löschung.
 */
export const BlockTypeChangeAttribute = Extension.create({
  name: 'blockTypeChange',

  addGlobalAttributes() {
    return [
      { types: ['paragraph'], attributes: { blockTypeChange: blockTypeChangeAttribute(true) } },
      // Eine Überschrift bezieht ihren zugänglichen Namen aus ihrem Inhalt; ein `aria-label`
      // ersetzte ihn, und in der Überschriftenliste eines Vorlesers stünde statt der
      // Überschrift der Vorschlag. Hier trägt allein das Datenattribut die Auszeichnung, das
      // die Gestaltung als Text über den Block setzt.
      { types: ['heading'], attributes: { blockTypeChange: blockTypeChangeAttribute(false) } },
    ]
  },
})

/**
 * Die Kennung bleibt draußen wie bei jeder Auszeichnung; hinaus geht allein der Name der
 * vorgeschlagenen Art, weil der Block sonst nichts als seine Farbe hätte. Dass aus eingefügtem
 * Inhalt kein Vorschlag zurückkommt, sichert der Markenwächter, der ihm das Attribut abnimmt.
 */
function blockTypeChangeAttribute(named: boolean) {
  return {
    ...markupAttribute,
    rendered: true,
    renderHTML: (attributes: Record<string, unknown>): Record<string, string> => {
      const change = attributes.blockTypeChange as BlockTypeChange | null
      if (!change) return {}

      const label = blockKindLabels[change.to]
      const rendered: Record<string, string> = { 'data-block-type-change': label }
      if (named) rendered['aria-label'] = `Vorgeschlagene Blockart: ${label}`

      return rendered
    },
  }
}
