import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '@/api/client'
import { queryKeys } from '@/api/hooks'
import type { Me, ProfileUpdate, SignUpResult } from '@/api/types'
import { readJson, removeKey, writeJson } from '@/lib/storage'
import { hasRecoveryCallback, supabase } from '@/lib/supabase'
import { EmailTakenError, AuthContext, type AuthState, type AuthUser } from './AuthContext'

const DEV_KEY = 'dev-user'
const RECOVERY_SESSION_KEY = 'password-recovery-session'
/** Profile fields captured at sign-up but not yet saved (email confirmation is on). */
const PENDING_PROFILE_KEY = 'pending-profile'

type PendingProfile = ProfileUpdate & { email: string }

const emailConfirmRedirectUrl = () => `${window.location.origin}/onboarding`

function isEmailTakenConflict(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 409 &&
    /already exists|already registered/i.test(error.message)
  )
}

function fromSession(session: Session | null): AuthUser | null {
  if (!session) return null
  const meta = session.user.user_metadata as { display_name?: string } | undefined
  return { id: session.user.id, email: session.user.email ?? null, displayName: meta?.display_name ?? null }
}

// Supabase keeps the session ID stable when it refreshes the access token.
function getSessionId(session: Session | null): string | null {
  const payload = session?.access_token.split('.')[1]
  if (!payload) return null
  try {
    const { session_id } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof session_id === 'string' && session_id ? session_id : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [recoverySessionId, setRecoverySessionId] = useState<string | null>(null)
  const [pendingProfileDoneFor, setPendingProfileDoneFor] = useState<string | null>(null)
  const [devUser, setDevUser] = useState<AuthUser | null>(() => (supabase ? null : readJson<AuthUser | null>(DEV_KEY, null)))
  const [loading, setLoading] = useState(Boolean(supabase))
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    let active = true
    let receivedAuthEvent = false
    let currentSession: Session | null = null
    let recoveryId = readJson<string | null>(RECOVERY_SESSION_KEY, null)
    let recoveryEventReceived = false
    let recoveryTimer: ReturnType<typeof setTimeout> | undefined

    const syncSession = (next: Session | null, event?: AuthChangeEvent) => {
      currentSession = next
      const sessionId = getSessionId(next)
      if (event === 'PASSWORD_RECOVERY') {
        recoveryId = sessionId
        if (recoveryId) writeJson(RECOVERY_SESSION_KEY, recoveryId)
        else removeKey(RECOVERY_SESSION_KEY)
      } else if (event === 'SIGNED_OUT' || event === 'USER_UPDATED' || recoveryId !== sessionId) {
        if (recoveryId) removeKey(RECOVERY_SESSION_KEY)
        recoveryId = null
      }
      setRecoverySessionId(recoveryId)
      setSession(next)
    }

    // getSession validates the stored session and refreshes expired tokens (SRS 3.5.2.2).
    client.auth.getSession().then(({ data }) => {
      if (!active) return
      if (!receivedAuthEvent) syncSession(data.session)
      if (hasRecoveryCallback && !recoveryEventReceived) {
        recoveryTimer = setTimeout(() => { if (active) setLoading(false) }, 5000)
      } else {
        setLoading(false)
      }
    }).catch(() => {
      if (active) setLoading(false)
    })
    const { data } = client.auth.onAuthStateChange((event, next) => {
      if (!active) return
      receivedAuthEvent = true
      syncSession(next, event)
      if (event === 'PASSWORD_RECOVERY') {
        recoveryEventReceived = true
        clearTimeout(recoveryTimer)
        setLoading(false)
      }
    })
    // Backgrounded mobile tabs can miss a cross-tab broadcast while frozen; re-check when woken.
    const recheckStoredSession = () => {
      if (currentSession || document.visibilityState === 'hidden') return
      client.auth.getSession().then(({ data: { session: stored } }) => {
        if (active && !currentSession && stored) syncSession(stored)
      }).catch(() => {})
    }
    document.addEventListener('visibilitychange', recheckStoredSession)
    window.addEventListener('focus', recheckStoredSession)
    return () => {
      active = false
      clearTimeout(recoveryTimer)
      document.removeEventListener('visibilitychange', recheckStoredSession)
      window.removeEventListener('focus', recheckStoredSession)
      data.subscription.unsubscribe()
    }
  }, [])

  // Fallback sync for pending sign-up profiles stored in localStorage (e.g. if the server-side
  // profile write during POST /v1/auth/signup failed transiently or an older API is deployed).
  useEffect(() => {
    if (!session) return
    const token = session.access_token
    const pending = readJson<PendingProfile | null>(PENDING_PROFILE_KEY, null)
    if (!pending) return
    if (pending.email.trim().toLowerCase() !== (session.user.email ?? '').trim().toLowerCase()) return
    let cancelled = false
    // A pending profile only comes from the sign-up form, which requires the Terms checkbox.
    api
      .updateMe({ nationality: pending.nationality, bio: pending.bio, acceptTerms: true }, token)
      .then(async (updatedProfile) => {
        if (cancelled) return
        // Patch any cached /v1/me entry immediately and await invalidation BEFORE removing
        // PENDING_PROFILE_KEY, so isSyncingProfile never flips false while stale data is cached.
        queryClient.setQueryData<Me>(queryKeys.me(session.user.id), (prev) =>
          prev && updatedProfile && typeof updatedProfile === 'object'
            ? { ...prev, profile: { ...prev.profile, ...updatedProfile } }
            : prev,
        )
        await queryClient.invalidateQueries({ queryKey: ['me'] })
        if (!cancelled) removeKey(PENDING_PROFILE_KEY)
      })
      .catch(() => {
        // Keep it: retried on the next sign-in / token refresh.
      })
      .finally(() => {
        if (!cancelled) setPendingProfileDoneFor(token)
      })
    return () => {
      cancelled = true
    }
  }, [session, queryClient])

  const pendingProfile = session ? readJson<PendingProfile | null>(PENDING_PROFILE_KEY, null) : null
  const isSyncingProfile = Boolean(
    session &&
      pendingProfile &&
      pendingProfile.email.trim().toLowerCase() === (session.user.email ?? '').trim().toLowerCase() &&
      pendingProfileDoneFor !== session.access_token,
  )

  const value = useMemo<AuthState>(() => {
    const user = supabase ? fromSession(session) : devUser
    return {
      mode: supabase ? 'supabase' : 'dev',
      status: loading ? 'loading' : user ? 'signed-in' : 'signed-out',
      user,
      token: supabase ? (session?.access_token ?? null) : devUser ? `dev:${devUser.id}` : null,
      isPasswordRecovery: recoverySessionId !== null && recoverySessionId === getSessionId(session),
      isSyncingProfile,
      async signIn(email, password) {
        // POST /v1/auth/login (API #7). The API signs in with Supabase, or checks its in-memory
        // accounts in memory mode and issues a `dev:<id>` token.
        const { user, session: issued } = await api.login({ email, password })
        if (!issued) throw new Error('Email not confirmed')
        if (supabase) {
          if (!issued.refreshToken) throw new Error('The server did not return a refresh token. Please try again.')
          // Hand the tokens to the Supabase client so it persists and refreshes the session;
          // onAuthStateChange then updates `session`.
          const result = await supabase.auth.setSession({
            access_token: issued.accessToken,
            refresh_token: issued.refreshToken,
          })
          if (result?.error) throw result.error
          if (result?.data?.session) setSession(result.data.session)
          return
        }
        const next = { id: user.id, email: user.email, displayName: user.displayName }
        writeJson(DEV_KEY, next)
        setDevUser(next)
      },
      async refreshSession() {
        if (!supabase) return Boolean(devUser)
        const { data } = await supabase.auth.getSession()
        if (data.session) {
          setSession(data.session)
          return true
        }
        return false
      },
      async signUp({ email, password, displayName, nationality, bio }) {
        // POST /v1/auth/signup (bugs #24/#25): checks for taken emails before Supabase, creates the
        // account with emailRedirectTo=/onboarding, and saves nationality, bio and Terms server-side
        // so confirming the email in any browser/WebView/device skips /complete-profile.
        // date_of_birth is used only for the 18+ age check at sign-up and is never sent (DPA proportionality).
        const trimmedEmail = email.trim()
        let result: SignUpResult
        try {
          result = await api.signup({
            email: trimmedEmail,
            password,
            displayName,
            nationality: nationality || null,
            bio: bio || null,
            acceptTerms: true,
            emailRedirectTo: emailConfirmRedirectUrl(),
          })
        } catch (err) {
          if (isEmailTakenConflict(err)) throw new EmailTakenError()
          throw err
        }

        const { user: createdUser, session: issued } = result
        if (!issued) {
          // No session until the email is confirmed; keep a local fallback in case the server-side
          // profile write failed transiently or an older API is deployed.
          writeJson(PENDING_PROFILE_KEY, { email: trimmedEmail, nationality, bio })
          return { needsConfirmation: true }
        }

        // Backstop before setting the session so ProfileGate never races with a pre-#24 API deploy
        // or a transient server-side profile write failure.
        await api.updateMe({ nationality, bio, acceptTerms: true }, issued.accessToken).catch(() => {
          writeJson(PENDING_PROFILE_KEY, { email: trimmedEmail, nationality, bio })
        })

        if (supabase) {
          if (!issued.refreshToken) throw new Error('The server did not return a refresh token. Please try again.')
          const sessionResult = await supabase.auth.setSession({
            access_token: issued.accessToken,
            refresh_token: issued.refreshToken,
          })
          if (sessionResult?.error) throw sessionResult.error
          if (sessionResult?.data?.session) setSession(sessionResult.data.session)
          return { needsConfirmation: false }
        }
        if (createdUser) {
          const next = { id: createdUser.id, email: createdUser.email, displayName: createdUser.displayName }
          writeJson(DEV_KEY, next)
          setDevUser(next)
        }
        return { needsConfirmation: false }
      },
      async resendConfirmationEmail(email) {
        if (!supabase) throw new Error('Supabase is not configured. Use the dev sign-in.')
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email,
          options: { emailRedirectTo: emailConfirmRedirectUrl() },
        })
        if (error) throw error
      },
      async signInWithGoogle() {
        if (!supabase) throw new Error('Supabase is not configured. Use the dev sign-in.')
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${window.location.origin}/` },
        })
        if (error) throw error
      },
      signInAsDev(displayName = 'Dev Traveler') {
        const next = { id: 'local-dev-user', email: null, displayName }
        writeJson(DEV_KEY, next)
        setDevUser(next)
      },
      async signOut() {
        if (supabase) await supabase.auth.signOut()
        removeKey(DEV_KEY)
        setDevUser(null)
      },
    }
  }, [session, devUser, loading, recoverySessionId, isSyncingProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
