import { describe, expect, it } from 'vitest'
import { formatRelativeTime } from './relative-time'

const now = new Date('2026-08-19T12:00:00Z')
const before = (milliseconds: number) => new Date(now.getTime() - milliseconds)

const second = 1000
const minute = 60 * second
const hour = 60 * minute
const day = 24 * hour

describe('relative Zeitangabe', () => {
  it('nennt zwei Stunden zurück „vor 2 Stunden“', () => {
    expect(formatRelativeTime(before(2 * hour), now)).toBe('vor 2 Stunden')
  })

  it('nennt wenige Sekunden „gerade eben“', () => {
    expect(formatRelativeTime(before(20 * second), now)).toBe('gerade eben')
  })

  it('nennt Minuten unterhalb einer Stunde', () => {
    expect(formatRelativeTime(before(5 * minute), now)).toBe('vor 5 Minuten')
  })

  it('nennt Tage unterhalb eines Monats', () => {
    expect(formatRelativeTime(before(3 * day), now)).toBe('vor 3 Tagen')
  })

  it('nennt Monate unterhalb eines Jahres', () => {
    expect(formatRelativeTime(before(70 * day), now)).toBe('vor 2 Monaten')
  })

  it('nennt Jahre darüber', () => {
    expect(formatRelativeTime(before(400 * day), now)).toBe('letztes Jahr')
  })

  it('sagt für den Vortag „gestern“ statt „vor 1 Tag“', () => {
    expect(formatRelativeTime(before(30 * hour), now)).toBe('gestern')
  })

  it('nennt einen Zeitpunkt aus der Zukunft „gerade eben“, statt vorwärts zu zählen', () => {
    expect(formatRelativeTime(new Date(now.getTime() + hour), now)).toBe('gerade eben')
  })

  it('rundet ab, statt in die nächstgrößere Einheit zu springen', () => {
    expect(formatRelativeTime(before(119 * minute), now)).toBe('vor 1 Stunde')
  })
})
