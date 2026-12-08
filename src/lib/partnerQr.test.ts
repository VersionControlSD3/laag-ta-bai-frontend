import { describe, expect, it } from 'vitest'
import { extractPartnerQrToken, formatCountdown, formatOfferDiscount } from './partnerQr'

describe('extractPartnerQrToken', () => {
  it('extracts tokens from full partner URLs', () => {
    expect(extractPartnerQrToken('https://laagtabai.vercel.app/partner/Jh6K3TSQebJOJy5W')).toBe('Jh6K3TSQebJOJy5W')
    expect(extractPartnerQrToken('https://example.com/partner/SJgWyOxmwbyH641c/')).toBe('SJgWyOxmwbyH641c')
    expect(extractPartnerQrToken('http://localhost:5173/partner/Jh6K3TSQebJOJy5W?ref=standee')).toBe('Jh6K3TSQebJOJy5W')
  })

  it('extracts tokens from relative paths and raw tokens', () => {
    expect(extractPartnerQrToken('/partner/Jh6K3TSQebJOJy5W')).toBe('Jh6K3TSQebJOJy5W')
    expect(extractPartnerQrToken('  Jh6K3TSQebJOJy5W  ')).toBe('Jh6K3TSQebJOJy5W')
  })

  it('rejects non-partner URLs and invalid tokens', () => {
    expect(extractPartnerQrToken('https://example.com/landmarks/magellans-cross')).toBeNull()
    expect(extractPartnerQrToken('short')).toBeNull()
    expect(extractPartnerQrToken('https://example.com/partner/bad!token')).toBeNull()
    expect(extractPartnerQrToken('')).toBeNull()
  })
})

describe('formatOfferDiscount', () => {
  it('formats percent and fixed peso offers', () => {
    expect(formatOfferDiscount('percent', 10)).toBe('10% OFF')
    expect(formatOfferDiscount('fixed', 50)).toBe('₱50 OFF')
  })
})

describe('formatCountdown', () => {
  it('formats remaining milliseconds as MM:SS and clamps negatives to 00:00', () => {
    expect(formatCountdown(15 * 60 * 1000)).toBe('15:00')
    expect(formatCountdown(4 * 60 * 1000 + 5 * 1000)).toBe('04:05')
    expect(formatCountdown(-5000)).toBe('00:00')
  })
})
