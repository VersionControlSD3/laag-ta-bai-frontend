import { Navigate, Outlet } from 'react-router'
import { useMe } from '@/api/hooks'
import { Loading } from '@/components/StateMessage'
import { useAuth } from './AuthContext'

/**
 * Google sign-in creates the account on first use, with no Terms, 18+ check or nationality.
 * Until the profile records Terms acceptance, send the user to finish it before using the app.
 */
export function ProfileGate() {
  const { isSyncingProfile } = useAuth()
  const { data, fetchStatus, dataUpdatedAt, errorUpdatedAt } = useMe()
  // Wait while sign-up profile fields (including acceptTerms) sync, and for the first /v1/me response.
  // Only the first: a refetch after an error goes back to "pending", and pages that refetch on
  // mount would loop. A failed request (offline, API down) still lets the user in.
  if (isSyncingProfile || (fetchStatus === 'fetching' && !dataUpdatedAt && !errorUpdatedAt)) return <Loading />

  // `=== null`, not falsy: an API without the field yet (undefined) must not lock everyone out.
  if (data?.profile?.termsAcceptedAt === null) return <Navigate to="/complete-profile" replace />
  return <Outlet />
}
