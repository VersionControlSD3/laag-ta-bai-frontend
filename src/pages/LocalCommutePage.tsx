import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router'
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
import { useT } from '@/i18n'

type CommuteLocationState = {
  from?: string
  to?: string
}

/**
 * Figma "Local Commute Page" (31b · Local Commute, /commute, node 326:937 / 325:429):
 * TopNavbar, Route Finder card (From / To fields + Find Route button), Suggested Route card
 * (Travel Time / Total Fare / Walking stats + 3 step-by-step markers), Modes of Transport list
 * (Jeepney recommended + Tricycle + E-Bike / E-Trike + Taxi / Grab), and Daily Tips horizontal rail.
 */
export default function LocalCommutePage() {
  const c = useT().commute
  const location = useLocation()
  const state = (location.state ?? null) as CommuteLocationState | null

  const [fromDraft, setFromDraft] = useState(() => state?.from?.trim() || c.routeFinder.defaultFrom)
  const [toDraft, setToDraft] = useState(() => state?.to?.trim() || c.routeFinder.defaultTo)
  const [activeRoute, setActiveRoute] = useState(() => ({
    from: state?.from?.trim() || c.routeFinder.defaultFrom,
    to: state?.to?.trim() || c.routeFinder.defaultTo,
  }))

  function handleFindRoute(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const nextFrom = fromDraft.trim() || c.routeFinder.defaultFrom
    const nextTo = toDraft.trim() || c.routeFinder.defaultTo
    setFromDraft(nextFrom)
    setToDraft(nextTo)
    setActiveRoute({ from: nextFrom, to: nextTo })
  }

  const steps = [
    {
      id: 'highway',
      icon: <FootstepsIcon size={18} />,
      discClass: 'bg-sage-soft text-sage-deep',
      title: c.suggestedRoute.steps.highwayTitle,
      body: c.suggestedRoute.steps.highwayBody,
    },
    {
      id: 'jeepney',
      icon: <BusOutlineIcon size={18} />,
      discClass: 'bg-sage-soft text-sage-deep',
      title: c.suggestedRoute.steps.jeepneyTitle,
      body: c.suggestedRoute.steps.jeepneyBody,
    },
    {
      id: 'destination',
      icon: <LocationIcon size={18} />,
      discClass: 'bg-ivory text-terracotta',
      title: c.suggestedRoute.steps.walkToDestination(activeRoute.to),
      body: c.suggestedRoute.steps.destinationBody,
    },
  ]

  const transportModes = [
    {
      id: 'jeepney',
      recommended: true,
      icon: <BusOutlineIcon size={24} />,
      name: c.modes.jeepney.name,
      fare: c.modes.jeepney.fare,
      body: c.modes.jeepney.body,
    },
    {
      id: 'tricycle',
      recommended: false,
      icon: <BicycleOutlineIcon size={24} />,
      name: c.modes.tricycle.name,
      fare: c.modes.tricycle.fare,
      body: c.modes.tricycle.body,
    },
    {
      id: 'ebike',
      recommended: false,
      icon: <FlashOutlineIcon size={24} />,
      name: c.modes.ebike.name,
      fare: c.modes.ebike.fare,
      body: c.modes.ebike.body,
    },
    {
      id: 'taxi',
      recommended: false,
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
        {/* Route Finder Card */}
        <section aria-label={c.routeFinder.heading} className="px-6">
          <form
            onSubmit={handleFindRoute}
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
                <label className="flex flex-col gap-0.5 rounded-xl bg-ivory px-4 py-2.5 focus-within:ring-2 focus-within:ring-navy">
                  <span className="text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.05em] text-ink-muted uppercase">
                    {c.routeFinder.from}
                  </span>
                  <input
                    type="text"
                    name="from"
                    value={fromDraft}
                    onChange={(e) => setFromDraft(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-base leading-6 font-medium text-ink focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-0.5 rounded-xl bg-ivory px-4 py-2.5 focus-within:ring-2 focus-within:ring-navy">
                  <span className="text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.05em] text-ink-muted uppercase">
                    {c.routeFinder.to}
                  </span>
                  <input
                    type="text"
                    name="to"
                    value={toDraft}
                    onChange={(e) => setToDraft(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-base leading-6 font-medium text-ink focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              className={`touch-target flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy px-6 text-base leading-6 font-bold text-on-navy shadow-navy transition-colors hover:bg-navy-pressed ${focus}`}
            >
              <CompassOutlineIcon size={20} />
              <span>{c.routeFinder.findRoute}</span>
            </button>
          </form>
        </section>

        {/* Suggested Route Section */}
        <section aria-labelledby="suggested-route-heading" className="flex flex-col gap-4 px-6">
          <div>
            <h2 id="suggested-route-heading" className="text-2xl leading-8 font-bold text-ink">
              {c.suggestedRoute.heading}
            </h2>
            <p className="text-sm leading-5 text-ink-muted">{c.suggestedRoute.subheading}</p>
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-ivory-line bg-ivory-surface p-4 shadow-card">
            {/* Summary Stats */}
            <dl className="flex items-start justify-between gap-2">
              <div className="flex flex-col">
                <dt className="order-2 text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.05em] text-ink-muted uppercase">
                  {c.suggestedRoute.travelTime}
                </dt>
                <dd className="order-1 font-mono text-xl leading-7 font-bold text-ink">
                  {c.suggestedRoute.travelTimeValue}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="order-2 text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.05em] text-ink-muted uppercase">
                  {c.suggestedRoute.totalFare}
                </dt>
                <dd className="order-1 font-mono text-xl leading-7 font-bold text-ink">
                  {c.suggestedRoute.totalFareValue}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="order-2 text-[0.625rem] leading-[0.875rem] font-bold tracking-[0.05em] text-ink-muted uppercase">
                  {c.suggestedRoute.walking}
                </dt>
                <dd className="order-1 font-mono text-xl leading-7 font-bold text-ink">
                  {c.suggestedRoute.walkingValue}
                </dd>
              </div>
            </dl>

            <div className="h-px w-full bg-ivory-line" />

            {/* Route Steps */}
            <ol className="flex flex-col">
              {steps.map((step, index) => {
                const isLast = index === steps.length - 1
                return (
                  <li key={step.id} className="flex items-start gap-3">
                    <div className="flex flex-col items-center self-stretch">
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-full ${step.discClass}`}
                      >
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
          </div>
        </section>

        {/* Modes of Transport Section */}
        <section aria-labelledby="transport-modes-heading" className="flex flex-col gap-4 px-6">
          <h2 id="transport-modes-heading" className="text-2xl leading-8 font-bold text-ink">
            {c.modes.heading}
          </h2>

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
                      {c.modes.bestForTrip}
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
