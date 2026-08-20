import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HintBar } from './hint-bar'

describe('Hinweisstreifen', () => {
  it('gibt den Hinweis als Statusmeldung aus', () => {
    render(<HintBar>Absatzumbruch ist im Vorschlagen-Modus gesperrt.</HintBar>)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Absatzumbruch ist im Vorschlagen-Modus gesperrt.',
    )
  })

  /**
   * Antwortet der Streifen auf eine gerade getätigte Eingabe, wartet der Redakteur auf ihn —
   * dann darf er unterbrechen. Das ist der einzige Grund, die Rolle zu übersteuern.
   */
  it('lässt den Aufrufer den Hinweis unterbrechen lassen', () => {
    render(<HintBar role="alert">Der Titel konnte nicht gespeichert werden.</HintBar>)

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
