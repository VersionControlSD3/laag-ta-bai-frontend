import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Landmark, LandmarkSummary } from '@/api/types'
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

describe('LocalCommutePage', () => {
  it('renders route finder, suggested route, transport modes, and daily tips, and updates destination on Find Route', async () => {
    renderPage(<LocalCommutePage />, '/commute')

    expect(screen.getByRole('heading', { name: 'Local Commute', level: 1 })).toBeInTheDocument()

    // Route Finder defaults
    const fromInput = screen.getByRole('textbox', { name: /From/i })
    const toInput = screen.getByRole('textbox', { name: /To/i })
    expect(fromInput).toHaveValue('Dumlog, Talisay City')
    expect(toInput).toHaveValue("Magellan's Cross")

    // Suggested Route stats & steps
    const suggestedSection = screen.getByRole('region', { name: 'Suggested Route' })
    expect(within(suggestedSection).getByText('45 min')).toBeInTheDocument()
    expect(within(suggestedSection).getByText('₱25.00')).toBeInTheDocument()
    expect(within(suggestedSection).getByText('650 m')).toBeInTheDocument()
    expect(within(suggestedSection).getByRole('heading', { name: 'Walk to the highway' })).toBeInTheDocument()
    expect(within(suggestedSection).getByRole('heading', { name: 'Ride a jeepney to Colon' })).toBeInTheDocument()
    expect(within(suggestedSection).getByRole('heading', { name: "Walk to Magellan's Cross" })).toBeInTheDocument()

    // Modes of Transport
    const modesSection = screen.getByRole('region', { name: 'Modes of Transport' })
    expect(within(modesSection).getByText('Best for this trip')).toBeInTheDocument()
    expect(within(modesSection).getByRole('heading', { name: 'Jeepney' })).toBeInTheDocument()
    expect(within(modesSection).getByRole('heading', { name: 'Tricycle' })).toBeInTheDocument()
    expect(within(modesSection).getByRole('heading', { name: 'E-Bike / E-Trike' })).toBeInTheDocument()
    expect(within(modesSection).getByRole('heading', { name: 'Taxi / Grab' })).toBeInTheDocument()

    // Daily Tips
    const tipsSection = screen.getByRole('region', { name: 'Daily Tips' })
    expect(within(tipsSection).getByRole('heading', { name: '"Barya"' })).toBeInTheDocument()
    expect(within(tipsSection).getByRole('heading', { name: '"Lugar lang!"' })).toBeInTheDocument()
    expect(within(tipsSection).getByRole('heading', { name: '"Pila plete?"' })).toBeInTheDocument()

    // Update destination via Find Route
    await userEvent.clear(toInput)
    await userEvent.type(toInput, 'Fort San Pedro')
    await userEvent.click(screen.getByRole('button', { name: 'Find Route' }))

    expect(within(suggestedSection).getByRole('heading', { name: 'Walk to Fort San Pedro' })).toBeInTheDocument()
  })

  it('navigates from Explore Local Commute button to /commute', async () => {
    writeJson('preferences', { onboarded: true, language: 'en' })
    mockFetch(() => ({ data: [magellanSummary] }))
    renderRoutes(routes, '/')

    const mapRegion = await screen.findByRole('region', { name: 'Explore map' })
    const commuteLink = within(mapRegion).getByRole('link', { name: 'Local Commute' })
    expect(commuteLink).toHaveAttribute('href', '/commute')
    expect(commuteLink).toHaveAccessibleDescription('Jeepney, bus & transit routes across Cebu')

    await userEvent.click(commuteLink)
    expect(await screen.findByRole('heading', { name: 'Local Commute', level: 1 })).toBeInTheDocument()
  })

  it('navigates from Landmark Details Commute badge to /commute with the landmark prefilled', async () => {
    writeJson('preferences', { onboarded: true, language: 'en' })
    mockFetch(() => ({ data: basilicaDetail }))
    renderRoutes(routes, '/landmarks/basilica-santo-nino')

    expect(await screen.findByRole('heading', { name: basilicaDetail.name, level: 1 })).toBeInTheDocument()
    const commuteBadge = screen.getByRole('link', { name: 'Commute' })
    expect(commuteBadge).toHaveAttribute('href', '/commute')

    await userEvent.click(commuteBadge)
    expect(await screen.findByRole('heading', { name: 'Local Commute', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /To/i })).toHaveValue(basilicaDetail.name)
    expect(screen.getByRole('heading', { name: `Walk to ${basilicaDetail.name}` })).toBeInTheDocument()
  })

  it('renders in Cebuano when Cebuano is the saved language', async () => {
    writeJson('preferences', { onboarded: true, language: 'ceb' })
    renderRoutes(routes, '/commute')

    expect(await screen.findByRole('heading', { name: 'Lokal nga Sakay', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Gisugyot nga Ruta' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mga Sakyanan' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Adlaw-adlaw nga Pahimangno' })).toBeInTheDocument()
  })
})
