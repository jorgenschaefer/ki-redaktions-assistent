import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DraftSaveState } from './draft'
import {
  createSaveDraftSchedule,
  saveDraftCeilingMs,
  saveDraftIdleMs,
  saveDraftRetryMs,
} from './save-draft-schedule'

/**
 * Nur die Zeitgeber werden gefälscht. Die Vorgabe von Vitest fälscht auch `queueMicrotask`,
 * und daran hängt der Umbruchschutz (`suggestion-break-guard.ts`) — ein Zeitplan-Test darf
 * ihm nicht die Uhr wegnehmen.
 */
beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
afterEach(() => vi.useRealTimers())

/**
 * Ein Schreibweg, dessen Ausgang der Test bestimmt. Er zählt seine Aufrufe und lässt jeden
 * einzeln auflösen — nur so ist zu sehen, ob zwei Vorgänge nacheinander oder nebeneinander
 * laufen.
 */
function writeStub() {
  const waiting: Array<(written: boolean) => void> = []
  const write = vi.fn(() => new Promise<boolean>((resolve) => waiting.push(resolve)))

  return {
    write,
    get calls() {
      return write.mock.calls.length
    },
    /**
     * Löst den ältesten offenen Schreibvorgang auf. Davor **und** danach eine Mikroaufgabe:
     * die Kette der Schreibvorgänge hängt an `.then`, der Aufruf steht also noch gar nicht an,
     * wenn der Test ihn auflösen will.
     */
    async settle(written = true) {
      await vi.advanceTimersByTimeAsync(0)
      waiting.shift()?.(written)
      await vi.advanceTimersByTimeAsync(0)
    },
  }
}

function scheduleWith(write: () => Promise<boolean>) {
  const reported: DraftSaveState[] = []
  const schedule = createSaveDraftSchedule({ write, report: (state) => reported.push(state) })

  return { schedule, reported }
}

describe('Der Zeitplan des Speicherns', () => {
  it('schreibt, sobald eine Weile nichts mehr geändert wurde', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.noteChange()
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs - 1)
    expect(stub.calls).toBe(0)

    await vi.advanceTimersByTimeAsync(1)

    expect(stub.calls).toBe(1)
  })

  /** Das ist der Sinn der Entprellung: ein Wort kostet keine Runde zum Server. */
  it('macht aus vielen Änderungen kurz hintereinander einen Schreibvorgang', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    for (let tick = 0; tick < 5; tick += 1) {
      schedule.noteChange()
      await vi.advanceTimersByTimeAsync(saveDraftIdleMs / 2)
    }
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs)

    expect(stub.calls).toBe(1)
  })

  /**
   * Ohne Decke verschöbe ein Dauertipper den Zeitpunkt vor sich her und hätte nach zehn
   * Minuten nichts geschrieben — die Entprellung würde dann genau das verschlucken, wogegen
   * es sie gibt.
   */
  it('schreibt trotzdem, wenn das Tippen gar nicht abreißt', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    for (let elapsed = 0; elapsed < saveDraftCeilingMs; elapsed += saveDraftIdleMs / 2) {
      schedule.noteChange()
      await vi.advanceTimersByTimeAsync(saveDraftIdleMs / 2)
    }

    expect(stub.calls).toBe(1)
  })

  it('schreibt beim Abruf sofort und lässt den wartenden Zeitgeber fallen', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.noteChange()
    const flushed = schedule.flush()
    await stub.settle()
    expect(await flushed).toBe(true)
    expect(stub.calls).toBe(1)

    await vi.advanceTimersByTimeAsync(saveDraftCeilingMs)

    expect(stub.calls).toBe(1)
  })

  /**
   * Nichts zu schreiben ist kein Fehlschlag. Der KI-Aufruf hängt daran: er fragt vorher, ob
   * der Server denselben Stand sieht, und ein sauberes Dokument beantwortet das mit Ja.
   */
  it('meldet einen Abruf ohne Änderung als gelungen, ohne zu schreiben', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    expect(await schedule.flush()).toBe(true)
    expect(stub.calls).toBe(0)
  })

  it('meldet einen Abruf als gescheitert, wenn der Schreibvorgang scheitert', async () => {
    const stub = writeStub()
    const { schedule, reported } = scheduleWith(stub.write)

    schedule.noteChange()
    const flushed = schedule.flush()
    await stub.settle(false)

    expect(await flushed).toBe(false)
    expect(reported.at(-1)).toBe('failed')
  })

  /**
   * Wer während des Schreibens weitertippt, steht danach wieder ungespeichert da.
   * „Gespeichert" zu melden behauptete den Stand von vor seiner Eingabe.
   */
  it('meldet nicht gespeichert, was während des Schreibens dazugekommen ist', async () => {
    const stub = writeStub()
    const { schedule, reported } = scheduleWith(stub.write)

    schedule.noteChange()
    void schedule.flush()
    // Erst hier läuft der Schreibvorgang wirklich und hat die Änderung beansprucht; was
    // davor käme, hätte er noch mitgenommen.
    await vi.advanceTimersByTimeAsync(0)
    schedule.noteChange()
    await stub.settle()

    expect(reported).not.toContain('saved')
    expect(reported.at(-1)).toBe('unsaved')
  })

  /**
   * Gleichzeitig entschieden die Antwortzeiten, welches Dokument zuletzt in der Spalte steht.
   */
  it('schreibt nacheinander, statt zwei Vorgänge nebeneinander laufen zu lassen', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.noteChange()
    void schedule.flush()
    await vi.advanceTimersByTimeAsync(0)

    // Eine Änderung, die der laufende Vorgang nicht mehr mitnimmt — sonst gäbe es nichts,
    // was ein zweiter zu schreiben hätte.
    schedule.noteChange()
    void schedule.flush()

    expect(stub.calls).toBe(1)

    await stub.settle()

    expect(stub.calls).toBe(2)
  })
})

describe('Ein gescheiterter Schreibvorgang', () => {
  it('versucht es von selbst wieder, ohne dass jemand etwas tut', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.noteChange()
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs)
    await stub.settle(false)
    expect(stub.calls).toBe(1)

    await vi.advanceTimersByTimeAsync(saveDraftRetryMs[0])

    expect(stub.calls).toBe(2)
  })

  /** Ein Netz, das länger weg ist, soll nicht im Sekundentakt angeklopft bekommen. */
  it('wartet nach jedem weiteren Fehlschlag länger', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.noteChange()
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs)
    await stub.settle(false)
    await vi.advanceTimersByTimeAsync(saveDraftRetryMs[0])
    await stub.settle(false)
    expect(stub.calls).toBe(2)

    await vi.advanceTimersByTimeAsync(saveDraftRetryMs[0])
    expect(stub.calls).toBe(2)

    await vi.advanceTimersByTimeAsync(saveDraftRetryMs[1] - saveDraftRetryMs[0])

    expect(stub.calls).toBe(3)
  })

  it('meldet den geglückten Versuch als gespeichert und fängt von vorn an zu warten', async () => {
    const stub = writeStub()
    const { schedule, reported } = scheduleWith(stub.write)

    schedule.noteChange()
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs)
    await stub.settle(false)
    await vi.advanceTimersByTimeAsync(saveDraftRetryMs[0])
    await stub.settle(true)

    expect(reported.at(-1)).toBe('saved')

    schedule.noteChange()
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs)
    await stub.settle(false)
    await vi.advanceTimersByTimeAsync(saveDraftRetryMs[0])

    // Der vierte Aufruf ist der Beleg: nach dem geglückten Versuch wartet der Zeitplan
    // wieder die *erste* Wartezeit ab und nicht die nächstlängere.
    expect(stub.calls).toBe(4)
  })

  /** Wer weitertippt, wartet nicht auf den Backoff: seine Eingabe nimmt den gewöhnlichen Weg. */
  it('lässt eine neue Änderung den wartenden Versuch überholen', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.noteChange()
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs)
    await stub.settle(false)

    schedule.noteChange()
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs)

    expect(stub.calls).toBe(2)
  })
})

describe('Ein angehaltener Zeitplan', () => {
  it('lässt einen wartenden Zeitgeber fallen', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.noteChange()
    schedule.stop()
    await vi.advanceTimersByTimeAsync(saveDraftCeilingMs)

    expect(stub.calls).toBe(0)
  })

  /**
   * Der Fehlschlag kommt erst, wenn der Arbeitsbereich schon fort ist. Ohne diesen Wächter
   * hängte der gescheiterte Vorgang noch einen Zeitgeber an einen Editor, den es nicht mehr
   * gibt — und der schriebe in nichts hinein.
   */
  it('schiebt nach dem Anhalten keinen Versuch mehr nach', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.noteChange()
    void schedule.flush()
    await vi.advanceTimersByTimeAsync(0)
    schedule.stop()
    await stub.settle(false)

    await vi.advanceTimersByTimeAsync(saveDraftRetryMs.at(-1)!)

    expect(stub.calls).toBe(1)
  })

  /**
   * Anhalten heißt „es steht nichts mehr an", nicht „nie wieder". React räumt im
   * Entwicklungsmodus jeden Effekt einmal auf und setzt ihn neu auf; ein Zeitplan, den das
   * endgültig stilllegte, hätte dort ab dem ersten Rendern nichts mehr geschrieben.
   */
  it('nimmt eine spätere Änderung wieder an', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.stop()
    schedule.noteChange()
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs)

    expect(stub.calls).toBe(1)
  })

  it('lässt auch keinen wartenden Wiederholversuch mehr los', async () => {
    const stub = writeStub()
    const { schedule } = scheduleWith(stub.write)

    schedule.noteChange()
    await vi.advanceTimersByTimeAsync(saveDraftIdleMs)
    await stub.settle(false)
    schedule.stop()

    await vi.advanceTimersByTimeAsync(saveDraftRetryMs.at(-1)!)

    expect(stub.calls).toBe(1)
  })
})
