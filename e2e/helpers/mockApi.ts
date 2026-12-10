import { deflateSync } from 'node:zlib'
import type { Page, Route } from '@playwright/test'
import type { CommuteResult, Landmark, Me, ProfileUpdate, QuestProgress, ScanResult } from '../../src/api/types'

export const MOCK_LANDMARKS: Landmark[] = [
  {
    id: 'magellans-cross',
    name: "Magellan's Cross",
    category: 'monument',
    district: 'Downtown Cebu',
    latitude: 10.2936,
    longitude: 123.902,
    imageUrl: null,
    admissionFee: 0,
    rating: 4.9,
    visitCount: 1420,
    estimatedVisitMinutes: 25,
    visitingHours: '8:00 AM - 6:00 PM',
    distanceMeters: 180,
    story: {
      about: 'Planted by Portuguese and Spanish explorers in April 1521.',
      significance: 'Marks the arrival of Christianity in Cebu and the Philippines.',
      architecture: 'Octagonal stone pavilion housing a hollow tindalo wood cross.',
      trivia: 'Locals believed chips from the original cross held healing powers.',
    },
  },
  {
    id: 'fort-san-pedro',
    name: 'Fort San Pedro',
    category: 'fort',
    district: 'Plaza Independencia',
    latitude: 10.2925,
    longitude: 123.9058,
    imageUrl: null,
    admissionFee: 30,
    rating: 4.7,
    visitCount: 980,
    estimatedVisitMinutes: 50,
    visitingHours: '8:00 AM - 7:00 PM',
    distanceMeters: 520,
    story: {
      about: 'The smallest and oldest triangular bastion fort in the Philippines.',
      significance: 'Served as a military defense structure, rebel stronghold, and museum.',
      architecture: 'Built from coral stone blocks cemented with lime and egg whites.',
      trivia: 'The central courtyard once served as a city zoo and a school.',
    },
  },
  {
    id: 'taoist-temple',
    name: 'Cebu Taoist Temple',
    category: 'temple',
    district: 'Beverly Hills',
    latitude: 10.3417,
    longitude: 123.8892,
    imageUrl: null,
    admissionFee: 0,
    rating: 4.6,
    visitCount: 610,
    estimatedVisitMinutes: 45,
    visitingHours: '9:00 AM - 5:00 PM',
    distanceMeters: 4200,
    story: {
      about: 'A colorful multi-tiered temple overlooking metro Cebu from Beverly Hills.',
      significance: 'Center of worship for Cebu’s Filipino-Chinese Taoist community.',
      architecture: 'Features dragon sculptures, pagodas, and an 81-step entrance stairway.',
      trivia: 'The 81 steps symbolize the 81 chapters of the Tao Te Ching.',
    },
  },
]

export const MOCK_QUESTS: QuestProgress[] = [
  {
    id: 'quest-colonial',
    title: 'Old Cebu Trail',
    description: 'Visit 3 historic Spanish-era heritage landmarks in downtown Cebu.',
    badgeName: 'Colonial Chronicler',
    landmarkIds: ['magellans-cross', 'fort-san-pedro', 'casa-gorordo'],
    completedLandmarkIds: ['magellans-cross', 'fort-san-pedro'],
    completed: false,
  },
  {
    id: 'quest-temples',
    title: 'Sacred Spaces',
    description: 'Explore 4 places of faith and reflection across Cebu.',
    badgeName: 'Pilgrim of Sugbo',
    landmarkIds: ['taoist-temple', 'basilica-santo-nino', 'cebu-cathedral', 'simala'],
    completedLandmarkIds: ['taoist-temple'],
    completed: false,
  },
  {
    id: 'quest-starter',
    title: 'First Footsteps',
    description: 'Complete your very first Cebu landmark visit.',
    badgeName: 'First Footsteps Badge',
    landmarkIds: ['magellans-cross'],
    completedLandmarkIds: ['magellans-cross'],
    completed: true,
  },
]

export function createMockMe(): Me {
  return {
    profile: {
      id: 'local-dev-user',
      displayName: 'Dev Traveler',
      avatarUrl: null,
      nationality: 'Filipino',
      bio: 'Exploring heritage sites across Cebu.',
      language: 'en',
      xp: 1240,
      streakCount: 7,
      lastActiveDate: '2026-12-10',
      termsAcceptedAt: '2026-11-01T00:00:00.000Z',
    },
    email: 'traveler@cebu.ph',
    rank: {
      level: 8,
      title: 'Cebuano Explorer',
      xp: 1240,
      currentLevelXp: 1000,
      nextLevelXp: 1500,
    },
    stats: {
      visitedCount: 19,
      districtCoveragePercent: 40,
      streakCount: 7,
    },
    badges: [{ questId: 'quest-starter', name: 'First Footsteps Badge' }],
    recentVisits: [
      {
        id: 'visit-1',
        userId: 'local-dev-user',
        landmarkId: 'fort-san-pedro',
        source: 'manual',
        xpAwarded: 35,
        createdAt: new Date().toISOString(),
      },
    ],
  }
}

export const MOCK_COMMUTE: CommuteResult = {
  provider: 'google_routes',
  status: 'ok',
  destination: {
    id: 'magellans-cross',
    name: "Magellan's Cross",
    latitude: 10.2936,
    longitude: 123.902,
  },
  routes: [
    {
      distanceMeters: 6200,
      durationSeconds: 2460,
      encodedPolyline: null,
      fareText: 'PHP 13.00',
      steps: [
        {
          travelMode: 'WALK',
          instruction: 'Head south',
          distanceMeters: 250,
          durationSeconds: 240,
          transit: null,
        },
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
        {
          travelMode: 'WALK',
          instruction: 'Walk to Plaza Sugbo',
          distanceMeters: 350,
          durationSeconds: 420,
          transit: null,
        },
      ],
    },
  ],
}

export type MockApiOptions = {
  landmarks?: Landmark[]
  me?: Me
  quests?: QuestProgress[]
  scanResult?: ScanResult
  commuteResult?: CommuteResult
  chatReply?: string
  onScan?: () => void
  onPatchMe?: (patch: ProfileUpdate) => void
  onChat?: (body: unknown) => void
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization,Content-Type',
  'Content-Type': 'application/json',
}

async function fulfillJson(route: Route, data: unknown, status = 200) {
  await route.fulfill({
    status,
    headers: CORS_HEADERS,
    body: JSON.stringify(data),
  })
}

/**
 * Intercepts all frontend requests to `/v1/*` so E2E tests run deterministically
 * against the real Vite bundle in Chromium without needing a live backend.
 */
export async function mockBackendApi(page: Page, options: MockApiOptions = {}) {
  const landmarks = options.landmarks ?? MOCK_LANDMARKS
  const meState = options.me ?? createMockMe()
  const quests = options.quests ?? MOCK_QUESTS
  const commuteResult = options.commuteResult ?? MOCK_COMMUTE
  const scanResult: ScanResult = options.scanResult ?? {
    status: 'identified',
    confidence: 0.96,
    landmark: landmarks[0],
    candidates: [],
    geofenceVerified: true,
    inCebu: true,
    progress: null,
  }

  await page.route('**/v1/**', async (route) => {
    const request = route.request()
    const method = request.method()
    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS })
      return
    }

    const url = new URL(request.url())
    const path = url.pathname

    if (path === '/v1/landmarks' && method === 'GET') {
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase()
      const freeOnly = url.searchParams.get('free') === 'true'
      const category = url.searchParams.get('category')
      const filtered = landmarks.filter((item) => {
        if (q && !`${item.name} ${item.district} ${item.category}`.toLowerCase().includes(q)) return false
        if (freeOnly && item.admissionFee !== 0) return false
        if (category && item.category !== category) return false
        return true
      })
      await fulfillJson(route, { data: filtered })
      return
    }

    if (path.startsWith('/v1/landmarks/') && method === 'GET') {
      const id = decodeURIComponent(path.replace('/v1/landmarks/', ''))
      const found = landmarks.find((item) => item.id === id)
      if (!found) {
        await fulfillJson(route, { error: { code: 'not_found', message: 'Landmark not found' } }, 404)
        return
      }
      await fulfillJson(route, { data: found })
      return
    }

    if (path === '/v1/quests' && method === 'GET') {
      await fulfillJson(route, { data: quests })
      return
    }

    if (path === '/v1/me' && method === 'GET') {
      await fulfillJson(route, { data: meState })
      return
    }

    if (path === '/v1/me' && method === 'PATCH') {
      const patch = request.postDataJSON() as ProfileUpdate
      options.onPatchMe?.(patch)
      meState.profile = { ...meState.profile, ...patch }
      await fulfillJson(route, { data: meState.profile })
      return
    }

    if (path === '/v1/me/visits' && method === 'POST') {
      const { landmarkId } = request.postDataJSON() as { landmarkId: string }
      const visit = {
        id: `visit-${Date.now()}`,
        userId: meState.profile.id,
        landmarkId,
        source: 'manual' as const,
        xpAwarded: 50,
        createdAt: new Date().toISOString(),
      }
      meState.recentVisits = [visit, ...meState.recentVisits]
      await fulfillJson(route, {
        data: {
          visit,
          xpAwarded: 50,
          rank: { ...meState.rank, xp: meState.rank.xp + 50 },
          leveledUp: false,
          newBadges: [],
        },
      })
      return
    }

    if (path === '/v1/scan' && method === 'POST') {
      options.onScan?.()
      await fulfillJson(route, { data: scanResult })
      return
    }

    if (path === '/v1/chat' && method === 'POST') {
      const body = request.postDataJSON()
      options.onChat?.(body)
      await fulfillJson(route, {
        data: {
          message: {
            role: 'model',
            content: options.chatReply ?? 'It stands on **Plaza Sugbo**, beside the Basilica Minore del Santo Niño.',
          },
          progress: null,
        },
      })
      return
    }

    if (path === '/v1/commute' && method === 'POST') {
      await fulfillJson(route, { data: commuteResult })
      return
    }

    await fulfillJson(route, { error: { code: 'not_found', message: `Unhandled mock route: ${method} ${path}` } }, 404)
  })
}

/** Pre-seeds `localStorage` before the app boots so tests can start onboarded and/or signed in. */
export async function seedSession(
  page: Page,
  opts: { onboarded?: boolean; signedIn?: boolean; language?: 'en' | 'ceb'; theme?: 'light' | 'dark' | 'system' } = {},
) {
  await page.addInitScript((config) => {
    const prefs: Record<string, unknown> = {}
    if (config.onboarded !== undefined) prefs.onboarded = config.onboarded
    if (config.language !== undefined) prefs.language = config.language
    if (config.theme !== undefined) prefs.theme = config.theme
    if (Object.keys(prefs).length > 0 && !localStorage.getItem('laagtabai:preferences')) {
      localStorage.setItem('laagtabai:preferences', JSON.stringify(prefs))
    }
    if (config.signedIn && !localStorage.getItem('laagtabai:dev-user')) {
      localStorage.setItem(
        'laagtabai:dev-user',
        JSON.stringify({ id: 'local-dev-user', email: 'traveler@cebu.ph', displayName: 'Dev Traveler' }),
      )
    }
  }, opts)
}

/** Minimal CRC32 + PNG encoder so Scan tests upload real browser-decodable PNGs at any resolution. */
function crc32(buf: Buffer): number {
  let crc = 0xffffffff
  for (const byte of buf) {
    crc ^= byte
    for (let i = 0; i < 8; i++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const tag = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([tag, data])), 0)
  return Buffer.concat([len, tag, data, crcBuf])
}

export function createTestPng(width: number, height: number): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB color type
  const rowSize = 1 + width * 3
  const raw = Buffer.alloc(rowSize * height)
  const idat = deflateSync(raw)
  return Buffer.concat([signature, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))])
}
