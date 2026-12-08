import { useMemo, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router'
import { ApiError } from '@/api/client'
import { useCommute, useLandmarks } from '@/api/hooks'
import type { CommuteInput, CommuteResult } from '@/api/types'
import { EmptyState, ErrorMessage, Loading } from '@/components/StateMessage'
import { TopNavbar, focus } from '@/components/TopNavbar'
import {
  BicycleOutlineIcon,
  BusOutlineIcon,
  CarOutlineIcon,
  ChatbubbleEllipsesIcon,
  ChevronDownOutlineIcon,
  CompassOutlineIcon,
  FlashOutlineIcon,
  FootstepsIcon,
  HandLeftOutlineIcon,
  InformationCircleOutlineIcon,
  LocationIcon,
  WalletOutlineIcon,
} from '@/components/icons/ionicons'
import { useGeolocation } from '@/hooks/useGeolocation'
import { useT, type Messages } from '@/i18n'
import { agenciesOf, minutesOf, segmentsOf, vehicleKind, walkingMeters } from '@/lib/commute'
import { formatDistance } from '@/lib/format'

/** Landmark Details passes the landmark it was opened from. */
type CommuteLocationState = { landmarkId?: string }

const CURRENT = 'current'

type C = Messages['commute']

/** Localized text for the commute API's error codes; anything else falls back to `errorText`. */
function commuteError(error: unknown, c: C): unknown {
  if (!(error instanceof ApiError)) return error
  const e = c.suggestedRoute.errors
  if (error.code === 'rate_limited') return new Error(e.rateLimited)
  if (error.code === 'commute_timeout') return new Error(e.timeout)
  if (error.code === 'not_found') return new Error(e.notFound)
  if (error.code.startsWith('commute_') || error.code === 'unavailable') return new Error(e.unavailable)
  return error
}

const fieldClass =
  'relative flex flex-col gap-0.5 rounded-xl bg-ivory px-4 py-2.5 focus-within:ring-2 focus-within:ring-navy'
const fieldLabel = 'text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.05em] text-ink-muted uppercase'
const selectClass =
  'min-h-6 w-full min-w-0 cursor-pointer appearance-none bg-transparent pr-7 text-base leading-6 font-medium text-ink focus:outline-none disabled:cursor-default'

/**
 * Figma "Local Commute Page" (31b · Local Commute, /commute, node 326:937 / 325:429): Route
 * Finder, Suggested Route, Modes of Transport and Daily Tips. The route comes from
 * `POST /v1/commute` (Google Routes transit, SRS 3.1.5); nothing on the route is made up.
 */
export default function LocalCommutePage() {
  const t = useT()
  const c = t.commute
  const s = c.suggestedRoute
  const state = (useLocation().state ?? null) as CommuteLocationState | null

  const landmarks = useLandmarks()
  const sortedLandmarks = useMemo(
    () => [...(landmarks.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [landmarks.data],
  )
  const geo = useGeolocation()
  const commute = useCommute()

  const [fromId, setFromId] = useState(CURRENT)
  const [toId, setToId] = useState(state?.landmarkId ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const [routeIndex, setRouteIndex] = useState(0)

  const search = (input: CommuteInput) => {
    setRouteIndex(0)
    commute.mutate(input)
  }

  function handleFindRoute(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const destination = sortedLandmarks.find((l) => l.id === toId)
    if (!destination) return setFormError(c.routeFinder.needDestination)
    if (fromId === destination.id) return setFormError(c.routeFinder.sameStartEnd)
    setFormError(null)

    if (fromId !== CURRENT) {
      const start = sortedLandmarks.find((l) => l.id === fromId)
      if (start) search({ origin: { latitude: start.latitude, longitude: start.longitude }, destinationLandmarkId: destination.id })
      return
    }
    // Asked only here, after the note under the form explains where the coordinates go.
    geo.locate((coords) =>
      search({ origin: { latitude: coords.lat, longitude: coords.lng }, destinationLandmarkId: destination.id }),
    )
  }

  const locating = geo.status === 'locating'
  const busy = locating || commute.isPending
  const usingLocation = fromId === CURRENT
  const locationProblem =
    usingLocation && (geo.status === 'denied' || geo.status === 'unavailable')
      ? geo.status === 'denied'
        ? c.routeFinder.locationDenied
        : c.routeFinder.locationFailed
      : null

  const transportModes = [
    { id: 'jeepney', recommended: true, icon: <BusOutlineIcon size={24} />, ...c.modes.jeepney },
    { id: 'tricycle', recommended: false, icon: <BicycleOutlineIcon size={24} />, ...c.modes.tricycle },
    { id: 'ebike', recommended: false, icon: <FlashOutlineIcon size={24} />, ...c.modes.ebike },
    { id: 'taxi', recommended: false, icon: <CarOutlineIcon size={24} />, ...c.modes.taxi },
  ]

  const dailyTips = [
    { id: 'barya', icon: <WalletOutlineIcon size={20} />, ...c.tips.barya },
    { id: 'lugar', icon: <HandLeftOutlineIcon size={20} />, ...c.tips.lugar },
    { id: 'plete', icon: <ChatbubbleEllipsesIcon size={20} />, ...c.tips.plete },
  ]

  const result = commute.isSuccess ? commute.data : null

  return (
    <div className="min-h-dvh bg-linear-to-b from-ivory to-ivory-deep pb-12 text-ink">
      <TopNavbar title={c.title} titleAs="h1" />

      <main className="mx-auto flex max-w-md flex-col gap-8 pt-8">
        {/* Route Finder Card */}
        <section aria-label={c.routeFinder.heading} className="px-6">
          <form
            onSubmit={handleFindRoute}
            noValidate
            className="flex flex-col gap-4 rounded-2xl border border-ivory-line bg-ivory-surface p-4 shadow-card"
          >
            <div className="flex items-stretch gap-3">
              {/* Origin -> Destination Rail */}
              <div aria-hidden="true" className="flex w-5 shrink-0 flex-col items-center py-4">
                <span className="size-3 shrink-0 rounded-full bg-navy" />
                <span className="my-1.5 w-0.5 flex-1 border-l-2 border-dashed border-line-strong" />
                <LocationIcon size={16} className="shrink-0 text-terracotta" />
              </div>

              {/* Fields */}
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <label className={fieldClass}>
                  <span className={fieldLabel}>{c.routeFinder.from}</span>
                  <select
                    name="from"
                    value={fromId}
                    onChange={(e) => {
                      setFromId(e.target.value)
                      setFormError(null)
                    }}
                    className={selectClass}
                  >
                    <option value={CURRENT}>{c.routeFinder.myLocation}</option>
                    {sortedLandmarks.length > 0 && (
                      <optgroup label={c.routeFinder.landmarks}>
                        {sortedLandmarks.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <ChevronDownOutlineIcon
                    size={18}
                    aria-hidden
                    className="pointer-events-none absolute right-3 bottom-3 text-ink-muted"
                  />
                </label>

                <label className={fieldClass}>
                  <span className={fieldLabel}>{c.routeFinder.to}</span>
                  <select
                    name="to"
                    value={toId}
                    disabled={landmarks.isPending}
                    onChange={(e) => {
                      setToId(e.target.value)
                      setFormError(null)
                    }}
                    className={selectClass}
                  >
                    <option value="" disabled>
                      {landmarks.isPending ? c.routeFinder.loadingLandmarks : c.routeFinder.chooseDestination}
                    </option>
                    {sortedLandmarks.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDownOutlineIcon
                    size={18}
                    aria-hidden
                    className="pointer-events-none absolute right-3 bottom-3 text-ink-muted"
                  />
                </label>
              </div>
            </div>

            {usingLocation && geo.status !== 'ready' && !locationProblem && (
              <p className="flex items-start gap-2 text-xs leading-[1.125rem] text-ink-body">
                <InformationCircleOutlineIcon size={16} aria-hidden className="mt-px shrink-0 text-navy" />
                <span>{c.routeFinder.locationNote}</span>
              </p>
            )}

            {(formError || locationProblem) && (
              <p
                role="alert"
                className="rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-sm font-semibold text-danger"
              >
                {formError ?? locationProblem}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`touch-target flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy px-6 text-base leading-6 font-bold text-on-navy shadow-navy transition-colors hover:bg-navy-pressed disabled:opacity-60 ${focus}`}
            >
              <CompassOutlineIcon size={20} aria-hidden />
              <span>{locating ? c.routeFinder.locating : commute.isPending ? c.routeFinder.finding : c.routeFinder.findRoute}</span>
            </button>
          </form>
          {landmarks.isError && <ErrorMessage error={landmarks.error} onRetry={() => void landmarks.refetch()} />}
        </section>

        {/* Suggested Route Section */}
        <section aria-labelledby="suggested-route-heading" className="flex flex-col gap-4 px-6">
          <div>
            <h2 id="suggested-route-heading" className="text-2xl leading-8 font-bold text-ink">
              {s.heading}
            </h2>
            <p className="text-sm leading-5 text-ink-muted">
              {result ? s.subheadingTo(result.destination.name) : s.subheading}
            </p>
          </div>

          <div aria-live="polite" aria-busy={commute.isPending}>
            {commute.isIdle && (
              <p className="rounded-2xl border border-ivory-line bg-ivory-surface p-4 text-sm leading-5 text-ink-body shadow-card">
                {s.intro}
              </p>
            )}
            {commute.isPending && <Loading label={c.routeFinder.finding} />}
            {commute.isError && (
              <div className="-mx-5">
                <ErrorMessage
                  error={commuteError(commute.error, c)}
                  onRetry={commute.variables ? () => search(commute.variables) : undefined}
                />
              </div>
            )}
            {result &&
              (result.routes.length === 0 ? (
                <div className="-mx-5">
                  <EmptyState icon={<BusOutlineIcon size={32} aria-hidden />} title={s.noRoutesTitle}>
                    {s.noRoutesBody}
                  </EmptyState>
                </div>
              ) : (
                <RouteCard
                  result={result}
                  index={Math.min(routeIndex, result.routes.length - 1)}
                  onSelect={setRouteIndex}
                  c={c}
                />
              ))}
          </div>
        </section>

        {/* Modes of Transport Section */}
        <section aria-labelledby="transport-modes-heading" className="flex flex-col gap-4 px-6">
          <div>
            <h2 id="transport-modes-heading" className="text-2xl leading-8 font-bold text-ink">
              {c.modes.heading}
            </h2>
            <p className="text-sm leading-5 text-ink-muted">{c.modes.subheading}</p>
          </div>

          <ul className="flex flex-col gap-3">
            {transportModes.map((mode) => (
              <li
                key={mode.id}
                className={`flex items-start gap-4 rounded-2xl bg-ivory-surface p-4 shadow-card ${
                  mode.recommended ? 'border-[1.5px] border-navy' : 'border border-ivory-line'
                }`}
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sage-soft text-sage-deep">
                  {mode.icon}
                </span>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  {mode.recommended && (
                    <p className="text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.1em] text-terracotta-ink uppercase">
                      {c.modes.localFavourite}
                    </p>
                  )}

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

function RouteCard({
  result,
  index,
  onSelect,
  c,
}: {
  result: CommuteResult
  index: number
  onSelect: (index: number) => void
  c: C
}) {
  const s = c.suggestedRoute
  const route = result.routes[index]
  const segments = segmentsOf(route)
  const agencies = agenciesOf(route)
  const duration = (seconds: number) => s.duration(minutesOf(seconds))
  const distance = (meters: number) => formatDistance(Math.round(meters)) ?? ''
  const destinationName = result.destination.name

  const steps = segments.map((segment, i) => {
    if (segment.kind === 'walk') {
      const next = segments[i + 1]
      const target = next?.kind === 'transit' ? (next.transit.departureStop ?? destinationName) : destinationName
      const last = i === segments.length - 1
      return {
        id: `walk-${i}`,
        icon: last ? <LocationIcon size={18} aria-hidden /> : <FootstepsIcon size={18} aria-hidden />,
        discClass: last ? 'bg-ivory text-terracotta' : 'bg-sage-soft text-sage-deep',
        title: s.walkTo(target),
        body: s.walkBody(distance(segment.distanceMeters), duration(segment.durationSeconds)),
      }
    }
    const tr = segment.transit
    const vehicle = s.vehicle[vehicleKind(tr.vehicleType)]
    const details = [
      tr.departureStop && tr.arrivalStop ? s.fromTo(tr.departureStop, tr.arrivalStop) : null,
      tr.headsign ? s.towards(tr.headsign) : null,
      tr.stopCount ? s.stops(tr.stopCount) : null,
      duration(segment.durationSeconds),
    ].filter(Boolean)
    return {
      id: `transit-${i}`,
      icon: <BusOutlineIcon size={18} aria-hidden />,
      discClass: 'bg-sage-soft text-sage-deep',
      title: s.ride(vehicle, tr.lineCode ?? tr.lineName),
      body: details.join(' · '),
    }
  })

  return (
    <div className="flex flex-col gap-3">
      {result.routes.length > 1 && (
        <div role="group" aria-label={s.options} className="no-scrollbar -mx-6 flex gap-2 overflow-x-auto px-6">
          {result.routes.map((r, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === index}
              onClick={() => onSelect(i)}
              className={`flex min-h-12 shrink-0 items-center rounded-full border px-4 text-sm font-bold transition-colors ${focus} ${
                i === index
                  ? 'border-navy bg-navy text-on-navy'
                  : 'border-ivory-line bg-ivory-surface text-ink-body hover:border-navy'
              }`}
            >
              {s.option(i + 1, duration(r.durationSeconds))}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-4 rounded-2xl border border-ivory-line bg-ivory-surface p-4 shadow-card">
        {/* Summary Stats */}
        <dl className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="flex flex-col">
            <dt className="order-2 text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.05em] text-ink-muted uppercase">
              {s.travelTime}
            </dt>
            <dd className="order-1 font-mono text-xl leading-7 font-bold text-ink">{duration(route.durationSeconds)}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="order-2 text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.05em] text-ink-muted uppercase">
              {s.totalFare}
            </dt>
            <dd
              className={`order-1 font-mono leading-7 font-bold ${route.fareText ? 'text-xl text-ink' : 'text-base text-ink-muted'}`}
            >
              {route.fareText ?? s.fareUnknown}
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="order-2 text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.05em] text-ink-muted uppercase">
              {s.walking}
            </dt>
            <dd className="order-1 font-mono text-xl leading-7 font-bold text-ink">{distance(walkingMeters(route))}</dd>
          </div>
        </dl>

        <div className="h-px w-full bg-ivory-line" />

        {/* Route Steps */}
        <ol className="flex flex-col">
          {steps.map((step, i) => {
            const isLast = i === steps.length - 1
            return (
              <li key={step.id} className="flex items-start gap-3">
                <div className="flex flex-col items-center self-stretch">
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${step.discClass}`}>
                    {step.icon}
                  </span>
                  {!isLast && <span className="w-0.5 flex-1 bg-ivory-line" />}
                </div>
                <div className={`min-w-0 flex-1 pt-1 ${isLast ? '' : 'pb-4'}`}>
                  <h3 className="text-base leading-6 font-bold text-ink">{step.title}</h3>
                  <p className="text-sm leading-5 text-ink-body">{step.body}</p>
                </div>
              </li>
            )
          })}
        </ol>

        {!route.fareText && <p className="text-xs leading-[1.125rem] text-ink-muted">{s.fareUnknownNote}</p>}

        {/* Google Routes terms: credit Google and every transit operator shown. */}
        <div className="flex flex-col gap-1 border-t border-ivory-line pt-3 text-xs leading-[1.125rem] text-ink-muted">
          <p>{s.attribution}</p>
          {agencies.length > 0 && (
            <p>
              {s.operatedBy}{' '}
              {agencies.map((agency, i) => (
                <span key={agency.name}>
                  {i > 0 && ', '}
                  {agency.uri ? (
                    <a
                      href={agency.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex min-h-12 items-center font-semibold text-navy underline ${focus}`}
                    >
                      {agency.name}
                    </a>
                  ) : (
                    agency.name
                  )}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
