import { Navigate, Outlet } from 'react-router'
import { useMe } from '@/api/hooks'
import { Loading } from '@/components/StateMessage'
import { useAuth } from './AuthContext'

/**
 * Google sign-in creates the account on first use, with no Terms, 18+ check or nationality.
 * Until the profile records Terms acceptance, send the user to finish it before using the app.
 */
export function ProfileGate() {
  const { status, token, isSyncingProfile } = useAuth()
  const { data, fetchStatus, dataUpdatedAt, errorUpdatedAt } = useMe()
  // Wait while auth restores a session (e.g. email confirmation callback), while sign-up profile
  // fields (including acceptTerms) sync, and until the first /v1/me response settles for a signed-in
  // user. Only the first: a refetch after an error goes back to "pending", and pages that refetch
  // on mount would loop. A failed or offline-paused request still lets the user in.
  if (
    status === 'loading' ||
    isSyncingProfile ||
    (Boolean(token) && fetchStatus !== 'paused' && !dataUpdatedAt && !errorUpdatedAt)
  ) {
    return <Loading />
  }

  // `=== null`, not falsy: an API without the field yet (undefined) must not lock everyone out.
  if (data?.profile?.termsAcceptedAt === null) return <Navigate to="/complete-profile" replace />
  return <Outlet />
}
