import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Landmark, LandmarkSummary, ScanResult } from '@/api/types'
import { writeJson } from '@/lib/storage'
import { mockFetch, renderPage, renderRoutes } from '@/test/render'
import LandmarkPage from './LandmarkPage'
import ScanPage, { CAMERA_RATIONALE_KEY } from './ScanPage'

function createMockStream() {
  const stop = vi.fn()
  const listeners: Record<string, () => void> = {}
  const track = {
    stop,
    addEventListener: vi.fn((event: string, cb: () => void) => {
      listeners[event] = cb
    }),
    removeEventListener: vi.fn(),
  }
  const stream = {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  } as unknown as MediaStream
  return { stream, stop, listeners }
}

function stubMediaDevices(getUserMedia: ReturnType<typeof vi.fn>) {
  vi.stubGlobal('navigator', {
    ...navigator,
    mediaDevices: { getUserMedia },
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ScanPage', () => {
  it('shows the camera rationale first, then starts the rear live camera, mirrors front camera, and stops tracks on unmount', async () => {
    const rear = createMockStream()
    const front = createMockStream()
    const getUserMedia = vi.fn().mockResolvedValueOnce(rear.stream).mockResolvedValueOnce(front.stream)
    stubMediaDevices(getUserMedia)
    mockFetch(() => ({ data: [] }))

    const { unmount } = renderPage(<ScanPage />, '/scan')

    // Does not call getUserMedia before the user taps Start camera.
    expect(screen.getByText(/Allow camera access to frame Cebu landmarks/i)).toBeInTheDocument()
    expect(getUserMedia).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Start camera' }))

    expect(await screen.findByText('Live Camera')).toBeInTheDocument()
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    })
    const video = screen.getByLabelText('Live camera viewfinder')
    expect(video).not.toHaveClass('-scale-x-100')

    await userEvent.click(screen.getByRole('button', { name: 'Switch camera' }))
    await waitFor(() =>
      expect(getUserMedia).toHaveBeenNthCalledWith(2, {
        video: { facingMode: { ideal: 'user' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      }),
    )
    expect(video).toHaveClass('-scale-x-100')
    expect(rear.stop).toHaveBeenCalledTimes(1)

    unmount()
    expect(front.stop).toHaveBeenCalledTimes(1)
  })

  it('falls back to generic video constraints on OverconstrainedError and handles mid-session track ended', async () => {
    writeJson(CAMERA_RATIONALE_KEY, true)
    const fallback = createMockStream()
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('Constraints not satisfied', 'OverconstrainedError'))
      .mockResolvedValueOnce(fallback.stream)
    stubMediaDevices(getUserMedia)
    mockFetch(() => ({ data: [] }))

    renderPage(<ScanPage />, '/scan')

    expect(await screen.findByText('Live Camera')).toBeInTheDocument()
    expect(getUserMedia).toHaveBeenNthCalledWith(2, { video: true, audio: false })

    act(() => fallback.listeners.ended?.())
    expect(
      await screen.findByText('Built-in camera unavailable — upload a photo or pick a Cebu spot below.'),
    ).toBeInTheDocument()
  })

  it('does not retry getUserMedia when camera permission is denied (NotAllowedError) and falls back to native capture', async () => {
    writeJson(CAMERA_RATIONALE_KEY, true)
    const getUserMedia = vi.fn().mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'))
    stubMediaDevices(getUserMedia)
    mockFetch(() => ({ data: [] }))

    renderPage(<ScanPage />, '/scan')

    expect(
      await screen.findByText('Built-in camera unavailable — upload a photo or pick a Cebu spot below.'),
    ).toBeInTheDocument()
    expect(getUserMedia).toHaveBeenCalledTimes(1)

    const cameraInput = screen.getByTestId('camera-input') as HTMLInputElement
    const clickSpy = vi.spyOn(cameraInput, 'click')
    await userEvent.click(screen.getByRole('button', { name: 'Take photo' }))
    expect(clickSpy).toHaveBeenCalledTimes(1)
  })

  it('falls back to native camera input when live video resolution is below 480px (e.g. 320x240)', async () => {
    writeJson(CAMERA_RATIONALE_KEY, true)
    const stream = createMockStream()
    const getUserMedia = vi.fn().mockResolvedValue(stream.stream)
    stubMediaDevices(getUserMedia)
    mockFetch(() => ({ data: [] }))

    renderPage(<ScanPage />, '/scan')
    expect(await screen.findByText('Live Camera')).toBeInTheDocument()

    const video = screen.getByLabelText('Live camera viewfinder')
    Object.defineProperty(video, 'videoWidth', { value: 320, configurable: true })
    Object.defineProperty(video, 'videoHeight', { value: 240, configurable: true })

    const cameraInput = screen.getByTestId('camera-input') as HTMLInputElement
    const clickSpy = vi.spyOn(cameraInput, 'click')
    await userEvent.click(screen.getByRole('button', { name: 'Take photo' }))

    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('accepts a 1024x509 gallery upload and rejects a small 256x256 photo below 480px', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-upload')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const scans = mockScanApi([
      { ...base, status: 'unrecognized', candidateSource: 'popular', inCebu: true, candidates: [temple] },
    ])

    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 1024, height: 509, close: vi.fn() }))
    renderPage(<ScanPage />, '/scan')

    await upload()
    expect(await screen.findByAltText('Your photo')).toBeInTheDocument()
    expect(scans).toHaveLength(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 256, height: 256, close: vi.fn() }))
    await upload()
    expect(await screen.findByRole('alert')).toHaveTextContent('The photo is too small (minimum 480×480).')
    expect(scans).toHaveLength(1)
  })

  it('captures a live video frame at or above the minimum size on Take photo and returns to Live camera in one tap', async () => {
    writeJson(CAMERA_RATIONALE_KEY, true)
    const first = createMockStream()
    const second = createMockStream()
    const getUserMedia = vi.fn().mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream)
    stubMediaDevices(getUserMedia)
    mockFetch((url) => {
      if (url.pathname.includes('/scan')) {
        return { data: { status: 'unrecognized', confidence: 0.1, landmark: null, candidates: [] } }
      }
      return { data: [] }
    })

    // Mock createImageBitmap (valid 1280x720) and URL object methods
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 1280, height: 720, close: vi.fn() }))
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-capture')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    // Mock canvas 2d context & toBlob
    const drawImage = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
      cb(new Blob(['jpeg-bytes'], { type: 'image/jpeg' }))
    })

    renderPage(<ScanPage />, '/scan')
    expect(await screen.findByText('Live Camera')).toBeInTheDocument()
    // While actively framing in live camera before scanning, the white bottom sheet is hidden.
    expect(screen.queryByRole('heading', { name: 'AI Overview' })).not.toBeInTheDocument()

    const video = screen.getByLabelText('Live camera viewfinder')
    Object.defineProperty(video, 'videoWidth', { value: 1280, configurable: true })
    Object.defineProperty(video, 'videoHeight', { value: 720, configurable: true })

    const cameraInput = screen.getByTestId('camera-input') as HTMLInputElement
    const nativeCameraSpy = vi.spyOn(cameraInput, 'click')

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))

    expect(await screen.findByAltText('Your photo')).toBeInTheDocument()
    expect(drawImage).toHaveBeenCalledTimes(1)
    expect(first.stop).toHaveBeenCalledTimes(1)
    // Post-scan results sheet reveals after scan finishes with unrecognized status.
    expect(await screen.findByText(/couldn't recognize this landmark/i)).toBeInTheDocument()

    // Primary CTA switches to "Take another photo" and reopens the built-in live camera without triggering native OS camera input.
    await userEvent.click(screen.getByRole('button', { name: 'Take another photo' }))
    expect(nativeCameraSpy).not.toHaveBeenCalled()
    expect(await screen.findByText('Live Camera')).toBeInTheDocument()
    expect(screen.queryByText(/couldn't recognize this landmark/i)).not.toBeInTheDocument()
    expect(getUserMedia).toHaveBeenCalledTimes(2)
  })

  it('captures a 640x480 live video frame in-app without falling back to the native camera picker', async () => {
    writeJson(CAMERA_RATIONALE_KEY, true)
    const stream = createMockStream()
    const getUserMedia = vi.fn().mockResolvedValue(stream.stream)
    stubMediaDevices(getUserMedia)
    const scans = mockScanApi([
      { ...base, status: 'unrecognized', candidateSource: 'popular', inCebu: true, candidates: [temple] },
    ])

    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 640, height: 480, close: vi.fn() }))
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-vga-capture')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const drawImage = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
      cb(new Blob(['jpeg-bytes'], { type: 'image/jpeg' }))
    })

    renderPage(<ScanPage />, '/scan')
    expect(await screen.findByText('Live Camera')).toBeInTheDocument()

    const video = screen.getByLabelText('Live camera viewfinder')
    Object.defineProperty(video, 'videoWidth', { value: 640, configurable: true })
    Object.defineProperty(video, 'videoHeight', { value: 480, configurable: true })

    const cameraInput = screen.getByTestId('camera-input') as HTMLInputElement
    const nativeCameraSpy = vi.spyOn(cameraInput, 'click')

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))

    expect(await screen.findByAltText('Your photo')).toBeInTheDocument()
    expect(drawImage).toHaveBeenCalledTimes(1)
    expect(nativeCameraSpy).not.toHaveBeenCalled()
    expect(scans).toHaveLength(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

// Geofencing & image-related fallback alternatives (ClickUp #54).
const summary = (id: string, name: string, extra: Partial<LandmarkSummary> = {}): LandmarkSummary => ({
  id,
  name,
  category: 'church',
  district: 'Cebu City',
  latitude: 10.29,
  longitude: 123.9,
  imageUrl: null,
  admissionFee: 0,
  rating: 4.7,
  visitCount: 10,
  estimatedVisitMinutes: 30,
  visitingHours: 'Open daily',
  ...extra,
})
const magellan = summary('magellans-cross', "Magellan's Cross", { distanceMeters: 85 })
const basilica = summary('basilica-santo-nino', 'Basilica Minore del Santo Niño', { distanceMeters: 140 })
const temple = summary('taoist-temple', 'Cebu Taoist Temple', { category: 'temple' })
const fort = summary('fort-san-pedro', 'Fort San Pedro', { category: 'fort' })

const base = { confidence: 0.2, landmark: null, progress: null, geofenceVerified: false } as const

function stubUpload() {
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 1280, height: 720, close: vi.fn() }))
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-upload')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
}

/** Mocks the API: each scan returns the next result; records whether GPS was sent. */
function mockScanApi(results: ScanResult[], landmark?: Landmark) {
  const scans: { lat: string | null }[] = []
  mockFetch((url, init) => {
    if (url.pathname.endsWith('/scan')) {
      scans.push({ lat: (init?.body as FormData).get('lat') as string | null })
      return { data: results[Math.min(scans.length - 1, results.length - 1)] }
    }
    if (landmark && url.pathname.endsWith(`/landmarks/${landmark.id}`)) return { data: landmark }
    return { data: [] }
  })
  return scans
}

async function upload() {
  const file = new File(['jpeg-bytes'], 'tops.jpg', { type: 'image/jpeg' })
  await userEvent.upload(screen.getByTestId('gallery-input'), file)
}

describe('ScanPage fallback alternatives', () => {
  it('shows image-related Cebu landmarks, without distances, for an unsupported spot scanned with GPS off', async () => {
    stubUpload()
    mockScanApi([
      {
        ...base,
        status: 'unrecognized',
        candidateSource: 'visual_related',
        inCebu: null,
        detectedHint: 'Scenic mountain overlook',
        candidates: [temple, fort, magellan],
      },
    ])
    renderPage(<ScanPage />, '/scan')
    await upload()

    expect(
      await screen.findByText(/Looks like: “Scenic mountain overlook”\. It's not in our guide yet/),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Related Cebu landmarks' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Read story/ })).toHaveLength(3)
    expect(screen.queryByText(/away/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Are you at one of these places/)).not.toBeInTheDocument()
    // Secondary actions stay below the suggestions.
    expect(screen.getByRole('button', { name: 'Retake photo' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse landmarks instead' })).toHaveAttribute('href', '/')
  })

  it('shows geofenced landmarks first with distance badges', async () => {
    stubUpload()
    mockScanApi([
      { ...base, status: 'low_confidence', candidateSource: 'geofence', inCebu: true, candidates: [magellan, basilica, temple] },
    ])
    renderPage(<ScanPage />, '/scan')
    await upload()

    expect(await screen.findByText("You appear to be right near this landmark — is this what you're viewing?")).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Right where you are' })).toBeInTheDocument()
    // The distance uses a non-breaking space; Testing Library normalises it to a plain space.
    expect(screen.getByText('85 m away')).toBeInTheDocument()
    expect(screen.getByText('140 m away')).toBeInTheDocument()
  })

  it('lists nearby Cebu landmarks by distance', async () => {
    stubUpload()
    mockScanApi([
      {
        ...base,
        status: 'unrecognized',
        candidateSource: 'nearby',
        inCebu: true,
        candidates: [summary('a', 'A', { distanceMeters: 900 }), summary('b', 'B', { distanceMeters: 1500 }), temple],
      },
    ])
    renderPage(<ScanPage />, '/scan')
    await upload()

    expect(await screen.findByText('No exact match — here are Cebu landmarks near you.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Near you' })).toBeInTheDocument()
    expect(screen.getByText('900 m away')).toBeInTheDocument()
  })

  it('says no landmark was found for a non-landmark photo and offers popular spots', async () => {
    stubUpload()
    mockScanApi([
      {
        ...base,
        status: 'unrecognized',
        candidateSource: 'popular',
        inCebu: false,
        detectedHint: 'Plate of food',
        candidates: [{ ...magellan, distanceMeters: 570_000 }, fort, temple],
      },
    ])
    renderPage(<ScanPage />, '/scan')
    await upload()

    expect(await screen.findByText(/This photo shows “Plate of food”, not a landmark/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Popular in Cebu' })).toBeInTheDocument()
    expect(screen.getByText("You're outside Cebu, so distances are hidden.")).toBeInTheDocument()
    // A distance measured from outside Cebu is never shown.
    expect(screen.queryByText(/570/)).not.toBeInTheDocument()
  })

  it('does not ask "Are you at one of these places?" of someone outside Cebu (older API)', async () => {
    stubUpload()
    mockScanApi([{ ...base, status: 'not_nearby', inCebu: false, candidates: [] }])
    renderPage(<ScanPage />, '/scan')
    await upload()

    expect(await screen.findByText(/couldn't recognize this landmark/)).toBeInTheDocument()
    expect(screen.queryByText(/Are you at one of these places/)).not.toBeInTheDocument()
  })

  it('opens a remote match with a remote-scan notice', async () => {
    stubUpload()
    const story = { about: 'About.', significance: 'S.', architecture: 'A.', trivia: 'T.' }
    const landmark: Landmark = { ...temple, story }
    mockScanApi(
      [{ ...base, status: 'identified', confidence: 0.93, landmark, candidates: [], candidateSource: null, inCebu: false }],
      landmark,
    )
    renderRoutes(
      [
        { path: '/scan', element: <ScanPage /> },
        { path: '/landmarks/:id', element: <LandmarkPage /> },
      ],
      '/scan',
    )
    await upload()

    expect(await screen.findByRole('heading', { name: 'Cebu Taoist Temple' })).toBeInTheDocument()
    expect(screen.getByText('Remote scan — visit on-site in Cebu to verify and earn visit XP.')).toBeInTheDocument()
  })

  it('shows no remote notice for an on-site, geofence-verified match', async () => {
    stubUpload()
    const landmark: Landmark = { ...magellan, story: { about: 'A.', significance: 'S.', architecture: 'A.', trivia: 'T.' } }
    mockScanApi(
      [{ ...base, status: 'identified', confidence: 0.95, landmark, candidates: [], geofenceVerified: true, inCebu: true }],
      landmark,
    )
    renderRoutes(
      [
        { path: '/scan', element: <ScanPage /> },
        { path: '/landmarks/:id', element: <LandmarkPage /> },
      ],
      '/scan',
    )
    await upload()

    expect(await screen.findByText('Landmark matched · 95%')).toBeInTheDocument()
    expect(screen.queryByText(/Remote scan/)).not.toBeInTheDocument()
  })

  it('re-checks the same photo with GPS after the traveller shares their location', async () => {
    stubUpload()
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (ok: PositionCallback) =>
          ok({ coords: { latitude: 10.2937, longitude: 123.902 } } as GeolocationPosition),
      },
    })
    const scans = mockScanApi([
      { ...base, status: 'unrecognized', candidateSource: 'visual_related', inCebu: null, candidates: [temple, fort, magellan] },
      { ...base, status: 'unrecognized', candidateSource: 'geofence', inCebu: true, candidates: [magellan, basilica, temple] },
    ])
    renderPage(<ScanPage />, '/scan')
    await upload()

    await userEvent.click(await screen.findByRole('button', { name: 'Share location and check again' }))

    expect(await screen.findByText('85 m away')).toBeInTheDocument()
    expect(scans).toEqual([{ lat: null }, { lat: '10.2937' }])
  })
})
