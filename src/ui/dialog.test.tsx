import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from './dialog'

describe('Dialog', () => {
  it('zeigt Titel und Inhalt, solange er offen ist', () => {
    render(
      <Dialog open onOpenChange={() => {}} title="Draft löschen" description="Der Draft und alle Threads darin.">
        <p>Das lässt sich nicht rückgängig machen.</p>
      </Dialog>,
    )

    expect(screen.getByRole('dialog', { name: 'Draft löschen' })).toBeInTheDocument()
    expect(screen.getByText('Das lässt sich nicht rückgängig machen.')).toBeInTheDocument()
  })

  it('zeigt nichts, solange er geschlossen ist', () => {
    render(
      <Dialog open={false} onOpenChange={() => {}} title="Draft löschen" description="Der Draft und alle Threads darin.">
        <p>Das lässt sich nicht rückgängig machen.</p>
      </Dialog>,
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('meldet den Abbruch per Escape an den Aufrufer', async () => {
    const onOpenChange = vi.fn()
    render(
      <Dialog open onOpenChange={onOpenChange} title="Draft löschen" description="Der Draft und alle Threads darin.">
        <p>Das lässt sich nicht rückgängig machen.</p>
      </Dialog>,
    )

    await userEvent.keyboard('{Escape}')

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('verknüpft eine Beschreibung mit dem Dialog', () => {
    render(
      <Dialog
        open
        onOpenChange={() => {}}
        title="Draft löschen"
        description="Der Draft wird mit allen Threads entfernt."
      >
        <p>Inhalt</p>
      </Dialog>,
    )

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      'Der Draft wird mit allen Threads entfernt.',
    )
  })
})
