import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LandmarkImage } from './LandmarkCard'

describe('LandmarkImage', () => {
  it('renders a decorative token-based placeholder without misleading alt text when src is null or empty', () => {
    const { container, rerender } = render(<LandmarkImage src={null} alt="Photo of Tops Cebu" />)
    const placeholder = screen.getByTestId('landmark-placeholder')
    expect(placeholder).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img', { name: 'Photo of Tops Cebu' })).not.toBeInTheDocument()
    // Ensure the placeholder SVG uses design tokens (`var(--ds-*)`), never raw hex colours.
    expect(container.innerHTML).toContain('var(--ds-')
    expect(container.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)

    rerender(<LandmarkImage src="   " alt="Photo of Tops Cebu" />)
    expect(screen.getByTestId('landmark-placeholder')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img', { name: 'Photo of Tops Cebu' })).not.toBeInTheDocument()
  })

  it('falls back to the decorative placeholder on error, notifies onFallback, and recovers when src changes', () => {
    const onFallback = vi.fn()
    const { rerender } = render(<LandmarkImage src="/landmarks/missing.jpg" alt="Photo of New Spot" onFallback={onFallback} />)
    const img = screen.getByRole('img', { name: 'Photo of New Spot' })
    expect(img).toHaveAttribute('src', '/landmarks/missing.jpg')

    fireEvent.error(img)
    expect(onFallback).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('landmark-placeholder')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img', { name: 'Photo of New Spot' })).not.toBeInTheDocument()

    rerender(<LandmarkImage src="/landmarks/magellan.jpg" alt="Photo of Magellan's Cross" onFallback={onFallback} />)
    expect(screen.getByRole('img', { name: "Photo of Magellan's Cross" })).toHaveAttribute('src', '/landmarks/magellan.jpg')
    expect(screen.queryByTestId('landmark-placeholder')).not.toBeInTheDocument()
  })
})
