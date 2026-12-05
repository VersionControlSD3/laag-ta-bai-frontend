import { lazy, Suspense, type ComponentType, type ReactNode } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { AppShell } from '@/components/AppShell'
import { Loading } from '@/components/StateMessage'
import { ProfileGate } from '@/features/auth/ProfileGate'
import { usePreferences } from '@/features/preferences/PreferencesContext'
import ExplorePage from '@/pages/ExplorePage'
import SplashScreenPage from '@/pages/SplashScreenPage'

// Explore is eager so the home screen paints fast (SRS 3.4.3); the rest load on demand.
// Tab screens use the router's `lazy` so the chunk loads before the tab-switch transition starts,
// instead of animating into a Suspense spinner.
const tab = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default })
const LandmarkPage = lazy(() => import('@/pages/LandmarkPage'))
const LocalCommutePage = lazy(() => import('@/pages/LocalCommutePage'))
const PartnerQrScanPage = lazy(() => import('@/pages/PartnerQrScanPage'))
const PartnerRedeemPage = lazy(() => import('@/pages/PartnerRedeemPage'))
const ChatPage = lazy(() => import('@/pages/ChatPage'))
const OnboardingPage = lazy(() => import('@/pages/OnboardingPage'))
const PermissionsPage = lazy(() => import('@/pages/PermissionsPage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))
const LoginPage = lazy(() => import('@/pages/authentication/LoginPage'))
const RegisterPage = lazy(() => import('@/pages/authentication/SignUpPage'))
const CompleteProfilePage = lazy(() => import('@/pages/authentication/CompleteProfilePage'))
const ForgotPasswordPage = lazy(() => import('@/pages/authentication/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/authentication/ResetPasswordPage'))
const TermsPage = lazy(() => import('@/pages/LegalPages').then((m) => ({ default: m.TermsPage })))
const PrivacyPage = lazy(() => import('@/pages/LegalPages').then((m) => ({ default: m.PrivacyPage })))

const page = (element: ReactNode) => <Suspense fallback={<Loading />}>{element}</Suspense>

/** Sends first-time visitors to the splash, then onboarding. */
function FirstRun({ children }: { children: ReactNode }) {
  const { onboarded } = usePreferences()
  return onboarded ? children : <Navigate to="/splash" replace />
}

export const routes: RouteObject[] = [
  {
    hydrateFallbackElement: <Loading />,
    // New Google accounts finish their profile (18+, nationality, Terms) before using the app.
    element: <ProfileGate />,
    children: [
      {
        element: (
          <FirstRun>
            <AppShell />
          </FirstRun>
        ),
        children: [
          { index: true, element: <ExplorePage /> },
          { path: 'archives', lazy: tab(() => import('@/pages/ArchivesPage')) },
          { path: 'scan', lazy: tab(() => import('@/pages/ScanPage')) },
          { path: 'mastery', lazy: tab(() => import('@/pages/MasteryPage')) },
          // "See all" screens keep the bottom nav with Mastery active, as in Figma.
          {
            path: 'mastery/quests',
            lazy: tab(() => import('@/pages/MasteryListPages').then((m) => ({ default: m.MasteryQuestsPage }))),
          },
          {
            path: 'mastery/badges',
            lazy: tab(() => import('@/pages/MasteryListPages').then((m) => ({ default: m.MasteryBadgesPage }))),
          },
          { path: 'profile', lazy: tab(() => import('@/pages/ProfilePage')) },
        ],
      },
      { path: 'commute', element: page(<LocalCommutePage />) },
      { path: 'mastery/redeem', element: page(<PartnerQrScanPage />) },
      { path: 'partner/:qrToken', element: page(<PartnerRedeemPage />) },
      { path: 'landmarks/:id', element: page(<LandmarkPage />) },
      { path: 'landmarks/:id/chat', element: page(<ChatPage />) },
      { path: 'profile/permissions', element: page(<ProfilePage />) },
    ],
  },
  { path: 'splash', element: page(<SplashScreenPage />) },
  { path: 'onboarding', element: page(<OnboardingPage />) },
  { path: 'permissions', element: page(<PermissionsPage />) },
  { path: 'complete-profile', element: page(<CompleteProfilePage />) },
  { path: 'login', element: page(<LoginPage />) },
  { path: 'register', element: page(<RegisterPage />) },
  { path: 'forgot-password', element: page(<ForgotPasswordPage />) },
  { path: 'reset-password', element: page(<ResetPasswordPage />) },
  // Linked from the sign-up checkboxes (open in a new tab).
  { path: 'terms', element: page(<TermsPage />) },
  { path: 'privacy', element: page(<PrivacyPage />) },
  { path: '*', element: page(<NotFoundPage />) },
]
