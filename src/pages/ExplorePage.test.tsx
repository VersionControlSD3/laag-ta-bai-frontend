import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { LandmarkSummary } from '@/api/types'
import { mockFetch, renderPage } from '@/test/render'
import ExplorePage from './ExplorePage'

const casa: LandmarkSummary = {
  id: 'casa-gorordo',
  name: 'Casa Gorordo',
  category: 'museum',
  district: 'Parian',
  latitude: 10.3,
  longitude: 123.9,
  imageUrl: null,
  admissionFee: 0,
  rating: 4.9,
  visitCount: 3,
  estimatedVisitMinutes: 45,
  visitingHours: '9:00 AM - 5:00 PM',
  distanceMeters: 400,
}

const fort: LandmarkSummary = {
  id: 'fort-san-pedro',
  name: 'Fort San Pedro',
  category: 'fort',
  district: 'Cebu City',
  latitude: 10.29,
  longitude: 123.9,
  imageUrl: null,
  admissionFee: 30,
  rating: 4.7,
  visitCount: 12,
  estimatedVisitMinutes: 60,
  visitingHours: '8:00 AM - 7:00 PM',
  distanceMeters: 650,
}

function mockGeolocation(result: 'granted' | 'denied') {
  vi.stubGlobal('navigator', {
    ...navigator,
    geolocation: {
      getCurrentPosition: (ok: PositionCallback, fail: PositionErrorCallback) =>
        result === 'granted'
          ? ok({ coords: { latitude: 10.29, longitude: 123.9 } } as GeolocationPosition)
          : fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError),
    },
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('ExplorePage', () => {
  it('explains location use before asking, then shows nearby landmarks with distances', async () => {
    mockGeolocation('granted')
    const fetchSpy = mockFetch(() => ({ data: [casa, fort] }))
    const nearbyRequests = () => fetchSpy.mock.calls.filter(([input]) => String(input).includes('radiusKm'))
    renderPage(<ExplorePage />)

    expect(screen.getByText(/sent to our server only to sort nearby landmarks, verify scans/)).toBeInTheDocument()
    expect(screen.getByText(/Google Maps receives the map area you view/)).toBeInTheDocument()
    // Hero banner: Cebu, PH pill and Saved bookmark button (no redundant top-right Scan button).
    const hero = screen.getByRole('banner')
    expect(within(hero).getByText('Cebu, PH')).toBeInTheDocument()
    expect(within(hero).getAllByRole('link')).toHaveLength(1)
    expect(within(hero).getByRole('link', { name: 'Saved landmarks' })).toHaveAttribute('href', '/archives')
    // AI Mode sits outside the Quick filters group, and there are no duplicate category buttons.
    const quickFilters = screen.getByRole('group', { name: 'Quick filters' })
    expect(within(quickFilters).queryByRole('link', { name: 'AI Mode' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'AI Mode' })).toHaveAttribute('href', '/scan')
    expect(screen.getAllByRole('button', { name: 'Free entry' })).toHaveLength(1)

    // Today spotlight shows the top-rated landmark (Casa Gorordo) and Popular Landmarks starts after it (Fort San Pedro).
    const today = await screen.findByRole('region', { name: 'Today' })
    const popularRegion = screen.getByRole('region', { name: 'Popular Landmarks' })
    expect(within(today).getByRole('link', { name: /Casa Gorordo/ })).toBeInTheDocument()
    expect(within(popularRegion).queryByRole('link', { name: /Casa Gorordo/ })).not.toBeInTheDocument()
    expect(within(popularRegion).getByRole('link', { name: /Fort San Pedro/ })).toHaveTextContent('Hours · 8:00 AM - 7:00 PM')
    expect(nearbyRequests()).toHaveLength(0)
    expect(within(screen.getByRole('region', { name: 'Explore map' })).getByRole('status')).toHaveTextContent('Map unavailable')

    // Section order: Today -> standalone Local Commute CTA -> Explore map -> Nearby You -> Popular Landmarks.
    const mapRegion = screen.getByRole('region', { name: 'Explore map' })
    const nearbyRegion = screen.getByRole('region', { name: 'Nearby You' })
    const commuteLink = screen.getByRole('link', { name: 'Local Commute' })
    expect(within(mapRegion).queryByRole('link', { name: 'Local Commute' })).not.toBeInTheDocument()
    expect(commuteLink).toHaveAttribute('href', '/commute')
    expect(commuteLink).toHaveAccessibleDescription('Jeepney, bus & transit routes across Cebu')
    expect(commuteLink).toHaveClass('w-full', 'bg-navy', 'text-on-navy')
    expect(today.compareDocumentPosition(commuteLink)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(commuteLink.compareDocumentPosition(mapRegion)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(mapRegion.compareDocumentPosition(nearbyRegion)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(nearbyRegion.compareDocumentPosition(popularRegion)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

    await userEvent.click(screen.getByRole('button', { name: 'Share location' }))

    expect(await within(nearbyRegion).findByRole('link', { name: /Casa Gorordo/ })).toHaveTextContent('400 m')
    expect(nearbyRequests()).toHaveLength(1)
    expect(String(nearbyRequests()[0][0])).toContain('lat=10.29')
    expect(within(popularRegion).getByRole('link', { name: /Fort San Pedro/ })).toBeInTheDocument()
  })

  it('shows the permission-denied state with a way to retry', async () => {
    mockGeolocation('denied')
    mockFetch(() => ({ data: [casa] }))
    renderPage(<ExplorePage />)

    await userEvent.click(screen.getByRole('button', { name: 'Share location' }))
    expect(screen.getByText('Location is off', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Explore map' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('shows an empty state when a search has no matches and clears filters', async () => {
    mockFetch((url) => ({ data: url.searchParams.get('q') ? [] : [casa] }))
    renderPage(<ExplorePage />)

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search landmarks' }), 'zzz')
    expect(await screen.findByText('No matches')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByRole('region', { name: 'Today' })).toBeInTheDocument()
  })

  it('finds landmarks with typos, missing accents, apostrophes, and out-of-order words via fuzzy search', async () => {
    const basilica: LandmarkSummary = {
      ...casa,
      id: 'basilica-santo-nino',
      name: 'Basilica Minore del Santo Niño',
      category: 'church',
      district: 'Cebu City (Downtown)',
      rating: 4.9,
    }
    const magellan: LandmarkSummary = {
      ...casa,
      id: 'magellans-cross',
      name: "Magellan's Cross",
      category: 'monument',
      district: 'Cebu City (Downtown)',
      rating: 4.8,
    }
    const fetchSpy = mockFetch(() => ({ data: [casa, fort, basilica, magellan] }))
    renderPage(<ExplorePage />)
    await screen.findByRole('region', { name: 'Today' })
    expect(fetchSpy.mock.calls.some(([input]) => String(input).includes('limit=100'))).toBe(true)

    const searchbox = screen.getByRole('searchbox', { name: 'Search landmarks' })

    // Typo + apostrophe-free query matches Magellan's Cross
    await userEvent.type(searchbox, 'magelan cros')
    const results = screen.getByRole('region', { name: 'Search results' })
    expect(within(results).getByRole('link', { name: /Magellan's Cross/ })).toBeInTheDocument()
    expect(within(results).queryByRole('link', { name: /Fort San Pedro/ })).not.toBeInTheDocument()

    // Local Cebu abbreviation ("Sto. Niño") matches Santo Niño
    await userEvent.clear(searchbox)
    await userEvent.type(searchbox, 'Sto. Niño')
    expect(within(screen.getByRole('region', { name: 'Search results' })).getByRole('link', { name: /Santo Niño/ })).toBeInTheDocument()

    // Transposition typo matches Fort San Pedro
    await userEvent.clear(searchbox)
    await userEvent.type(searchbox, 'fort san pedor')
    expect(within(screen.getByRole('region', { name: 'Search results' })).getByRole('link', { name: /Fort San Pedro/ })).toBeInTheDocument()

    // Punctuation-only query returns No matches rather than the full catalog
    await userEvent.clear(searchbox)
    await userEvent.type(searchbox, '???')
    expect(await screen.findByText('No matches')).toBeInTheDocument()
  })
})
