import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CommuteResult, Landmark, LandmarkSummary } from '@/api/types'
import { writeJson } from '@/lib/storage'
import { routes } from '@/routes'
import { mockFetch, renderPage, renderRoutes } from '@/test/render'
import LocalCommutePage from './LocalCommutePage'

const magellanSummary: LandmarkSummary = {
  id: 'magellans-cross',
  name: "Magellan's Cross",
  category: 'monument',
  district: 'Downtown Cebu City, Cebu',
  latitude: 10.2936,
  longitude: 123.902,
  imageUrl: '/landmarks/magellan.jpg',
  admissionFee: 0,
  rating: 4.8,
  visitCount: 1420,
  estimatedVisitMinutes: 25,
  visitingHours: '8:00 AM - 6:00 PM',
}

const basilicaDetail: Landmark = {
  id: 'basilica-santo-nino',
  name: 'Basílica Minore del Santo Niño',
  category: 'church',
  district: 'Downtown Cebu City, Cebu',
  latitude: 10.2943,
  longitude: 123.9021,
  imageUrl: '/landmarks/basilica.jpg',
  admissionFee: 0,
  rating: 4.9,
  visitCount: 2310,
  estimatedVisitMinutes: 45,
  visitingHours: '5:00 AM - 7:00 PM',
  story: {
    about: 'Founded in 1565 by Fray Andrés de Urdaneta.',
    significance: 'Spiritual heart of Cebuano devotion.',
    architecture: 'Built in earthquake-baroque style.',
    trivia: 'The wooden Santo Niño statue survived the 1565 fire.',
  },
}

const commuteResult: CommuteResult = {
  provider: 'google_routes',
  status: 'ok',
  destination: { id: basilicaDetail.id, name: basilicaDetail.name, latitude: basilicaDetail.latitude, longitude: basilicaDetail.longitude },
  routes: [{
    distanceMeters: 2000,
    durationSeconds: 960,
    encodedPolyline: null,
    fareText: null,
    steps: [
      { travelMode: 'WALK', instruction: 'Walk north on Osmeña Boulevard', distanceMeters: 400, durationSeconds: 300, transit: null },
      {
        travelMode: 'TRANSIT', instruction: null, distanceMeters: 1600, durationSeconds: 660,
        transit: {
          lineName: 'Downtown Service', lineCode: 'C1', vehicleType: 'BUS', headsign: null,
          departureStop: 'Colon', arrivalStop: 'Basilica', departureTime: null, arrivalTime: null, stopCount: 3,
          agencies: [{ name: 'Cebu Transit', uri: null }],
        },
      },
    ],
  }],
}

describe('LocalCommutePage', () => {
  it('submits landmark coordinates and displays the returned directions', async () => {
    const submit = vi.fn()
    mockFetch((url, init) => {
      if (url.pathname === '/v1/landmarks') return { data: [magellanSummary, basilicaDetail] }
      expect(url.pathname).toBe('/v1/commute')
      submit(init?.method, JSON.parse(String(init?.body)))
      return { data: commuteResult }
    })
    renderPage(<LocalCommutePage />, '/commute')

    const button = screen.getByRole('button', { name: 'Find Route' })
    expect(button).toBeDisabled()
    expect(screen.queryByRole('heading', { name: 'Suggested Route' })).not.toBeInTheDocument()

    await within(screen.getByRole('combobox', { name: 'From' })).findByRole('option', { name: magellanSummary.name })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'From' }), magellanSummary.id)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'To' }), basilicaDetail.id)
    await userEvent.click(button)

    const result = await screen.findByRole('region', { name: 'Suggested Route' })
    expect(submit).toHaveBeenCalledExactlyOnceWith('POST', {
      origin: { latitude: magellanSummary.latitude, longitude: magellanSummary.longitude },
      destinationLandmarkId: basilicaDetail.id,
    })
    expect(within(result).getByText('16 min')).toBeInTheDocument()
    expect(within(result).getByText('Unavailable')).toBeInTheDocument()
    expect(within(result).getByText('400 m')).toBeInTheDocument()
    expect(within(result).getByText('Walk north on Osmeña Boulevard')).toBeInTheDocument()
    expect(within(result).getByText('Colon → Basilica')).toBeInTheDocument()
    expect(within(result).getByText(/Cebu Transit/)).toBeInTheDocument()
    expect(within(result).getByText('Google Maps')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Modes of Transport' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Daily Tips' })).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'To' }), magellanSummary.id)
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a different landmark')
    expect(button).toBeDisabled()
    expect(result).not.toBeInTheDocument()
  })

  it('requests current coordinates on submit and shows when no transit routes are available', async () => {
    const locate = vi.fn((onSuccess: PositionCallback) => {
      onSuccess({ coords: { latitude: 10.3181, longitude: 123.9051 } } as GeolocationPosition)
    })
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { geolocation: { getCurrentPosition: locate } }))
    try {
      const submit = vi.fn()
      mockFetch((url, init) => {
        if (url.pathname === '/v1/landmarks') return { data: [basilicaDetail] }
        expect(url.pathname).toBe('/v1/commute')
        submit(JSON.parse(String(init?.body)))
        return { data: { ...commuteResult, status: 'no_routes', routes: [] } }
      })
      renderPage(<LocalCommutePage />, '/commute')
      await within(screen.getByRole('combobox', { name: 'To' })).findByRole('option', { name: basilicaDetail.name })
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'To' }), basilicaDetail.id)
      expect(locate).not.toHaveBeenCalled()
      await userEvent.click(screen.getByRole('button', { name: 'Find Route' }))

      expect(await screen.findByText('No transit routes were found for this trip.')).toBeInTheDocument()
      expect(submit).toHaveBeenCalledExactlyOnceWith({
        origin: { latitude: 10.3181, longitude: 123.9051 },
        destinationLandmarkId: basilicaDetail.id,
      })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('shows a transit error and allows retry when the provider rejects the request', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input))
      if (url.pathname === '/v1/landmarks') return Response.json({ data: [magellanSummary, basilicaDetail] })
      expect(url.pathname).toBe('/v1/commute')
      return Response.json({ error: { code: 'commute_provider_error' } }, { status: 502 })
    })
    renderPage(<LocalCommutePage />, '/commute')
    await within(screen.getByRole('combobox', { name: 'From' })).findByRole('option', { name: magellanSummary.name })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'From' }), magellanSummary.id)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'To' }), basilicaDetail.id)
    const button = screen.getByRole('button', { name: 'Find Route' })
    await userEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('Transit directions are temporarily unavailable')
    expect(button).toBeEnabled()
    expect(screen.queryByRole('heading', { name: 'Suggested Route' })).not.toBeInTheDocument()
  })

  it('navigates from Explore map Local Commute pill to /commute', async () => {
    writeJson('preferences', { onboarded: true, language: 'en' })
    mockFetch(() => ({ data: [magellanSummary] }))
    renderRoutes(routes, '/')

    const mapRegion = await screen.findByRole('region', { name: 'Explore map' })
    const commuteLink = within(mapRegion).getByRole('link', { name: 'Local Commute' })
    expect(commuteLink).toHaveAttribute('href', '/commute')

    await userEvent.click(commuteLink)
    expect(await screen.findByRole('heading', { name: 'Local Commute', level: 1 })).toBeInTheDocument()
  })

  it('navigates from Landmark Details Commute badge to /commute with the landmark prefilled', async () => {
    writeJson('preferences', { onboarded: true, language: 'en' })
    mockFetch((url) => ({ data: url.pathname === '/v1/landmarks' ? [basilicaDetail] : basilicaDetail }))
    renderRoutes(routes, '/landmarks/basilica-santo-nino')

    expect(await screen.findByRole('heading', { name: basilicaDetail.name, level: 1 })).toBeInTheDocument()
    const commuteBadge = screen.getByRole('link', { name: 'Commute' })
    expect(commuteBadge).toHaveAttribute('href', '/commute')

    await userEvent.click(commuteBadge)
    expect(await screen.findByRole('heading', { name: 'Local Commute', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'To' })).toHaveValue(basilicaDetail.id)
  })

  it('renders in Cebuano when Cebuano is the saved language', async () => {
    writeJson('preferences', { onboarded: true, language: 'ceb' })
    mockFetch(() => ({ data: [magellanSummary] }))
    renderRoutes(routes, '/commute')

    expect(await screen.findByRole('heading', { name: 'Lokal nga Sakay', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pangitaa ang Ruta' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mga Sakyanan' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Adlaw-adlaw nga Pahimangno' })).toBeInTheDocument()
  })
})
