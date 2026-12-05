import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LandmarkImage, PLACEHOLDER_LANDMARK_IMAGE } from './LandmarkCard'

describe('LandmarkImage', () => {
  it('renders the Cebu landmark placeholder when src is null or empty', () => {
    const { rerender } = render(<LandmarkImage src={null} alt="Tops Cebu" />)
    expect(screen.getByRole('img', { name: 'Tops Cebu' })).toHaveAttribute('src', PLACEHOLDER_LANDMARK_IMAGE)

    rerender(<LandmarkImage src="   " alt="Tops Cebu" />)
    expect(screen.getByRole('img', { name: 'Tops Cebu' })).toHaveAttribute('src', PLACEHOLDER_LANDMARK_IMAGE)
  })

  it('falls back to the placeholder when an image fails to load and recovers when src changes', () => {
    const { rerender } = render(<LandmarkImage src="/landmarks/missing.jpg" alt="New Spot" />)
    const img = screen.getByRole('img', { name: 'New Spot' })
    expect(img).toHaveAttribute('src', '/landmarks/missing.jpg')

    fireEvent.error(img)
    expect(img).toHaveAttribute('src', PLACEHOLDER_LANDMARK_IMAGE)

    rerender(<LandmarkImage src="/landmarks/magellan.jpg" alt="Magellan's Cross" />)
    expect(screen.getByRole('img', { name: "Magellan's Cross" })).toHaveAttribute('src', '/landmarks/magellan.jpg')
  })
})
