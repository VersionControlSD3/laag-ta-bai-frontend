import { createContext, useContext } from 'react'

/** Thrown by `signUp` when the email already has an account, so the form can offer Sign in instead. */
export class EmailTakenError extends Error {
  constructor() {
    super('Email used already exists.')
    this.name = 'EmailTakenError'
  }
}

export type AuthUser = { id: string; email: string | null; displayName: string | null }

export type AuthState = {
  /** "supabase" uses Supabase Auth; "dev" is a local-only sign-in for the API's memory mode. */
  mode: 'supabase' | 'dev'
  status: 'loading' | 'signed-in' | 'signed-out'
  user: AuthUser | null
  /** Bearer token for the API. */
  token: string | null
  isPasswordRecovery?: boolean
  /** True while a pending sign-up profile (nationality, bio, Terms) is syncing to PATCH /v1/me. */
  isSyncingProfile?: boolean
  signIn(email: string, password: string): Promise<void>
  /** Re-reads the stored Supabase session (e.g. when returning to a tab after confirming email). */
  refreshSession?(): Promise<boolean>
  /**
   * `date_of_birth` is intentionally absent: it is used only for the 18+ age
   * check at sign-up and is not stored or sent to the API (DPA proportionality).
   */
  signUp(input: {
    email: string
    password: string
    displayName: string
    nationality: string
    bio: string
  }): Promise<{ needsConfirmation: boolean }>
  /** Resends the Supabase sign-up confirmation email to the given address. */
  resendConfirmationEmail(email: string): Promise<void>
  /**
   * Google OAuth via Supabase: signs in, or creates the account on first use. A new account has no
   * Terms acceptance, so ProfileGate sends it to /complete-profile (18+, nationality, Terms).
   */
  signInWithGoogle(): Promise<void>
  signInAsDev(displayName?: string): void
  signOut(): Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
