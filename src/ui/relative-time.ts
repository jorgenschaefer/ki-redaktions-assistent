/**
 * Deutsche Zeitangabe relativ zu einem Bezugszeitpunkt („vor 2 Stunden“).
 *
 * Der Bezugszeitpunkt wird übergeben statt aus der Uhr gelesen: die Angabe entsteht beim
 * serverseitigen Rendern, und ein Test soll sie ohne gefälschte Zeitgeber prüfen können.
 */
const relativeTimeFormat = new Intl.RelativeTimeFormat('de', { numeric: 'auto' })

const second = 1000
const minute = 60 * second
const hour = 60 * minute
const day = 24 * hour
const month = 30 * day
const year = 365 * day

/** Von der gröbsten zur feinsten Einheit; die erste passende gewinnt. */
const units: Array<{ unit: Intl.RelativeTimeFormatUnit; milliseconds: number }> = [
  { unit: 'year', milliseconds: year },
  { unit: 'month', milliseconds: month },
  { unit: 'day', milliseconds: day },
  { unit: 'hour', milliseconds: hour },
  { unit: 'minute', milliseconds: minute },
]

export function formatRelativeTime(moment: Date, now: Date): string {
  const elapsed = now.getTime() - moment.getTime()
  const coarsest = units.find((candidate) => elapsed >= candidate.milliseconds)

  // Keine Einheit passt: es ist weniger als eine Minute her — oder der Zeitpunkt liegt
  // in der Zukunft, weil zwei Uhren auseinanderlaufen. Beides ist „eben“.
  if (!coarsest) return 'gerade eben'

  return relativeTimeFormat.format(-Math.floor(elapsed / coarsest.milliseconds), coarsest.unit)
}
