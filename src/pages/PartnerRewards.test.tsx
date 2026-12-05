import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PartnerByQr, Redemption } from '@/api/types'
import { writeJson } from '@/lib/storage'
import { mockFetch, renderRoutes } from '@/test/render'
import PartnerQrScanPage from './PartnerQrScanPage'
import PartnerRedeemPage from './PartnerRedeemPage'

const demoPartner: PartnerByQr = {
  partner: {
    id: 'sugbo-kapehan',
    name: 'Sugbo Kapehan (Demo Partner)',
    category: 'cafe',
    description: 'Local Cebu coffee shop near Magellan’s Cross.',
    address: 'P. Burgos St., Downtown Cebu',
    latitude: 10.2937,
    longitude: 123.902,
    logoUrl: null,
    maxRedeemDistanceMeters: 200,
  },
  offers: [
    {
      id: 'offer-drink',
      partnerId: 'sugbo-kapehan',
      title: '10% off a drink',
      description: 'Valid on any iced or hot coffee.',
      xpCost: 300,
      discountType: 'percent',
      discountValue: 10,
    },
    {
      id: 'offer-meal',
      partnerId: 'sugbo-kapehan',
      title: '₱50 off a meal',
      description: 'Valid on rice bowls and pastries.',
      xpCost: 500,
      discountType: 'fixed',
      discountValue: 50,
    },
  ],
  xpBalance: 450,
  redeemedTodayOfferIds: [],
}

function signIn() {
  writeJson('dev-user', { id: 'local-dev-user', email: null, displayName: 'Dev Traveler' })
}

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('PartnerQrScanPage', () => {
  it('validates and submits a manually entered store code to /partner/:qrToken', async () => {
    mockFetch((url) => {
      if (url.pathname.endsWith('/partners/by-qr/Jh6K3TSQebJOJy5W')) return { data: demoPartner }
      return { data: [] }
    })

    renderRoutes(
      [
        { path: '/mastery/redeem', element: <PartnerQrScanPage /> },
        { path: '/partner/:qrToken', element: <PartnerRedeemPage /> },
      ],
      '/mastery/redeem',
    )

    // In jsdom navigator.mediaDevices is absent, so manual entry form is shown directly.
    const input = screen.getByLabelText(/Enter store code or QR link/i)
    await userEvent.type(input, 'bad')
    await userEvent.click(screen.getByRole('button', { name: 'Find store' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/valid partner store code/i)

    await userEvent.clear(input)
    await userEvent.type(input, 'https://laagtabai.vercel.app/partner/Jh6K3TSQebJOJy5W')
    await userEvent.click(screen.getByRole('button', { name: 'Find store' }))

    expect(await screen.findByRole('heading', { name: 'Sugbo Kapehan (Demo Partner)' })).toBeInTheDocument()
  })
})

describe('PartnerRedeemPage', () => {
  it('redeems an affordable offer with idempotencyKey and displays the 6-character voucher', async () => {
    signIn()
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (ok: PositionCallback) =>
          ok({ coords: { latitude: 10.2937, longitude: 123.902 } } as GeolocationPosition),
      },
    })

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString()
    const voucher: Redemption = {
      id: 'red-1',
      userId: 'local-dev-user',
      partnerId: 'sugbo-kapehan',
      offerId: 'offer-drink',
      xpSpent: 300,
      code: 'LTB849',
      createdAt: new Date().toISOString(),
      expiresAt,
      active: true,
      partner: { id: 'sugbo-kapehan', name: 'Sugbo Kapehan (Demo Partner)', address: 'P. Burgos St., Downtown Cebu' },
      offer: { id: 'offer-drink', title: '10% off a drink', discountType: 'percent', discountValue: 10 },
    }

    const sentBodies: Record<string, unknown>[] = []
    mockFetch((url, init) => {
      if (url.pathname.endsWith('/partners/by-qr/Jh6K3TSQebJOJy5W')) return { data: demoPartner }
      if (url.pathname.endsWith('/me/redemptions')) return { data: [] }
      if (url.pathname.endsWith('/redemptions') && init?.method === 'POST') {
        sentBodies.push(JSON.parse(String(init.body)) as Record<string, unknown>)
        return { data: { redemption: voucher, xpBalance: 150 } }
      }
      return { data: [] }
    })

    renderRoutes([{ path: '/partner/:qrToken', element: <PartnerRedeemPage /> }], '/partner/Jh6K3TSQebJOJy5W')

    expect(await screen.findByText('Sugbo Kapehan (Demo Partner)')).toBeInTheDocument()
    expect(screen.getByText('450 XP available')).toBeInTheDocument()
    // 500 XP offer exceeds 450 XP balance, so it shows shortage and is disabled.
    expect(screen.getByText('Needs 50 more XP')).toBeInTheDocument()

    const claimBtn = screen.getByRole('button', { name: /Convert 300 XP & Claim 10% off a drink/i })
    await userEvent.click(claimBtn)

    expect(await screen.findByText('LTB849')).toBeInTheDocument()
    expect(screen.getByText('150 XP available')).toBeInTheDocument()
    await waitFor(() => expect(sentBodies).toHaveLength(1))
    expect(sentBodies[0]).toMatchObject({
      qrToken: 'Jh6K3TSQebJOJy5W',
      offerId: 'offer-drink',
      lat: 10.2937,
      lng: 123.902,
    })
    expect(typeof sentBodies[0].idempotencyKey).toBe('string')
  })

  it('shows distance details when the API returns 403 too_far', async () => {
    signIn()
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (ok: PositionCallback) =>
          ok({ coords: { latitude: 10.35, longitude: 123.91 } } as GeolocationPosition),
      },
    })

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
      if (url.pathname.endsWith('/partners/by-qr/Jh6K3TSQebJOJy5W')) {
        return new Response(JSON.stringify({ data: demoPartner }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.pathname.endsWith('/redemptions') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            error: {
              code: 'too_far',
              message: 'Too far from partner',
              details: { distanceMeters: 420, maxDistanceMeters: 200 },
            },
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })

    renderRoutes([{ path: '/partner/:qrToken', element: <PartnerRedeemPage /> }], '/partner/Jh6K3TSQebJOJy5W')

    const claimBtn = await screen.findByRole('button', { name: /Convert 300 XP & Claim 10% off a drink/i })
    await userEvent.click(claimBtn)

    expect(await screen.findByRole('alert')).toHaveTextContent(/420 m away.*200 m/i)
  })

  it('shows a helpful store-not-found screen on 404 QR codes', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'not_found', message: 'Unknown QR token' } }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    renderRoutes([{ path: '/partner/:qrToken', element: <PartnerRedeemPage /> }], '/partner/unknownToken99')

    expect(await screen.findByRole('heading', { name: 'Partner store not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Scan another QR' })).toHaveAttribute('href', '/mastery/redeem')
  })
})
