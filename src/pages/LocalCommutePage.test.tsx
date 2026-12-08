import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CommuteResult, CommuteRoute, Landmark, LandmarkSummary } from '@/api/types'
import { writeJson } from '@/lib/storage'
import { routes } from '@/routes'
import { mockFetch, renderPage, renderRoutes } from '@/test/render'
import LocalCommutePage from './LocalCommutePage'

const magellan: LandmarkSummary = {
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

const taoist: LandmarkSummary = {
  ...magellan,
  id: 'taoist-temple',
  name: 'Cebu Taoist Temple',
  latitude: 10.3417,
  longitude: 123.8892,
}

const basilica: Landmark = {
  ...magellan,
  id: 'basilica-santo-nino',
  name: 'Basílica Minore del Santo Niño',
  category: 'church',
  latitude: 10.2943,
  longitude: 123.9021,
  story: {
    about: 'Founded in 1565 by Fray Andrés de Urdaneta.',
    significance: 'Spiritual heart of Cebuano devotion.',
    architecture: 'Built in earthquake-baroque style.',
    trivia: 'The wooden Santo Niño statue survived the 1565 fire.',
  },
}

const walk = (distanceMeters: number, durationSeconds: number) => ({
  travelMode: 'WALK',
  instruction: 'Head south',
  distanceMeters,
  durationSeconds,
  transit: null,
})

const jeepneyRoute: CommuteRoute = {
  distanceMeters: 6200,
  durationSeconds: 2460,
  encodedPolyline: null,
  fareText: 'PHP 13.00',
  steps: [
    walk(120, 90),
    walk(130, 150),
    {
      travelMode: 'TRANSIT',
      instruction: null,
      distanceMeters: 5600,
      durationSeconds: 1800,
      transit: {
        lineName: 'Lahug - Carbon',
        lineCode: '04L',
        vehicleType: 'SHARE_TAXI',
        headsign: 'Carbon',
        departureStop: 'JY Square',
        arrivalStop: 'Colon',
        departureTime: null,
        arrivalTime: null,
        stopCount: 12,
        agencies: [{ name: 'Cebu Jeepney Operators', uri: 'https://example.test/operators' }],
      },
    },
    walk(350, 420),
  ],
}

const busRoute: CommuteRoute = {
  ...jeepneyRoute,
  durationSeconds: 3900,
  fareText: null,
  steps: [
    walk(500, 400),
    {
      ...jeepneyRoute.steps[2],
      transit: { ...jeepneyRoute.steps[2].transit!, lineCode: '21B', vehicleType: 'BUS', agencies: [] },
    },
  ],
}

const okResult: CommuteResult = {
  provider: 'google_routes',
  status: 'ok',
  destination: { id: magellan.id, name: magellan.name, latitude: magellan.latitude, longitude: magellan.longitude },
  routes: [jeepneyRoute, busRoute],
}

type Reply = { status?: number; body: unknown }

/** Landmark list plus a scripted `/v1/commute` reply; records the commute request bodies. */
function mockApi(commute: () => Reply = () => ({ body: { data: okResult } })) {
  const commuteBodies: unknown[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input))
    let reply: Reply = { body: { data: [taoist, magellan] } }
    if (url.pathname === '/v1/commute') {
      commuteBodies.push(JSON.parse(String(init?.body)))
      reply = commute()
    }
    return new Response(JSON.stringify(reply.body), {
      status: reply.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  return commuteBodies
}

function mockGeolocation(result: 'granted' | 'denied') {
  vi.stubGlobal('navigator', {
    ...navigator,
    geolocation: {
      getCurrentPosition: (ok: PositionCallback, fail: PositionErrorCallback) =>
        result === 'granted'
          ? ok({ coords: { latitude: 10.33, longitude: 123.9 } } as GeolocationPosition)
          : fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError),
    },
  })
}

afterEach(() => vi.unstubAllGlobals())

async function chooseRoute(from: string, to: string) {
  const toSelect = await screen.findByRole('combobox', { name: 'To' })
  await screen.findAllByRole('option', { name: to })
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'From' }), from)
  await userEvent.selectOptions(toSelect, to)
  await userEvent.click(screen.getByRole('button', { name: 'Find Route' }))
}

describe('LocalCommutePage', () => {
  it('asks the API for transit directions and shows the real route, options and attribution', async () => {
    const bodies = mockApi()
    renderPage(<LocalCommutePage />, '/commute')

    expect(screen.getByRole('heading', { name: 'Local Commute', level: 1 })).toBeInTheDocument()
    expect(screen.getByText(/tap Find Route to see jeepney and bus directions/)).toBeInTheDocument()

    await chooseRoute(taoist.name, magellan.name)

    const section = screen.getByRole('region', { name: 'Suggested Route' })
    expect(await within(section).findByText('41 min')).toBeInTheDocument()
    expect(bodies).toEqual([
      { origin: { latitude: taoist.latitude, longitude: taoist.longitude }, destinationLandmarkId: magellan.id },
    ])
    expect(within(section).getByText(`To ${magellan.name} by public transport`)).toBeInTheDocument()
    expect(within(section).getByText('PHP 13.00')).toBeInTheDocument()
    expect(within(section).getByText('600 m')).toBeInTheDocument()

    // Two walking steps merge into one; the ride names Google's line code and stops.
    const steps = within(section).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(steps).toEqual(['Walk to JY Square', 'Ride the jeepney 04L', `Walk to ${magellan.name}`])
    expect(within(section).getByText('JY Square to Colon · towards Carbon · 12 stops · 30 min')).toBeInTheDocument()
    expect(within(section).getByText('250 m · about 4 min on foot.')).toBeInTheDocument()

    expect(within(section).getByText('Directions by Google')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'Cebu Jeepney Operators' })).toHaveAttribute(
      'href',
      'https://example.test/operators',
    )

    // Alternative: a bus with no fare from Google, which is never shown as free.
    const options = within(section).getByRole('group', { name: 'Route options' })
    expect(within(options).getByRole('button', { name: 'Option 1 · 41 min' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(within(options).getByRole('button', { name: 'Option 2 · 1 hr 5 min' }))
    expect(within(section).getByRole('heading', { name: 'Ride the bus 21B' })).toBeInTheDocument()
    expect(within(section).getByText('Not listed')).toBeInTheDocument()
    expect(within(section).getByText(/Ask the driver or conductor/)).toBeInTheDocument()
  })

  it('starts from the current location only after the explained tap', async () => {
    mockGeolocation('granted')
    const bodies = mockApi()
    renderPage(<LocalCommutePage />, '/commute')

    expect(screen.getByText(/your coordinates are sent to our server and to Google only to find transit directions/)).toBeInTheDocument()
    await chooseRoute('My current location', magellan.name)

    expect(await screen.findByText('41 min')).toBeInTheDocument()
    expect(bodies).toEqual([{ origin: { latitude: 10.33, longitude: 123.9 }, destinationLandmarkId: magellan.id }])
  })

  it('suggests starting from a landmark when location is denied', async () => {
    mockGeolocation('denied')
    const bodies = mockApi()
    renderPage(<LocalCommutePage />, '/commute')

    await chooseRoute('My current location', magellan.name)

    expect(await screen.findByRole('alert')).toHaveTextContent(/Location is off.*start from a landmark instead/)
    expect(bodies).toEqual([])
  })

  it('validates the destination and the start before searching', async () => {
    const bodies = mockApi()
    renderPage(<LocalCommutePage />, '/commute')
    await screen.findAllByRole('option', { name: magellan.name })

    await userEvent.click(screen.getByRole('button', { name: 'Find Route' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose the landmark you want to go to.')

    await chooseRoute(magellan.name, magellan.name)
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a starting point that is different from your destination.')
    expect(bodies).toEqual([])
  })

  it('says so when Google has no transit route', async () => {
    mockApi(() => ({ body: { data: { ...okResult, status: 'no_routes', routes: [] } } }))
    renderPage(<LocalCommutePage />, '/commute')

    await chooseRoute(taoist.name, magellan.name)

    expect(await screen.findByText('No public transport route found')).toBeInTheDocument()
    expect(screen.queryByText('Travel Time')).not.toBeInTheDocument()
  })

  it('explains a provider failure and lets the traveler retry', async () => {
    let calls = 0
    const bodies = mockApi(() =>
      ++calls <= 2
        ? {
            status: 502,
            body: { error: { code: 'commute_provider_error', message: 'The transit provider is unavailable.' } },
          }
        : { body: { data: okResult } },
    )
    renderPage(<LocalCommutePage />, '/commute')

    await chooseRoute(taoist.name, magellan.name)

    expect(await screen.findByText('Transit directions are unavailable right now. Please try again later.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('41 min')).toBeInTheDocument()
    expect(bodies).toHaveLength(3)
  })

  it('navigates from Explore Local Commute button to /commute', async () => {
    writeJson('preferences', { onboarded: true, language: 'en' })
    mockFetch(() => ({ data: [magellan] }))
    renderRoutes(routes, '/')

    const mapRegion = await screen.findByRole('region', { name: 'Explore map' })
    expect(within(mapRegion).queryByRole('link', { name: 'Local Commute' })).not.toBeInTheDocument()
    const commuteLink = screen.getByRole('link', { name: 'Local Commute' })
    expect(commuteLink).toHaveAttribute('href', '/commute')
    expect(commuteLink).toHaveAccessibleDescription('Jeepney, bus & transit routes across Cebu')

    await userEvent.click(commuteLink)
    expect(await screen.findByRole('heading', { name: 'Local Commute', level: 1 })).toBeInTheDocument()
  })

  it('opens from Landmark Details with that landmark as the destination', async () => {
    writeJson('preferences', { onboarded: true, language: 'en' })
    mockFetch((url) => ({ data: url.pathname === '/v1/landmarks' ? [magellan, basilica] : basilica }))
    renderRoutes(routes, '/landmarks/basilica-santo-nino')

    expect(await screen.findByRole('heading', { name: basilica.name, level: 1 })).toBeInTheDocument()
    const commuteBadge = screen.getByRole('link', { name: 'Commute' })
    expect(commuteBadge).toHaveAttribute('href', '/commute')

    await userEvent.click(commuteBadge)
    expect(await screen.findByRole('heading', { name: 'Local Commute', level: 1 })).toBeInTheDocument()
    await screen.findAllByRole('option', { name: basilica.name })
    expect(screen.getByRole('combobox', { name: 'To' })).toHaveValue(basilica.id)
  })

  it('renders in Cebuano when Cebuano is the saved language', async () => {
    writeJson('preferences', { onboarded: true, language: 'ceb' })
    mockFetch(() => ({ data: [magellan] }))
    renderRoutes(routes, '/commute')

    expect(await screen.findByRole('heading', { name: 'Lokal nga Sakay', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Gisugyot nga Ruta' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mga Sakyanan' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Adlaw-adlaw nga Pahimangno' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Padulong sa' })).toBeInTheDocument()
  })
})
