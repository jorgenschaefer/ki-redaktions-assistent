import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TextField } from './text-field'

describe('Eingabefeld', () => {
  it('verbindet Beschriftung und Feld', () => {
    render(<TextField label="Titel" defaultValue="Stadtbäume" />)

    expect(screen.getByLabelText('Titel')).toHaveValue('Stadtbäume')
  })

  it('meldet einen Fehler am Feld und kennzeichnet es als ungültig', () => {
    render(<TextField label="Titel" error="Der Titel darf nicht leer sein." />)

    const field = screen.getByLabelText('Titel')
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription('Der Titel darf nicht leer sein.')
  })

  it('kennzeichnet ein Feld ohne Fehler nicht als ungültig', () => {
    render(<TextField label="Titel" />)

    expect(screen.getByLabelText('Titel')).toBeValid()
  })

  it('übernimmt eine vom Aufrufer gesetzte Kennung für Beschriftung und Feld', () => {
    render(<TextField label="Titel" id="draft-title" />)

    expect(screen.getByLabelText('Titel')).toHaveAttribute('id', 'draft-title')
  })
})
