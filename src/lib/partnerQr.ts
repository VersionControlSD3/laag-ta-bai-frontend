/**
 * Parses a scanned QR payload or manually entered store code into a partner `qrToken`.
 *
 * Accepts:
 * - Full partner URLs: `https://<host>/partner/<qrToken>` (with optional trailing slash / query / hash)
 * - Relative partner paths: `/partner/<qrToken>` or `partner/<qrToken>`
 * - Raw QR tokens matching the API's `^[A-Za-z0-9_-]{8,64}$` contract (e.g. `Jh6K3TSQebJOJy5W`)
 */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{8,64}$/

export function extractPartnerQrToken(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null

  if (TOKEN_PATTERN.test(value)) return value

  // Try URL parsing (supports both http(s)://... and relative /partner/...)
  try {
    const url = value.startsWith('http://') || value.startsWith('https://')
      ? new URL(value)
      : new URL(value.startsWith('/') ? value : `/${value}`, 'https://laagtabai.local')

    const segments = url.pathname.split('/').filter(Boolean)
    const partnerIndex = segments.findIndex((s) => s.toLowerCase() === 'partner')
    if (partnerIndex !== -1 && segments.length === partnerIndex + 2) {
      const candidate = segments[partnerIndex + 1]
      if (TOKEN_PATTERN.test(candidate)) return candidate
    }
  } catch {
    return null
  }

  return null
}

/** Formats a partner offer discount value for display (e.g. "10% OFF" or "₱50 OFF"). */
export function formatOfferDiscount(discountType: 'percent' | 'fixed', discountValue: number): string {
  if (discountType === 'percent') return `${discountValue}% OFF`
  return `₱${discountValue} OFF`
}

/** Formats remaining milliseconds into `MM:SS`. Returns `00:00` when expired. */
export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}
