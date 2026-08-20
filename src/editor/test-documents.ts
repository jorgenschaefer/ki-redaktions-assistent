/**
 * Bausteine für die Prüfungen rund um das Dokument.
 *
 * Sie stehen hier und nicht in den Testdateien, weil zwei Fassungen derselben Suche
 * verschieden tief graben könnten — und die Zusicherung, um die es geht, gerade an der Tiefe
 * hängt: React ersetzt **jedes** Attributobjekt still, wo immer es steckt.
 */

/** Die Pfade zu allen Objekten, die keinen gewöhnlichen Prototyp haben. */
export function withoutPrototype(value: unknown, path = 'doc'): string[] {
  if (typeof value !== 'object' || value === null) return []
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => withoutPrototype(item, `${path}[${index}]`))
  }

  const here = Object.getPrototypeOf(value) === Object.prototype ? [] : [path]

  return here.concat(
    Object.entries(value).flatMap(([key, item]) => withoutPrototype(item, `${path}.${key}`)),
  )
}
