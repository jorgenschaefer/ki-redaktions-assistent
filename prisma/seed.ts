import { getSchema } from '@tiptap/core'
import { editorExtensions } from '../src/editor/extensions'

/**
 * Der Läufer leitet das Schema aus derselben Extension-Liste ab wie Editor und Server.
 * Die Demo-Inhalte entstehen daraus durch Aufruf der Vorschlagskommandos — nicht durch
 * handgeschriebenes JSON mit Marken, das ein inkonsistentes Dokument in einen frischen
 * Clone tragen würde, wo es niemand bemerkt.
 */
const schema = getSchema(editorExtensions)

console.log(
  `Schema mit ${Object.keys(schema.nodes).length} Knoten geladen — noch keine Demo-Inhalte hinterlegt.`,
)
