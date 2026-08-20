import { describe, expect, it } from 'vitest'
import { blockKinds } from '@/suggestions/block-kind'
import { aiInstructions, aiPrompt, type AiContext } from './ai-context'

const context: AiContext = {
  title: 'Baumpflege im Süd-Tor-Beet',
  targetFormat: 'linkedin-post',
  committedText: 'Parkbetreiber bauen aus.\nDas Süd-Tor-Beet trägt die ersten Blüten.',
  markedPlaceText: 'Parkbetreiber bauen aus.',
  thread: {
    quotedText: 'Parkbetreiber bauen aus.',
    messages: [{ author: 'redakteur', body: 'Klingt zu technisch.' }],
  },
  otherThreads: [
    { quotedText: 'Süd-Tor-Beet', messages: [{ author: 'redakteur', body: 'Hier bitte präzise.' }] },
  ],
}

describe('Der Kontext des Modellaufrufs', () => {
  it('nennt den Titel des Drafts', () => {
    expect(aiPrompt(context)).toContain('Baumpflege im Süd-Tor-Beet')
  })

  it('nennt das Zielformat', () => {
    expect(aiPrompt(context)).toContain('LinkedIn-Post')
  })

  it('reicht den festgeschriebenen Text durch, nicht das rohe Dokument', () => {
    expect(aiPrompt(context)).toContain('Das Süd-Tor-Beet trägt die ersten Blüten.')
  })

  it('nennt die markierte Stelle', () => {
    expect(aiPrompt(context)).toContain('Parkbetreiber bauen aus.')
  })

  it('reicht die Nachrichten dieses Threads durch', () => {
    expect(aiPrompt(context)).toContain('Klingt zu technisch.')
  })

  it('reicht die Nachrichten der übrigen Threads durch', () => {
    expect(aiPrompt(context)).toContain('Hier bitte präzise.')
  })

  it('kommt ohne weitere Threads aus', () => {
    expect(aiPrompt({ ...context, otherThreads: [] })).toContain('Klingt zu technisch.')
  })
})

describe('Die Regeln für das Modell', () => {
  /**
   * Der Regeltext und die Prüfung der Antwort müssen dieselben Blockarten meinen. Stünden sie
   * ausgeschrieben da, nähme das Schema eine neue Art an, das Modell erführe nie von ihr, und
   * nichts fiele auf — der Vorschlag käme schlicht nie.
   */
  it('nennt genau die Blockarten, die das Schema annimmt', () => {
    for (const kind of blockKinds) {
      expect(aiInstructions).toContain(`\`${kind}\``)
    }
  })

  /**
   * Worum es geht, sagen Titel und Text des Drafts. Stünde ein Fachgebiet in den Regeln, zöge
   * das Modell dessen Sprache in jeden fremden Draft — und das fiele erst am Vorschlag auf.
   */
  it('legt das Modell auf kein Fachgebiet fest', () => {
    for (const fachbegriff of ['Stadtgrün', 'Straßenbäume', 'Parks', 'Gärten']) {
      expect(aiInstructions).not.toContain(fachbegriff)
    }
  })
})
