import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { ApiError, api } from '@/api/client'
import { useLandmarks } from '@/api/hooks'
import type { CommuteRoute, LandmarkSummary } from '@/api/types'
import { Loading } from '@/components/StateMessage'
import { TopNavbar, focus } from '@/components/TopNavbar'
import {
  BicycleOutlineIcon,
  BusOutlineIcon,
  CarOutlineIcon,
  ChatbubbleEllipsesIcon,
  CompassOutlineIcon,
  FlashOutlineIcon,
  FootstepsIcon,
  HandLeftOutlineIcon,
  LocationIcon,
  WalletOutlineIcon,
} from '@/components/icons/ionicons'
import { useGeolocation } from '@/hooks/useGeolocation'
import { useT } from '@/i18n'
import { errorText } from '@/i18n/errors'
import { formatDistance } from '@/lib/format'

type CommuteLocationState = {
  destination?: Pick<LandmarkSummary, 'id' | 'name'>
}

const CURRENT_LOCATION = 'current-location'

export default function LocalCommutePage() {
  const t = useT()
  const c = t.commute
  const { state } = useLocation() as { state: CommuteLocationState | null }
  const initialDestination = state?.destination
  const [originId, setOriginId] = useState(CURRENT_LOCATION)
  const [destinationId, setDestinationId] = useState(initialDestination?.id ?? '')
  const geo = useGeolocation()
  const landmarksQuery = useLandmarks({ limit: 100 })
  const landmarks = landmarksQuery.data ?? []
  const submission = useRef<AbortController | null>(null)
  useEffect(() => () => submission.current?.abort(), [])

  const routeSearch = useMutation({
    mutationFn: async ({ signal }: { signal: AbortSignal }) => {
      const landmark = landmarks.find(({ id }) => id === originId)
      const coords = originId === CURRENT_LOCATION ? await geo.request() : null
      if (signal.aborted) return null
      const origin = coords ? { latitude: coords.lat, longitude: coords.lng } : landmark
      if (!origin) return null
      return api.findCommute({
        origin: { latitude: origin.latitude, longitude: origin.longitude },
        destinationLandmarkId: destinationId,
      }, signal)
    },
  })
  const sameLandmark = originId === destinationId
  const result = routeSearch.data
  const routeError = routeSearch.error instanceof ApiError && routeSearch.error.code.startsWith('commute_')
    ? c.routeFinder.serviceUnavailable
    : errorText(routeSearch.error, t)

  function handleFindRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!destinationId || sameLandmark || submission.current) return
    const controller = new AbortController()
    submission.current = controller
    void routeSearch.mutateAsync({ signal: controller.signal }).catch(() => {
      // React Query exposes the error for the form to render.
    }).finally(() => { submission.current = null })
  }

  const transportModes = [
    {
      id: 'jeepney',
      icon: <BusOutlineIcon size={24} />,
      name: c.modes.jeepney.name,
      fare: c.modes.jeepney.fare,
      body: c.modes.jeepney.body,
    },
    {
      id: 'tricycle',
      icon: <BicycleOutlineIcon size={24} />,
      name: c.modes.tricycle.name,
      fare: c.modes.tricycle.fare,
      body: c.modes.tricycle.body,
    },
    {
      id: 'ebike',
      icon: <FlashOutlineIcon size={24} />,
      name: c.modes.ebike.name,
      fare: c.modes.ebike.fare,
      body: c.modes.ebike.body,
    },
    {
      id: 'taxi',
      icon: <CarOutlineIcon size={24} />,
      name: c.modes.taxi.name,
      fare: c.modes.taxi.fare,
      body: c.modes.taxi.body,
    },
  ]

  const dailyTips = [
    {
      id: 'barya',
      icon: <WalletOutlineIcon size={20} />,
      phrase: c.tips.barya.phrase,
      meaning: c.tips.barya.meaning,
      body: c.tips.barya.body,
    },
    {
      id: 'lugar',
      icon: <HandLeftOutlineIcon size={20} />,
      phrase: c.tips.lugar.phrase,
      meaning: c.tips.lugar.meaning,
      body: c.tips.lugar.body,
    },
    {
      id: 'plete',
      icon: <ChatbubbleEllipsesIcon size={20} />,
      phrase: c.tips.plete.phrase,
      meaning: c.tips.plete.meaning,
      body: c.tips.plete.body,
    },
  ]

  return (
    <div className="min-h-dvh bg-linear-to-b from-ivory to-ivory-deep pb-12 text-ink">
      <TopNavbar title={c.title} titleAs="h1" />

      <main className="mx-auto flex max-w-md flex-col gap-8 pt-8">
        <section aria-label={c.routeFinder.heading} className="px-6">
          <form
            onSubmit={handleFindRoute}
            className="flex flex-col gap-4 rounded-2xl border border-ivory-line bg-ivory-surface p-4 shadow-card"
          >
            <div className="flex items-stretch gap-3">
              <div aria-hidden="true" className="flex w-5 shrink-0 flex-col items-center py-4">
                <span className="size-3 shrink-0 rounded-full bg-navy" />
                <span className="my-1.5 w-0.5 flex-1 border-l-2 border-dashed border-line-strong" />
                <LocationIcon size={16} className="shrink-0 text-terracotta" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <label className="flex flex-col gap-0.5 rounded-xl bg-ivory px-4 py-2.5 focus-within:ring-2 focus-within:ring-navy">
                  <span className="text-xs font-bold tracking-wide text-ink-muted uppercase">{c.routeFinder.from}</span>
                  <select
                    name="from"
                    value={originId}
                    disabled={routeSearch.isPending}
                    onChange={(event) => {
                      setOriginId(event.target.value)
                      routeSearch.reset()
                    }}
                    className="w-full min-w-0 bg-ivory text-base font-medium text-ink focus:outline-none"
                  >
                    <option value={CURRENT_LOCATION}>{c.routeFinder.currentLocation}</option>
                    {landmarks.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-0.5 rounded-xl bg-ivory px-4 py-2.5 focus-within:ring-2 focus-within:ring-navy">
                  <span className="text-xs font-bold tracking-wide text-ink-muted uppercase">{c.routeFinder.to}</span>
                  <select
                    name="to"
                    required
                    value={destinationId}
                    disabled={routeSearch.isPending}
                    onChange={(event) => {
                      setDestinationId(event.target.value)
                      routeSearch.reset()
                    }}
                    className="w-full min-w-0 bg-ivory text-base font-medium text-ink focus:outline-none"
                  >
                    <option value="">{c.routeFinder.chooseDestination}</option>
                    {initialDestination && !landmarks.some(({ id }) => id === initialDestination.id) && (
                      <option value={initialDestination.id}>{initialDestination.name}</option>
                    )}
                    {landmarks.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
              </div>
            </div>
            {originId === CURRENT_LOCATION && <p className="text-sm text-ink-muted">{c.routeFinder.locationUse}</p>}
            {landmarksQuery.isPending && <p role="status" className="text-sm text-ink-muted">{c.routeFinder.loadingLandmarks}</p>}
            {landmarksQuery.isError && (
              <p role="alert" className="text-sm text-danger">
                {c.routeFinder.landmarkError}{' '}
                <button type="button" onClick={() => void landmarksQuery.refetch()} className={`font-bold underline ${focus}`}>
                  {t.common.tryAgain}
                </button>
              </p>
            )}
            {sameLandmark && <p role="alert" className="text-sm text-danger">{c.routeFinder.sameLandmark}</p>}
            {routeSearch.isSuccess && routeSearch.data === null && geo.error && (
              <p role="alert" className="text-sm text-danger">{t.common.location[geo.error]} {c.routeFinder.chooseOrigin}</p>
            )}
            {routeSearch.isError && <p role="alert" className="text-sm text-danger">{routeError}</p>}
            <button
              type="submit"
              disabled={routeSearch.isPending || sameLandmark || !destinationId}
              className={`touch-target flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy px-6 text-base leading-6 font-bold text-on-navy shadow-navy transition-colors hover:bg-navy-pressed disabled:opacity-60 ${focus}`}
            >
              <CompassOutlineIcon size={20} />
              <span>{c.routeFinder.findRoute}</span>
            </button>
          </form>
        </section>

        {routeSearch.isPending && <Loading label={c.routeFinder.findingRoute} />}
        {result && (
          <section aria-labelledby="suggested-route-heading" className="flex flex-col gap-4 px-6">
            <div>
              <h2 id="suggested-route-heading" className="text-2xl leading-8 font-bold text-ink">{c.suggestedRoute.heading}</h2>
              <p className="text-sm text-ink-muted">{result.destination.name}</p>
            </div>
            {result.status === 'no_routes' ? (
              <p role="status" className="text-sm text-ink-muted">{c.suggestedRoute.noRoutes}</p>
            ) : (
              result.routes.map((route, index) => (
                <RouteCard key={index} route={route} number={result.routes.length > 1 ? index + 1 : undefined} />
              ))
            )}
          </section>
        )}

        {/* Modes of Transport Section */}
        <section aria-labelledby="transport-modes-heading" className="flex flex-col gap-4 px-6">
          <h2 id="transport-modes-heading" className="text-2xl leading-8 font-bold text-ink">
            {c.modes.heading}
          </h2>

          <ul className="flex flex-col gap-3">
            {transportModes.map((mode) => (
              <li
                key={mode.id}
                className="flex items-start gap-4 rounded-2xl border border-ivory-line bg-ivory-surface p-4 shadow-card"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sage-soft text-sage-deep">
                  {mode.icon}
                </span>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="min-w-0 flex-1 text-lg leading-7 font-bold text-ink">{mode.name}</h3>
                    <span className="shrink-0 rounded-md bg-navy-soft px-2 py-1 font-mono text-xs leading-4 font-bold text-navy">
                      {mode.fare}
                    </span>
                  </div>

                  <p className="text-sm leading-5 text-ink-body">{mode.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Daily Tips Horizontal Rail */}
        <section aria-labelledby="daily-tips-heading" className="flex flex-col gap-4">
          <div className="px-6">
            <h2 id="daily-tips-heading" className="text-2xl leading-8 font-bold text-ink">
              {c.tips.heading}
            </h2>
            <p className="text-sm leading-5 text-ink-muted">{c.tips.subheading}</p>
          </div>

          <ul className="no-scrollbar flex gap-4 overflow-x-auto px-6 pb-1">
            {dailyTips.map((tip) => (
              <li
                key={tip.id}
                className="flex w-62 shrink-0 flex-col gap-3 rounded-2xl border border-ivory-line bg-ivory-surface p-4 shadow-card"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-terracotta-soft text-terracotta-ink">
                  {tip.icon}
                </span>

                <div className="flex flex-col">
                  <h3 lang="ceb" className="text-lg leading-7 font-bold text-ink">
                    {tip.phrase}
                  </h3>
                  <p className="text-sm leading-5 text-terracotta-ink italic">{tip.meaning}</p>
                </div>

                <p className="text-sm leading-5 text-ink-body">{tip.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}

function RouteCard({ route, number }: { route: CommuteRoute; number?: number }) {
  const c = useT().commute.suggestedRoute
  const walkingMeters = route.steps.reduce((sum, step) => sum + (step.travelMode === 'WALK' ? step.distanceMeters : 0), 0)
  const summary = [
    { label: c.travelTime, value: c.minutes(Math.ceil(route.durationSeconds / 60)) },
    { label: c.totalFare, value: route.fareText ?? c.fareUnavailable },
    { label: c.walking, value: formatDistance(walkingMeters) },
  ]
  const agencies = [...new Set(route.steps.flatMap((step) =>
    step.transit?.agencies.flatMap(({ name, uri }) => name ?? uri ?? []) ?? [],
  ))]

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-ivory-line bg-ivory-surface p-4 shadow-card">
      {number !== undefined && <h3 className="font-bold">{c.routeNumber(number)}</h3>}
      <dl className="grid grid-cols-3 gap-2">
        {summary.map(({ label, value }) => (
          <div key={label} className="flex min-w-0 flex-col">
            <dt className="order-2 text-xs font-bold text-ink-muted uppercase">{label}</dt>
            <dd className="order-1 text-sm font-bold break-words text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {route.steps.length > 0 && (
        <ol className="flex flex-col border-t border-ivory-line pt-3">
          {route.steps.map((step, index) => {
            const walking = step.travelMode === 'WALK'
            const transit = step.transit
            const line = [transit?.lineCode, transit?.lineName].filter(Boolean).join(' · ')
            const stops = [transit?.departureStop, transit?.arrivalStop].filter(Boolean).join(' → ')
            return (
              <li key={index} className="flex items-start gap-3 pb-3 last:pb-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sage-deep" aria-hidden="true">
                  {walking ? <FootstepsIcon size={18} /> : <BusOutlineIcon size={18} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold text-ink">{step.instruction || (walking ? c.walk : line || c.takeTransit)}</p>
                  {step.instruction && line && <p className="text-sm text-ink-body">{line}</p>}
                  {stops && <p className="text-sm text-ink-body">{stops}</p>}
                  <p className="text-sm text-ink-muted">
                    {formatDistance(step.distanceMeters)} · {c.minutes(Math.ceil(step.durationSeconds / 60))}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <p className="text-xs font-normal text-ink-muted">
        <span translate="no" className="whitespace-nowrap">Google Maps</span>
        {agencies.length > 0 && <> · {agencies.join(', ')}</>}
      </p>
    </div>
  )
}
