import type { FormEvent } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './button'

describe('Schaltfläche', () => {
  it('meldet den Klick an den Aufrufer', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Neuer Draft</Button>)

    await userEvent.click(screen.getByRole('button', { name: 'Neuer Draft' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('sendet ein umgebendes Formular nicht ab, solange kein Typ verlangt wird', async () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <Button>Abbrechen</Button>
      </form>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('stellt die Primäraktion als Tinte auf Papier dar', () => {
    render(
      <>
        <Button variant="primary">Übernehmen</Button>
        <Button>Verwerfen</Button>
      </>,
    )

    expect(screen.getByRole('button', { name: 'Übernehmen' })).toHaveClass('bg-ink')
    expect(screen.getByRole('button', { name: 'Verwerfen' })).not.toHaveClass('bg-ink')
  })

  it('meldet keinen Klick, solange sie deaktiviert ist', async () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Übernehmen
      </Button>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Übernehmen' }))

    expect(onClick).not.toHaveBeenCalled()
  })
})
