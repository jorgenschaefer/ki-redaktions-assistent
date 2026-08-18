/**
 * Fügt Klassennamen zusammen und lässt nicht gesetzte weg.
 *
 * Bewusst ohne Auflösung widersprüchlicher Klassen: die Bedienelemente nehmen kein
 * `className` von außen entgegen, also entsteht kein Widerspruch. Wer sie versetzen
 * will, umgibt sie — das erspart eine zweite Liste der Gestaltungs-Token, die still
 * von der ersten abweichen könnte.
 */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}
