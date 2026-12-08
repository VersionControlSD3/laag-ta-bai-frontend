import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthState } from '@/features/auth/AuthContext'
import { PreferencesProvider } from '@/features/preferences/PreferencesProvider'
import { writeJson } from '@/lib/storage'
import { routes } from '@/routes'
import { mockFetch, renderRoutes } from '@/test/render'
import OnboardingPage from './OnboardingPage'

describe('OnboardingPage', () => {
  it('walks three slides and ends on Permissions, then Sign up', async () => {
    renderRoutes(routes, '/onboarding')
    expect(await screen.findByRole('heading', { name: 'Every corner has a story.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Page 1 of 3' })).toHaveAttribute('aria-current', 'step')

    await userEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(screen.getByRole('heading', { name: 'Point. Scan. Step into history.' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(screen.getByRole('heading', { name: 'Learn more with every laag.' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Start exploring/ }))
    expect(await screen.findByRole('heading', { name: 'Ready to explore?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Maybe later' }))
    expect(await screen.findByRole('heading', { name: 'Create Account' })).toBeInTheDocument()
  })

  it('keeps one live region mounted and updates its text on slide change', async () => {
    renderRoutes(routes, '/onboarding')
    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent('Page 1 of 3: Every corner has a story.')
    await userEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(screen.getByRole('status')).toBe(status)
    expect(status).toHaveTextContent('Page 2 of 3: Point. Scan. Step into history.')
  })

  it('swipes between slides', async () => {
    renderRoutes(routes, '/onboarding')
    const main = (await screen.findByRole('main'))
    fireEvent.pointerDown(main, { clientX: 300 })
    fireEvent.pointerUp(main, { clientX: 100 })
    expect(screen.getByRole('heading', { name: 'Point. Scan. Step into history.' })).toBeInTheDocument()
    fireEvent.pointerDown(main, { clientX: 100 })
    fireEvent.pointerUp(main, { clientX: 300 })
    expect(screen.getByRole('heading', { name: 'Every corner has a story.' })).toBeInTheDocument()
  })

  it('a cancelled pointer leaves no stale swipe start', async () => {
    renderRoutes(routes, '/onboarding')
    const main = await screen.findByRole('main')
    fireEvent.pointerDown(main, { clientX: 300 })
    fireEvent.pointerCancel(main)
    // A later pointerup far from the old start must not change slide.
    fireEvent.pointerUp(main, { clientX: 100 })
    expect(screen.getByRole('heading', { name: 'Every corner has a story.' })).toBeInTheDocument()
  })

  it('pairs each slide with its photo headline and names the language indicator', async () => {
    renderRoutes(routes, '/onboarding')
    expect(await screen.findByText('Go where the map runs out.')).toBeInTheDocument()
    expect(screen.getByText('Language: English')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Laag ta bAI' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Page 3 of 3' }))
    expect(screen.getByText('Explore Cebu at your own pace.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Learn more with every laag.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start exploring/ })).toBeInTheDocument()
  })

  it('Skip goes to Login', async () => {
    renderRoutes(routes, '/onboarding')
    await userEvent.click(await screen.findByRole('button', { name: 'Skip onboarding' }))
    expect(await screen.findByRole('button', { name: /sign in|log in/i })).toBeInTheDocument()
  })

  it('sends an already signed-in user to Explore after Permissions (or Skip) instead of back to Sign up', async () => {
    mockFetch((url) =>
      url.pathname.endsWith('/v1/me')
        ? {
            data: {
              profile: { id: 'local-dev-user', displayName: 'Maria', termsAcceptedAt: '2026-11-01T00:00:00.000Z' },
              email: 'maria@example.com',
              rank: { level: 1, title: 'Wanderer', xp: 0, currentLevelXp: 0, nextLevelXp: 100 },
              stats: { visitedCount: 0, districtCoveragePercent: 0, streakCount: 0 },
              badges: [],
              recentVisits: [],
            },
          }
        : { data: [] },
    )
    writeJson('dev-user', { id: 'local-dev-user', email: 'maria@example.com', displayName: 'Maria' })
    renderRoutes(routes, '/onboarding')

    await userEvent.click(await screen.findByRole('button', { name: 'Page 3 of 3' }))
    await userEvent.click(screen.getByRole('button', { name: /Start exploring/ }))
    expect(await screen.findByRole('heading', { name: 'Ready to explore?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Maybe later' }))
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })

  it('redirects an already-onboarded signed-in user straight to Explore when a confirmation link opens /onboarding (bug #25)', async () => {
    mockFetch((url) =>
      url.pathname.endsWith('/v1/me')
        ? {
            data: {
              profile: { id: 'local-dev-user', displayName: 'Maria', termsAcceptedAt: '2026-11-01T00:00:00.000Z' },
              email: 'maria@example.com',
              rank: { level: 1, title: 'Wanderer', xp: 0, currentLevelXp: 0, nextLevelXp: 100 },
              stats: { visitedCount: 0, districtCoveragePercent: 0, streakCount: 0 },
              badges: [],
              recentVisits: [],
            },
          }
        : { data: [] },
    )
    writeJson('preferences', { onboarded: true })
    writeJson('dev-user', { id: 'local-dev-user', email: 'maria@example.com', displayName: 'Maria' })
    renderRoutes(routes, '/onboarding')

    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Every corner has a story.' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Complete your profile' })).not.toBeInTheDocument()
  })

  it('waits while auth is loading on /onboarding even before onboarding is done so Skip does not misroute a confirming user', async () => {
    const baseAuth: AuthState = {
      mode: 'supabase',
      status: 'loading',
      user: null,
      token: null,
      signIn: vi.fn(),
      signUp: vi.fn(),
      resendConfirmationEmail: vi.fn(),
      signInWithGoogle: vi.fn(),
      signInAsDev: vi.fn(),
      signOut: vi.fn(),
    }
    const router = createMemoryRouter(
      [
        { path: '/onboarding', element: <OnboardingPage /> },
        { path: '/', element: <h1>Explore Ready</h1> },
        { path: '/login', element: <h1>Login Screen</h1> },
      ],
      { initialEntries: ['/onboarding'] },
    )

    const { rerender } = render(
      <PreferencesProvider>
        <AuthContext.Provider value={baseAuth}>
          <RouterProvider router={router} />
        </AuthContext.Provider>
      </PreferencesProvider>,
    )

    expect(screen.getByRole('status')).toHaveTextContent(/Loading/i)
    expect(screen.queryByRole('button', { name: 'Skip onboarding' })).not.toBeInTheDocument()

    rerender(
      <PreferencesProvider>
        <AuthContext.Provider
          value={{
            ...baseAuth,
            status: 'signed-in',
            user: { id: 'u1', email: 'gia@example.test', displayName: 'Gia' },
            token: 'token-1',
          }}
        >
          <RouterProvider router={router} />
        </AuthContext.Provider>
      </PreferencesProvider>,
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Skip onboarding' }))
    expect(await screen.findByRole('heading', { name: 'Explore Ready' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Login Screen' })).not.toBeInTheDocument()
  })
})
