/**
 * Die Art eines Vorschlags wird nicht gespeichert, sondern aus seinen Auszeichnungen im
 * Dokument gelesen: sie ist das, was zu entscheiden ansteht, und das steht im Dokument.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { DecisionSnapshot } from './suggestion'
import { suggestionSnapshot } from './suggestion-snapshot'

/**
 * Dieselben Arten, die der Protokollschnappschuss unterscheidet — abgeleitet und nicht
 * abgeschrieben: eine Art, die dort dazukäme, muss hier einen Namen bekommen, und der
 * Compiler fragt danach.
 */
export type SuggestionKind = DecisionSnapshot['kind']

/** Wie eine Art heißt, wo sie auf der Karte steht. */
export const suggestionKindLabels: Record<SuggestionKind, string> = {
  insert: 'Einfügen',
  delete: 'Löschen',
  replace: 'Ersetzen',
  setBlockType: 'Blockart',
}

/**
 * Ohne Auszeichnung im Dokument gibt es keine Art — der Vorschlag steht dort nicht mehr.
 *
 * Die Regel, welche Auszeichnung welche Art ergibt, steht **einmal**, im Schnappschuss: er
 * liest ohnehin dieselben Marken und dasselbe Attribut, und zwei Fassungen der Regel wichen
 * still voneinander ab.
 */
export function findSuggestionKind(
  doc: ProseMirrorNode,
  suggestionId: string,
): SuggestionKind | null {
  return suggestionSnapshot(doc, suggestionId)?.kind ?? null
}
