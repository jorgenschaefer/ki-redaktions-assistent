/**
 * Wann der Stand eines Drafts geschrieben wird. Der Zeitplan kennt weder Browser noch React
 * noch Datenbank: er bekommt einen Schreibweg gereicht und entscheidet allein den Zeitpunkt.
 * Deshalb ist er ohne DOM zu prüfen — und die Zeitmechanik ist der Teil, der ohne gefälschte
 * Zeitgeber nicht zu prüfen wäre.
 *
 * Zwei Wege führen zum Schreiben, und sie meinen Verschiedenes: Tippen ist ein Strom und wird
 * **entprellt**, jeder andere Anlass ist ein einzelner Akt und wird **sofort** abgerufen.
 */
import type { DraftSaveState } from './draft'

/** Wie lange nach der letzten Änderung gewartet wird, ehe geschrieben wird. */
export const saveDraftIdleMs = 1_000

/**
 * Die Decke über der Entprellung. Ohne sie schöbe ein Dauertipper den Zeitpunkt endlos vor
 * sich her und hätte am Ende nichts geschrieben — die Entprellung verschluckte genau das,
 * wogegen es sie gibt.
 */
export const saveDraftCeilingMs = 5_000

/**
 * Die Wartezeiten der Wiederholversuche, ansteigend. Ein Netz, das länger weg ist, soll nicht
 * im Sekundentakt angeklopft bekommen; der letzte Wert gilt danach unbegrenzt weiter, denn
 * aufzugeben hieße, den Stand des Redakteurs endgültig liegen zu lassen.
 */
export const saveDraftRetryMs = [2_000, 4_000, 8_000, 16_000, 30_000]

export type SaveDraftSchedule = {
  /** Es gibt etwas zu schreiben; der Zeitpunkt rückt nach hinten. */
  noteChange: () => void
  /** Jetzt schreiben. Gibt zurück, ob der Stand draußen ist — nichts zu tun zählt als ja. */
  flush: () => Promise<boolean>
  /**
   * Es steht nichts mehr an: wartende Zeitgeber fallen, und ein noch laufender Vorgang
   * schiebt nichts mehr nach. Eine spätere Änderung nimmt der Zeitplan wieder an.
   */
  stop: () => void
}

export function createSaveDraftSchedule({
  write,
  report,
}: {
  write: () => Promise<boolean>
  report: (state: DraftSaveState) => void
}): SaveDraftSchedule {
  let pending = false
  let attempt = 0

  /**
   * Zählt jedes `stop` mit. Ein Schreibvorgang, der noch aus der Zeit davor läuft, erkennt
   * daran, dass er nichts mehr nachschieben darf — der Arbeitsbereich, für den er lief, ist
   * fort. Ein Zähler und kein Schalter, weil React im Entwicklungsmodus jeden Effekt einmal
   * aufräumt und neu aufsetzt: ein Schalter bliebe danach für immer umgelegt.
   */
  let era = 0

  let idleTimer: ReturnType<typeof setTimeout> | null = null
  let ceilingTimer: ReturnType<typeof setTimeout> | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null

  /**
   * Schreibvorgänge laufen nacheinander. Gleichzeitig entschieden die Antwortzeiten, welches
   * Dokument zuletzt in der Spalte steht — und der Kopfbereich zeigte einen anderen.
   */
  let lastWrite: Promise<void> = Promise.resolve()

  function noteChange(): void {
    pending = true
    report('unsaved')

    // Eine frische Eingabe überholt den wartenden Versuch: sie nimmt den gewöhnlichen Weg.
    // Die Wartezeit selbst wächst trotzdem weiter — sie zählt Fehlschläge, nicht Anlässe.
    clearRetry()

    clearIdle()
    idleTimer = setTimeout(writeNow, saveDraftIdleMs)

    // Die Decke hängt an der **ersten** Änderung einer Reihe und wird nicht mit verschoben.
    if (!ceilingTimer) ceilingTimer = setTimeout(writeNow, saveDraftCeilingMs)
  }

  async function flush(): Promise<boolean> {
    clearTimers()

    return writeDraft()
  }

  function stop(): void {
    era += 1
    clearTimers()
  }

  /** Der Weg der Zeitgeber: erst abräumen, dann schreiben — der Ausgang interessiert hier keinen. */
  function writeNow(): void {
    clearTimers()
    void writeDraft()
  }

  async function writeDraft(): Promise<boolean> {
    let written = true
    const startedIn = era

    async function attemptWrite() {
      if (!pending) return

      // Vor dem `await` beansprucht: wer währenddessen tippt, macht wieder schmutzig, und
      // „Gespeichert" unten unterbleibt dann zu Recht.
      pending = false
      report('saving')

      if (await write()) {
        attempt = 0
        if (!pending) report('saved')

        return
      }

      pending = true
      written = false
      report('failed')

      if (era === startedIn) scheduleRetry()
    }

    lastWrite = lastWrite.then(attemptWrite)
    await lastWrite

    return written
  }

  function scheduleRetry(): void {
    const waiting = saveDraftRetryMs[Math.min(attempt, saveDraftRetryMs.length - 1)]
    attempt += 1

    clearRetry()
    retryTimer = setTimeout(writeNow, waiting)
  }

  function clearTimers(): void {
    clearIdle()
    clearCeiling()
    clearRetry()
  }

  function clearIdle(): void {
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = null
  }

  function clearCeiling(): void {
    if (ceilingTimer) clearTimeout(ceilingTimer)
    ceilingTimer = null
  }

  function clearRetry(): void {
    if (retryTimer) clearTimeout(retryTimer)
    retryTimer = null
  }

  return { noteChange, flush, stop }
}
