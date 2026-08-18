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

  it('lässt den Aufrufer die Rolle wählen, wo der Hinweis nicht angesagt werden soll', () => {
    render(<HintBar role="note">Text geändert — Übernehmen ist gesperrt.</HintBar>)

    expect(screen.getByRole('note')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
