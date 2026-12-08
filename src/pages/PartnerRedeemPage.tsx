import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '@/api/client'
import { useMyRedemptions, usePartnerByQr, useRedeemOffer } from '@/api/hooks'
import type { PartnerOffer, Redemption } from '@/api/types'
import {
  ArrowBackIcon,
  CheckmarkCircleOutlineIcon,
  CheckmarkIcon,
  LocationOutlineIcon,
  QrCodeOutlineIcon,
  SparklesIcon,
  TimeOutlineIcon,
} from '@/components/icons/ionicons'
import { ErrorMessage, Loading } from '@/components/StateMessage'
import { useAuth } from '@/features/auth/AuthContext'
import { formatNumber } from '@/features/mastery/progress'
import { useGeolocation } from '@/hooks/useGeolocation'
import { useT, type Messages } from '@/i18n'
import { formatCountdown, formatOfferDiscount } from '@/lib/partnerQr'

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy'

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `redeem-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

function redemptionErrorText(err: unknown, r: Messages['rewards']): string {
  if (!(err instanceof ApiError)) return r.errors.generic
  switch (err.code) {
    case 'location_required':
      return r.errors.locationRequired
    case 'too_far': {
      const dist = typeof err.details?.distanceMeters === 'number' ? Math.round(err.details.distanceMeters) : undefined
      const max =
        typeof err.details?.maxDistanceMeters === 'number' ? Math.round(err.details.maxDistanceMeters) : undefined
      return r.errors.tooFar(dist, max)
    }
    case 'insufficient_xp':
      return r.errors.insufficientXp
    case 'already_redeemed_today':
      return r.errors.alreadyRedeemedToday
    case 'not_found':
      return r.errors.notFound
    default:
      return err.message || r.errors.generic
  }
}

/**
 * 38c · Redeem XP Discount — Store Matched & Voucher (/partner/:qrToken).
 * Reached either from the in-app QR scanner (/mastery/redeem) or directly via phone camera URL.
 */
export default function PartnerRedeemPage() {
  const { qrToken } = useParams()
  // Key by qrToken so navigating directly between partner QR routes resets voucher, balance, and idempotency state.
  return <PartnerRedeemView key={qrToken ?? ''} qrToken={qrToken} />
}

function PartnerRedeemView({ qrToken }: { qrToken: string | undefined }) {
  const auth = useAuth()
  const t = useT()
  const r = t.rewards
  const geo = useGeolocation()

  const partnerQuery = usePartnerByQr(qrToken)
  const myRedemptions = useMyRedemptions()
  const redeem = useRedeemOffer()

  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null)
  const [claimedVoucher, setClaimedVoucher] = useState<Redemption | null>(null)
  const [claimedBalance, setClaimedBalance] = useState<number | null>(null)
  const [claimedOfferIds, setClaimedOfferIds] = useState<string[]>([])
  const pendingKeyRef = useRef<{ offerId: string; key: string } | null>(null)

  const data = partnerQuery.data
  const signedIn = auth.status === 'signed-in'

  const xpBalance = claimedBalance ?? data?.xpBalance ?? null
  const redeemedToday = useMemo(
    () => new Set([...(data?.redeemedTodayOfferIds ?? []), ...claimedOfferIds]),
    [data?.redeemedTodayOfferIds, claimedOfferIds],
  )

  // Prefer the freshly claimed voucher (scoped to this partner), otherwise any still-active voucher for this partner.
  const partnerId = data?.partner.id
  const activeVoucher = useMemo(() => {
    if (claimedVoucher && (!partnerId || claimedVoucher.partnerId === partnerId)) return claimedVoucher
    if (!partnerId || !myRedemptions.data) return null
    return myRedemptions.data.find((v) => v.partnerId === partnerId && v.active) ?? null
  }, [claimedVoucher, partnerId, myRedemptions.data])

  const effectiveSelectedId = useMemo(() => {
    const offers = data?.offers ?? []
    if (offers.length === 0) return null
    const isRedeemable = (o: PartnerOffer) => !redeemedToday.has(o.id) && (xpBalance === null || xpBalance >= o.xpCost)
    if (selectedOfferId) {
      const existing = offers.find((o) => o.id === selectedOfferId)
      if (existing && isRedeemable(existing)) return existing.id
    }
    const firstRedeemable = offers.find(isRedeemable)
    if (signedIn) return firstRedeemable?.id ?? null
    return (firstRedeemable ?? offers[0]).id
  }, [data?.offers, redeemedToday, selectedOfferId, signedIn, xpBalance])

  const selectedOffer = data?.offers.find((o) => o.id === effectiveSelectedId) ?? null
  const selectedAlreadyRedeemed = selectedOffer ? redeemedToday.has(selectedOffer.id) : false
  const selectedAffordable =
    selectedOffer !== null && xpBalance !== null && xpBalance >= selectedOffer.xpCost && !selectedAlreadyRedeemed

  const needsLocation = Boolean(data?.partner.maxRedeemDistanceMeters !== null && data?.partner.maxRedeemDistanceMeters !== undefined)

  const submitRedemption = (offer: PartnerOffer, coords = geo.coords) => {
    if (!qrToken) return
    // Reuse the same idempotencyKey if the user retries the same offer after an error; fresh key on new selection.
    if (!pendingKeyRef.current || pendingKeyRef.current.offerId !== offer.id) {
      pendingKeyRef.current = { offerId: offer.id, key: createIdempotencyKey() }
    }
    const idempotencyKey = pendingKeyRef.current.key
    redeem.mutate(
      {
        qrToken,
        offerId: offer.id,
        idempotencyKey,
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
      },
      {
        onSuccess: (res) => {
          pendingKeyRef.current = null
          setClaimedOfferIds((prev) => (prev.includes(offer.id) ? prev : [...prev, offer.id]))
          setClaimedVoucher(res.redemption)
          setClaimedBalance(res.xpBalance)
        },
        onError: (err) => {
          // If the server rejected the key as reused for another offer or non-retryable conflict, rotate next time.
          if (err instanceof ApiError && err.code === 'idempotency_key_reused') {
            pendingKeyRef.current = null
          }
        },
      },
    )
  }

  const onClaim = () => {
    if (!selectedOffer || !signedIn || !selectedAffordable || redeem.isPending || geo.status === 'locating') return
    if (needsLocation && !geo.coords) {
      geo.locate((coords) => submitRedemption(selectedOffer, coords))
      return
    }
    submitRedemption(selectedOffer)
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-ivory text-ink">
      {/* Top Navbar */}
      <header className="flex items-center justify-between gap-2 rounded-b-3xl border-b border-ivory-line bg-ivory-surface px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3.5 shadow-card">
        <Link
          to="/mastery/redeem"
          aria-label={r.backToScanner}
          className={`flex size-12 shrink-0 items-center justify-center rounded-full text-navy transition-colors hover:bg-navy-soft ${focusRing}`}
        >
          <ArrowBackIcon size={20} />
        </Link>
        <h1 className="font-display text-lg leading-6 font-bold tracking-tight text-navy">{r.redeemTitle}</h1>
        <span className="size-12 shrink-0" aria-hidden />
      </header>

      <main className="flex flex-1 flex-col gap-5 px-5 py-5 pb-[max(2rem,env(safe-area-inset-bottom))]">
        {partnerQuery.isPending ? (
          <Loading />
        ) : partnerQuery.isError || !data ? (
          partnerQuery.error instanceof ApiError && partnerQuery.error.status === 404 ? (
            <section className="flex flex-col items-center gap-3 rounded-3xl border border-ivory-line bg-ivory-surface p-6 text-center shadow-card">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-terracotta-soft text-terracotta-ink">
                <QrCodeOutlineIcon size={24} />
              </div>
              <h2 className="font-display text-xl font-bold text-ink">{r.storeNotFoundTitle}</h2>
              <p className="text-sm leading-5 text-ink-muted">{r.storeNotFoundBody}</p>
              <Link
                to="/mastery/redeem"
                className={`mt-2 flex min-h-12 items-center justify-center rounded-full bg-navy px-6 text-sm font-bold text-on-navy transition-colors hover:bg-navy-pressed ${focusRing}`}
              >
                {r.scanAnotherQr}
              </Link>
            </section>
          ) : (
            <ErrorMessage error={partnerQuery.error} onRetry={() => void partnerQuery.refetch()} />
          )
        ) : (
          <>
            {/* Verified Partner Store Card */}
            <section className="flex items-center gap-3.5 rounded-3xl border border-ivory-line bg-ivory-surface p-4 shadow-card">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-terracotta-soft text-terracotta-ink">
                <QrCodeOutlineIcon size={24} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 className="truncate font-display text-lg leading-6 font-bold text-ink">{data.partner.name}</h2>
                <p className="truncate text-xs leading-4 text-ink-muted">{data.partner.address}</p>
              </div>
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-sage-soft px-2.5 py-1 text-[0.6875rem] leading-4 font-bold text-sage-deep">
                <CheckmarkCircleOutlineIcon size={13} aria-hidden />
                {r.qrVerified}
              </span>
            </section>

            {/* Sign-in Prompt for Guests */}
            {!signedIn && (
              <section className="flex flex-col gap-2.5 rounded-2xl border border-ivory-line bg-ivory-surface p-4">
                <h3 className="text-sm font-bold text-ink">{r.signInPromptTitle}</h3>
                <p className="text-xs leading-5 text-ink-muted">{r.signInPromptBody}</p>
                <Link
                  to="/login"
                  className={`mt-1 flex min-h-12 items-center justify-center self-start rounded-full bg-navy px-5 text-xs font-bold text-on-navy transition-colors hover:bg-navy-pressed ${focusRing}`}
                >
                  {t.common.signIn}
                </Link>
              </section>
            )}

            {/* Offer Selection */}
            <section className="flex flex-col gap-3" aria-labelledby="offers-heading">
              <div className="flex items-center justify-between gap-2">
                <h3 id="offers-heading" className="text-base font-bold text-ink">
                  {r.chooseTier}
                </h3>
                {xpBalance !== null && (
                  <span className="rounded-full bg-navy-soft px-3 py-1 font-mono text-xs leading-4 font-bold text-navy">
                    {r.xpAvailable(formatNumber(xpBalance))}
                  </span>
                )}
              </div>

              {data.offers.length === 0 ? (
                <p className="rounded-2xl border border-ivory-line bg-ivory-surface p-4 text-sm text-ink-muted">
                  {r.noOffers}
                </p>
              ) : (
                <div role="radiogroup" aria-labelledby="offers-heading" className="flex flex-col gap-2.5">
                  {data.offers.map((offer) => {
                    const isSelected = offer.id === effectiveSelectedId
                    const isRedeemed = redeemedToday.has(offer.id)
                    const shortage = xpBalance !== null && xpBalance < offer.xpCost ? offer.xpCost - xpBalance : 0
                    const disabled = isRedeemed || shortage > 0

                    return (
                      <button
                        key={offer.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected && !disabled}
                        disabled={disabled}
                        onClick={() => {
                          setSelectedOfferId(offer.id)
                          redeem.reset()
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                          isSelected && !disabled
                            ? 'border-2 border-navy bg-navy-soft/45'
                            : 'border-ivory-line bg-ivory-surface hover:bg-navy-soft/20'
                        } ${disabled ? 'cursor-not-allowed opacity-60' : ''} ${focusRing}`}
                      >
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base leading-5 font-extrabold text-ink">
                              {formatOfferDiscount(offer.discountType, offer.discountValue)}
                            </span>
                            <span className="font-mono text-xs leading-4 font-bold text-navy">
                              · {formatNumber(offer.xpCost)} XP
                            </span>
                            {isRedeemed && (
                              <span className="rounded-full bg-sage-soft px-2 py-0.5 text-[0.6875rem] font-bold text-sage-deep">
                                {r.redeemedToday}
                              </span>
                            )}
                            {!isRedeemed && shortage > 0 && (
                              <span className="rounded-full bg-ivory-deep px-2 py-0.5 text-[0.6875rem] font-semibold text-ink-muted">
                                {r.needsMoreXp(formatNumber(shortage))}
                              </span>
                            )}
                          </div>
                          <p className="text-sm leading-5 font-semibold text-ink">{offer.title}</p>
                          <p className="text-xs leading-4 text-ink-muted">{offer.description}</p>
                        </div>

                        <span
                          aria-hidden
                          className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${
                            isSelected && !disabled
                              ? 'border-navy bg-navy text-on-navy'
                              : 'border-ivory-line bg-transparent'
                          }`}
                        >
                          {isSelected && !disabled && <CheckmarkIcon size={14} />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Location verification helper when partner enforces distance */}
            {signedIn && needsLocation && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-ivory-line bg-ivory-surface px-4 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <LocationOutlineIcon size={18} className="mt-0.5 shrink-0 text-terracotta-ink" />
                    <p className="text-xs leading-4 text-ink-muted">
                      {geo.coords
                        ? r.locationReady
                        : r.locationRequiredNotice(data.partner.maxRedeemDistanceMeters!)}
                    </p>
                  </div>
                  {!geo.coords && (
                    <button
                      type="button"
                      onClick={() => geo.locate()}
                      disabled={geo.status === 'locating'}
                      className={`touch-target flex min-h-12 shrink-0 items-center justify-center rounded-full bg-navy-soft px-4 text-xs font-bold text-navy transition-colors hover:bg-navy/15 disabled:opacity-60 ${focusRing}`}
                    >
                      {geo.status === 'locating' ? r.locating : r.shareLocation}
                    </button>
                  )}
                </div>
                {geo.error && (
                  <p
                    role="alert"
                    className="rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-xs leading-5 font-semibold text-danger"
                  >
                    {t.common.location[geo.error]}
                  </p>
                )}
              </div>
            )}

            {signedIn && redeem.isError && (
              <p
                role="alert"
                className="rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-xs leading-5 font-semibold text-danger"
              >
                {redemptionErrorText(redeem.error, r)}
              </p>
            )}

            {/* Remaining balance + Claim CTA */}
            {signedIn && selectedOffer && (
              <div className="flex flex-col gap-3">
                {xpBalance !== null && selectedAffordable && (
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-xs font-medium text-ink-muted">{r.remainingAfter}</span>
                    <span className="font-mono text-sm font-bold text-ink">
                      {formatNumber(xpBalance - selectedOffer.xpCost)} XP
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onClaim}
                  disabled={!selectedAffordable || redeem.isPending || geo.status === 'locating'}
                  className={`flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-navy px-5 text-sm font-bold text-on-navy shadow-navy transition-colors hover:bg-navy-pressed disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                >
                  <SparklesIcon size={16} aria-hidden />
                  <span>
                    {geo.status === 'locating'
                      ? r.locating
                      : redeem.isPending
                        ? r.claiming
                        : r.claimButton(formatNumber(selectedOffer.xpCost), selectedOffer.title)}
                  </span>
                </button>

                <p className="text-center text-[0.6875rem] leading-4 text-ink-muted">{r.rankSafeNote}</p>
              </div>
            )}

            {/* Active Cashier Voucher Card */}
            {activeVoucher && <VoucherCard voucher={activeVoucher} fallbackStoreName={data.partner.name} />}
          </>
        )}
      </main>
    </div>
  )
}

function VoucherCard({ voucher, fallbackStoreName }: { voucher: Redemption; fallbackStoreName: string }) {
  const r = useT().rewards
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const remainingMs = Math.max(0, new Date(voucher.expiresAt).getTime() - now)
  const expired = remainingMs <= 0
  const storeName = voucher.partner?.name ?? fallbackStoreName
  const discountBadge = voucher.offer
    ? formatOfferDiscount(voucher.offer.discountType, voucher.offer.discountValue)
    : `${formatNumber(voucher.xpSpent)} XP`

  return (
    <section
      aria-live="polite"
      className={`flex flex-col gap-3 rounded-3xl border-2 border-dashed p-5 ${
        expired ? 'border-ivory-line bg-ivory-deep' : 'border-terracotta bg-terracotta-soft'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[0.6875rem] leading-4 font-extrabold tracking-[0.1em] text-terracotta-ink uppercase">
          {expired ? r.expiredVoucherEyebrow : r.activeVoucherEyebrow}
        </p>
        <span className="rounded-full bg-terracotta-ink px-2.5 py-1 font-mono text-[0.6875rem] leading-4 font-bold text-on-navy">
          {discountBadge}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-3">
        <p className="font-mono text-3xl leading-9 font-extrabold tracking-[0.18em] text-ink select-all">
          {voucher.code}
        </p>
        <span className="flex shrink-0 items-center gap-1 font-mono text-xs leading-4 font-bold text-terracotta-ink">
          <TimeOutlineIcon size={14} aria-hidden />
          {expired ? r.expired : r.timeLeft(formatCountdown(remainingMs))}
        </span>
      </div>

      <p className="text-xs leading-5 text-ink-body">
        {r.voucherInstruction(storeName, formatNumber(voucher.xpSpent))}
      </p>
    </section>
  )
}
