import type { ReactNode } from 'react'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { onlineManager, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/AppProviders'
import { ApiError } from '@/api/client'
import { readJson, writeJson } from '@/lib/storage'
import { mockFetch } from '@/test/render'
import { EmailTakenError, useAuth } from './AuthContext'
import { AuthProvider } from './AuthProvider'
import { ProfileGate } from './ProfileGate'

const resend = vi.fn()
const setSession = vi.fn()
const session = {
  access_token: 'token-1',
  refresh_token: 'refresh-1',
  user: { id: 'u1', email: 'gia@example.test', user_metadata: { display_name: 'Gia' } },
}
let storedSession: typeof session | null = null

vi.mock('@/lib/supabase', () => ({
  hasRecoveryCallback: false,
  supabase: {
    auth: {
      resend: (...args: unknown[]) => resend(...args),
      setSession: (...args: unknown[]) => setSession(...args),
      getSession: () => Promise.resolve({ data: { session: storedSession } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}))

const input = { email: 'taken@example.com', password: 'Secret123', displayName: 'Taken', nationality: 'Filipino', bio: '' }

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient()}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  )
}

async function renderAuth(status: 'signed-in' | 'signed-out' = 'signed-out') {
  const { result } = renderHook(() => useAuth(), { wrapper })
  await waitFor(() => expect(result.current.status).toBe(status))
  return result
}

function mockStatusFetch(handler: (url: URL, init?: RequestInit) => { status?: number; body: unknown }) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (rawUrl, init) => {
    const url = new URL(rawUrl instanceof Request ? rawUrl.url : String(rawUrl), 'http://localhost')
    const { status = 200, body } = handler(url, init)
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  })
}

const patchBodies = (fetch: ReturnType<typeof mockFetch>) =>
  fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH').map(([, init]) => JSON.parse(String(init?.body)))

const postCalls = (fetch: ReturnType<typeof mockStatusFetch>, path: string) =>
  fetch.mock.calls.filter(([url, init]) => String(url).endsWith(path) && init?.method === 'POST')

beforeEach(() => {
  storedSession = null
  resend.mockReset().mockResolvedValue({ data: {}, error: null })
  setSession.mockReset().mockImplementation(({ access_token, refresh_token }: { access_token: string; refresh_token: string }) =>
    Promise.resolve({
      data: { session: { ...session, access_token, refresh_token } },
      error: null,
    }),
  )
})

describe('AuthProvider signUp (bugs #24 and #25)', () => {
  it('posts nationality, bio, acceptTerms and /onboarding redirect to POST /v1/auth/signup', async () => {
    const fetch = mockStatusFetch((url, init) => {
      if (url.pathname === '/v1/auth/signup' && init?.method === 'POST') {
        return {
          status: 201,
          body: { data: { user: { id: 'u1', email: 'gia@example.test', displayName: 'Gia' }, session: null } },
        }
      }
      return { body: { data: {} } }
    })
    const auth = await renderAuth()

    const result = await auth.current.signUp({
      email: ' gia@example.test ',
      password: 'Secret123',
      displayName: 'Gia',
      nationality: 'Filipino',
      bio: 'Heritage walker',
    })

    expect(result).toEqual({ needsConfirmation: true })
    const [[, init]] = postCalls(fetch, '/v1/auth/signup')
    const sent = JSON.parse(String(init?.body))
    expect(sent).toEqual({
      email: 'gia@example.test',
      password: 'Secret123',
      displayName: 'Gia',
      nationality: 'Filipino',
      bio: 'Heritage walker',
      acceptTerms: true,
      emailRedirectTo: `${window.location.origin}/onboarding`,
    })
    expect(sent).not.toHaveProperty('dateOfBirth')
    expect(sent).not.toHaveProperty('date_of_birth')
    // Local fallback stays saved in case the server-side profile write failed transiently.
    expect(readJson('pending-profile', null)).toEqual({
      email: 'gia@example.test',
      nationality: 'Filipino',
      bio: 'Heritage walker',
    })
  })

  it('throws EmailTakenError when POST /v1/auth/signup returns 409 for an existing email (bugs #11 and #16)', async () => {
    mockStatusFetch((url) => {
      if (url.pathname === '/v1/auth/signup') {
        return { status: 409, body: { error: { code: 'conflict', message: 'An account with this email already exists.' } } }
      }
      return { body: { data: {} } }
    })
    const auth = await renderAuth()

    await expect(auth.current.signUp(input)).rejects.toBeInstanceOf(EmailTakenError)
    expect(readJson('pending-profile', null)).toBeNull()
  })

  it('rethrows non-duplicate 409 errors instead of mislabeling them as taken emails', async () => {
    mockStatusFetch((url) => {
      if (url.pathname === '/v1/auth/signup') {
        return { status: 409, body: { error: { code: 'conflict', message: 'Email rate limit exceeded' } } }
      }
      return { body: { data: {} } }
    })
    const auth = await renderAuth()

    const err = await auth.current.signUp(input).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).not.toBeInstanceOf(EmailTakenError)
    expect((err as ApiError).message).toBe('Email rate limit exceeded')
  })

  it('sets the Supabase session and runs the PATCH /v1/me backstop when sign-up returns a session', async () => {
    const fetch = mockStatusFetch((url, init) => {
      if (url.pathname === '/v1/auth/signup' && init?.method === 'POST') {
        return {
          status: 201,
          body: {
            data: {
              user: { id: 'u1', email: 'gia@example.test', displayName: 'Gia' },
              session: { accessToken: 'token-1', refreshToken: 'refresh-1', tokenType: 'bearer', expiresIn: 3600 },
            },
          },
        }
      }
      return { body: { data: {} } }
    })
    const auth = await renderAuth()

    let signUpResult: { needsConfirmation: boolean } | undefined
    await act(async () => {
      signUpResult = await auth.current.signUp({ ...input, email: 'gia@example.test', nationality: 'Filipino', bio: 'Hi' })
    })
    expect(signUpResult).toEqual({ needsConfirmation: false })
    expect(patchBodies(fetch)).toEqual([{ nationality: 'Filipino', bio: 'Hi', acceptTerms: true }])
    expect(setSession).toHaveBeenCalledWith({ access_token: 'token-1', refresh_token: 'refresh-1' })
  })

  it('sends /onboarding as emailRedirectTo when resending a confirmation email', async () => {
    const auth = await renderAuth()
    await auth.current.resendConfirmationEmail('gia@example.test')
    expect(resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'gia@example.test',
      options: { emailRedirectTo: `${window.location.origin}/onboarding` },
    })
  })
})

describe('AuthProvider records Terms acceptance and avoids ProfileGate race', () => {
  it('saves a pending sign-up profile with acceptTerms once a session exists', async () => {
    storedSession = session
    writeJson('pending-profile', { email: 'Gia@example.test', nationality: 'Filipino', bio: '' })
    const fetch = mockFetch(() => ({ data: {} }))
    await renderAuth('signed-in')
    await waitFor(() => expect(readJson('pending-profile', null)).toBeNull())
    expect(patchBodies(fetch)).toEqual([{ nationality: 'Filipino', bio: '', acceptTerms: true }])
  })

  it('waits for a slow pending-profile PATCH before fetching GET /v1/me so ProfileGate never flashes /complete-profile', async () => {
    storedSession = session
    writeJson('pending-profile', { email: 'gia@example.test', nationality: 'Filipino', bio: 'Hi' })

    let termsAcceptedAt: string | null = null
    let resolvePatch!: () => void
    const patchPromise = new Promise<void>((resolve) => {
      resolvePatch = resolve
    })
    const events: string[] = []

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (rawUrl, init) => {
      const url = new URL(rawUrl instanceof Request ? rawUrl.url : String(rawUrl), 'http://localhost')
      if (url.pathname === '/v1/me' && init?.method === 'PATCH') {
        events.push('PATCH:start')
        await patchPromise
        termsAcceptedAt = '2026-12-08T15:00:00.000Z'
        events.push('PATCH:done')
        return new Response(
          JSON.stringify({
            data: { id: 'u1', displayName: 'Gia', nationality: 'Filipino', bio: 'Hi', termsAcceptedAt },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.pathname === '/v1/me') {
        events.push(`GET:${termsAcceptedAt ? 'accepted' : 'null'}`)
        return new Response(
          JSON.stringify({
            data: {
              profile: { id: 'u1', displayName: 'Gia', nationality: 'Filipino', bio: 'Hi', termsAcceptedAt },
              xpBalance: 0,
              email: 'gia@example.test',
              rank: { level: 1, title: 'Wanderer', xp: 0, currentLevelXp: 0, nextLevelXp: 100 },
              stats: { visitedCount: 0, districtCoveragePercent: 0, streakCount: 0 },
              badges: [],
              recentVisits: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })

    const router = createMemoryRouter(
      [
        {
          element: <ProfileGate />,
          children: [{ path: '/', element: <h1>Explore Ready</h1> }],
        },
        { path: '/complete-profile', element: <h1>Complete Profile Screen</h1> },
      ],
      { initialEntries: ['/'] },
    )

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>,
    )

    // While PATCH /v1/me is still pending, ProfileGate holds on Loading and GET /v1/me has NOT fired.
    await waitFor(() => expect(events).toEqual(['PATCH:start']))
    expect(screen.getByRole('status')).toHaveTextContent(/Loading/i)
    expect(screen.queryByRole('heading', { name: 'Complete Profile Screen' })).not.toBeInTheDocument()

    // Finish PATCH /v1/me; GET /v1/me now runs after PATCH with termsAcceptedAt already stamped.
    await act(async () => {
      resolvePatch()
    })

    expect(await screen.findByRole('heading', { name: 'Explore Ready' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Complete Profile Screen' })).not.toBeInTheDocument()
    expect(events).toEqual(['PATCH:start', 'PATCH:done', 'GET:accepted'])
  })

  it('lets a cross-browser confirmed user (empty localStorage) into the app when server saved termsAcceptedAt at sign-up', async () => {
    storedSession = session
    // No pending-profile in localStorage (simulates Gmail Custom Tab / another device).
    mockFetch((url) => {
      if (url.pathname === '/v1/me') {
        return {
          data: {
            profile: {
              id: 'u1',
              displayName: 'Gia',
              nationality: 'Filipino',
              bio: null,
              termsAcceptedAt: '2026-12-08T15:00:00.000Z',
            },
            xpBalance: 0,
            email: 'gia@example.test',
            rank: { level: 1, title: 'Wanderer', xp: 0, currentLevelXp: 0, nextLevelXp: 100 },
            stats: { visitedCount: 0, districtCoveragePercent: 0, streakCount: 0 },
            badges: [],
            recentVisits: [],
          },
        }
      }
      return { data: [] }
    })

    const router = createMemoryRouter(
      [
        {
          element: <ProfileGate />,
          children: [{ path: '/', element: <h1>Explore Ready</h1> }],
        },
        { path: '/complete-profile', element: <h1>Complete Profile Screen</h1> },
      ],
      { initialEntries: ['/'] },
    )

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('heading', { name: 'Explore Ready' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Complete Profile Screen' })).not.toBeInTheDocument()
  })

  it('lets a signed-in user into the app when offline (useMe paused)', async () => {
    storedSession = session
    onlineManager.setOnline(false)
    try {
      const router = createMemoryRouter(
        [
          {
            element: <ProfileGate />,
            children: [{ path: '/', element: <h1>Explore Ready</h1> }],
          },
          { path: '/complete-profile', element: <h1>Complete Profile Screen</h1> },
        ],
        { initialEntries: ['/'] },
      )

      render(
        <QueryClientProvider client={createQueryClient()}>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </QueryClientProvider>,
      )

      expect(await screen.findByRole('heading', { name: 'Explore Ready' })).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Complete Profile Screen' })).not.toBeInTheDocument()
    } finally {
      onlineManager.setOnline(true)
    }
  })

  it('detects a newly confirmed session when a backgrounded tab regains focus', async () => {
    mockFetch(() => ({ data: {} }))
    const auth = await renderAuth('signed-out')

    storedSession = session
    act(() => {
      fireEvent.focus(window)
    })

    await waitFor(() => expect(auth.current.status).toBe('signed-in'))
    expect(auth.current.user?.email).toBe('gia@example.test')
  })
})
