import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TargetFormatBadge } from './target-format-badge'

describe('Zielformat-Badge', () => {
  it('nennt das Zielformat so, wie der Redakteur es gewählt hat', () => {
    render(<TargetFormatBadge targetFormat="editorial-paragraph" />)

    expect(screen.getByText('Redaktioneller Absatz')).toBeInTheDocument()
  })

  it('ist eine Anzeige, keine Bedienfläche — das Zielformat ist unveränderlich', () => {
    const { container } = render(<TargetFormatBadge targetFormat="linkedin-post" />)

    const reachable = [...container.querySelectorAll<HTMLElement>('*')].filter(
      (element) => element.tabIndex >= 0 || element.isContentEditable,
    )
    expect(reachable).toEqual([])
    expect(container.querySelector('[role]')).toBeNull()
  })
})
