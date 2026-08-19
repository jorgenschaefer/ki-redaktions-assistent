/**
 * Die eine Extension-Liste, aus der Editor, Server und Tests über `getSchema` dasselbe
 * Schema ableiten. Sie darf **keine** Client-Direktive tragen, weil der Server sie
 * importiert; ein Test hält das fest.
 *
 * Zusammengesetzt statt StarterKit im Ganzen: sonst gerieten Zeilenumbruch, Zitat und
 * Codeblock ins Schema und machten die Klartextprojektion mehrdeutig.
 */
import { getSchema } from '@tiptap/core'
import Bold from '@tiptap/extension-bold'
import Document from '@tiptap/extension-document'
import Heading from '@tiptap/extension-heading'
import Italic from '@tiptap/extension-italic'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { BulletList, ListItem } from '@tiptap/extension-list'
import { Placeholder, UndoRedo } from '@tiptap/extensions'
import {
  BlockTypeChangeAttribute,
  Deletion,
  Insertion,
  ThreadAnchor,
} from '@/suggestions/suggestion-markup'
import { SuggestionPlugins } from '@/suggestions/suggestion-plugins'

/**
 * Nur H2 und H3 sind vorschlagbar. Die Vorgabe der Extension ist Stufe 1 und verwiese damit
 * auf eine Stufe, die das Schema gar nicht kennt — deshalb die niedrigste erlaubte.
 *
 * `rendered: false` muss mit übernommen werden: `addAttributes` ersetzt die Vorgabe der
 * Extension, statt sie zu ergänzen. Ohne die Angabe landete `level` als erfundenes
 * HTML-Attribut im Markup.
 */
const ArticleHeading = Heading.extend({
  addAttributes() {
    return { level: { default: this.options.levels[0], rendered: false } }
  },
}).configure({ levels: [2, 3] })

export const editorExtensions = [
  Document,
  Paragraph,
  Text,
  ArticleHeading,
  BulletList,
  ListItem,
  Bold,
  Italic,
  Insertion,
  Deletion,
  ThreadAnchor,
  BlockTypeChangeAttribute,
  SuggestionPlugins,
  UndoRedo,
  Placeholder.configure({ placeholder: 'Schreiben Sie hier Ihren Draft …' }),
]

/** Das eine Schema, das Editor, Server und Mechanik-Prüfungen aus dieser Liste ableiten. */
export const editorSchema = getSchema(editorExtensions)
