import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from './button'
import { EmptyState } from './empty-state'

describe('Empty State', () => {
  it('erklärt die leere Fläche und bietet die Aktion an', () => {
    render(
      <EmptyState
        title="Noch kein Draft"
        description="Ein Draft ist ein Textentwurf mit Titel und Zielformat."
        action={<Button variant="primary">Neuer Draft</Button>}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Noch kein Draft' })).toBeInTheDocument()
    expect(
      screen.getByText('Ein Draft ist ein Textentwurf mit Titel und Zielformat.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Neuer Draft' })).toBeInTheDocument()
  })

  it('kommt ohne Aktion aus', () => {
    render(<EmptyState title="Keine Threads" description="Kommentare entstehen am Text." />)

    expect(screen.getByRole('heading', { name: 'Keine Threads' })).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
