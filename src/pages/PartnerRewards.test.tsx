import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PartnerByQr, Redemption } from '@/api/types'
import { writeJson } from '@/lib/storage'
import { mockFetch, renderRoutes } from '@/test/render'
import { CAMERA_RATIONALE_KEY } from '@/pages/ScanPage'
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

  it('decodes live QR frames via BarcodeDetector, alerts on invalid payloads, and navigates on valid partner QR', async () => {
    writeJson(CAMERA_RATIONALE_KEY, true)
    const stop = vi.fn()
    const track = { stop, addEventListener: vi.fn(), removeEventListener: vi.fn() }
    const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream
    const getUserMedia = vi.fn().mockResolvedValue(stream)

    const detect = vi
      .fn()
      .mockResolvedValueOnce([{ rawValue: 'https://example.com/not-a-partner' }])
      .mockResolvedValueOnce([{ rawValue: 'https://laagtabai.vercel.app/partner/Jh6K3TSQebJOJy5W' }])
    class MockBarcodeDetector {
      detect = detect
    }

    vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia } })
    vi.stubGlobal('BarcodeDetector', MockBarcodeDetector)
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

    const video = await screen.findByLabelText('Live QR camera viewfinder')
    Object.defineProperty(video, 'videoWidth', { value: 640, configurable: true })
    Object.defineProperty(video, 'videoHeight', { value: 480, configurable: true })

    expect(await screen.findByRole('alert', undefined, { timeout: 2000 })).toHaveTextContent(
      /isn't a Laag ta bAI partner store code/i,
    )
    expect(await screen.findByRole('heading', { name: 'Sugbo Kapehan (Demo Partner)' }, { timeout: 2000 })).toBeInTheDocument()
    expect(stop).toHaveBeenCalled()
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
    // Offer is immediately marked redeemed today and disabled without waiting for background refetch.
    expect(screen.getByText('Redeemed today')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /10% off a drink/i })).toBeDisabled()
    expect(screen.getByRole('radio', { name: /10% off a drink/i })).toHaveAttribute('aria-checked', 'false')
    await waitFor(() => expect(sentBodies).toHaveLength(1))
    expect(sentBodies[0]).toMatchObject({
      qrToken: 'Jh6K3TSQebJOJy5W',
      offerId: 'offer-drink',
      lat: 10.2937,
      lng: 123.902,
    })
    expect(typeof sentBodies[0].idempotencyKey).toBe('string')
  })

  it('never marks disabled offers aria-checked="true" when none are redeemable', async () => {
    signIn()
    mockFetch((url) => {
      if (url.pathname.endsWith('/partners/by-qr/Jh6K3TSQebJOJy5W')) {
        return { data: { ...demoPartner, xpBalance: 50, redeemedTodayOfferIds: ['offer-drink'] } }
      }
      return { data: [] }
    })

    renderRoutes([{ path: '/partner/:qrToken', element: <PartnerRedeemPage /> }], '/partner/Jh6K3TSQebJOJy5W')

    const radios = await screen.findAllByRole('radio')
    expect(radios).toHaveLength(2)
    for (const radio of radios) {
      expect(radio).toBeDisabled()
      expect(radio).toHaveAttribute('aria-checked', 'false')
    }
  })

  it('surfaces geolocation errors and reflects locating state when GPS is denied or pending', async () => {
    signIn()
    let failGeo: PositionErrorCallback | undefined
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) => {
          failGeo = err
        },
      },
    })

    mockFetch((url) => {
      if (url.pathname.endsWith('/partners/by-qr/Jh6K3TSQebJOJy5W')) return { data: demoPartner }
      return { data: [] }
    })

    renderRoutes([{ path: '/partner/:qrToken', element: <PartnerRedeemPage /> }], '/partner/Jh6K3TSQebJOJy5W')

    const claimBtn = await screen.findByRole('button', { name: /Convert 300 XP & Claim 10% off a drink/i })
    await userEvent.click(claimBtn)

    // While locating, Claim button disables and shows locating copy.
    expect(claimBtn).toBeDisabled()
    expect(claimBtn).toHaveTextContent(/Checking location/i)

    // When denied, the localized error alert appears instead of failing silently.
    failGeo?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError)
    expect(await screen.findByRole('alert')).toHaveTextContent('Location permission was denied.')
  })

  it('resets voucher and balance state when navigating directly from one partner QR token to another', async () => {
    signIn()
    const partnerB: PartnerByQr = {
      partner: {
        id: 'cebu-lechon-house',
        name: 'Cebu Lechon House',
        category: 'restaurant',
        description: 'Classic Cebu lechon.',
        address: 'Carcar Road, Cebu',
        latitude: 10.31,
        longitude: 123.89,
        logoUrl: null,
        maxRedeemDistanceMeters: null,
      },
      offers: [
        {
          id: 'offer-lechon',
          partnerId: 'cebu-lechon-house',
          title: '15% off platter',
          description: 'Dine-in only.',
          xpCost: 200,
          discountType: 'percent',
          discountValue: 15,
        },
      ],
      xpBalance: 600,
      redeemedTodayOfferIds: [],
    }

    const voucherA: Redemption = {
      id: 'red-a',
      userId: 'local-dev-user',
      partnerId: 'sugbo-kapehan',
      offerId: 'offer-drink',
      xpSpent: 300,
      code: 'AAA111',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      active: true,
      partner: { id: 'sugbo-kapehan', name: 'Sugbo Kapehan (Demo Partner)', address: 'P. Burgos St.' },
      offer: { id: 'offer-drink', title: '10% off a drink', discountType: 'percent', discountValue: 10 },
    }

    mockFetch((url, init) => {
      if (url.pathname.endsWith('/partners/by-qr/tokenA')) {
        return { data: { ...demoPartner, partner: { ...demoPartner.partner, maxRedeemDistanceMeters: null } } }
      }
      if (url.pathname.endsWith('/partners/by-qr/tokenB')) return { data: partnerB }
      if (url.pathname.endsWith('/redemptions') && init?.method === 'POST') {
        return { data: { redemption: voucherA, xpBalance: 150 } }
      }
      return { data: [] }
    })

    renderRoutes(
      [
        {
          path: '/partner/:qrToken',
          element: (
            <div>
              <Link to="/partner/tokenB">Switch to Partner B</Link>
              <PartnerRedeemPage />
            </div>
          ),
        },
      ],
      '/partner/tokenA',
    )

    await userEvent.click(await screen.findByRole('button', { name: /Convert 300 XP & Claim 10% off a drink/i }))
    expect(await screen.findByText('AAA111')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Switch to Partner B' }))
    expect(await screen.findByRole('heading', { name: 'Cebu Lechon House' })).toBeInTheDocument()
    expect(screen.getByText('600 XP available')).toBeInTheDocument()
    expect(screen.queryByText('AAA111')).not.toBeInTheDocument()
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
