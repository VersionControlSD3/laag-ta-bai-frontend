import { describe, expect, it } from 'vitest'
import { checkImageMeta } from './image'

const file = (type: string, size = 1000, name = 'photo') => ({ type, size, name })

describe('checkImageMeta', () => {
  it('accepts a 1280x720 JPEG', () => {
    expect(checkImageMeta(file('image/jpeg'), { width: 1280, height: 720 })).toEqual({ ok: true })
  })
  it('accepts portrait photos', () => {
    expect(checkImageMeta(file('image/png'), { width: 1080, height: 1920 }).ok).toBe(true)
  })
  it('accepts smaller and varied aspect-ratio photos (e.g. 1024x509, square, wide, 640x480, 800x600)', () => {
    expect(checkImageMeta(file('image/jpeg'), { width: 1024, height: 509 })).toEqual({ ok: true })
    expect(checkImageMeta(file('image/jpeg'), { width: 1080, height: 1080 })).toEqual({ ok: true })
    expect(checkImageMeta(file('image/jpeg'), { width: 1280, height: 500 })).toEqual({ ok: true })
    expect(checkImageMeta(file('image/jpeg'), { width: 640, height: 480 })).toEqual({ ok: true })
    expect(checkImageMeta(file('image/jpeg'), { width: 800, height: 600 })).toEqual({ ok: true })
    expect(checkImageMeta(file('image/jpeg'), { width: 480, height: 480 })).toEqual({ ok: true })
  })
  it('rejects low-resolution photos below 480px on the shortest side', () => {
    expect(checkImageMeta(file('image/jpeg'), { width: 200, height: 200 })).toEqual({
      ok: false,
      reason: 'dimensions',
    })
    expect(checkImageMeta(file('image/jpeg'), { width: 256, height: 256 })).toEqual({
      ok: false,
      reason: 'dimensions',
    })
    expect(checkImageMeta(file('image/jpeg'), { width: 479, height: 480 })).toEqual({
      ok: false,
      reason: 'dimensions',
    })
    expect(checkImageMeta(file('image/jpeg'), { width: 800, height: 200 })).toEqual({
      ok: false,
      reason: 'dimensions',
    })
  })
  it('rejects unsupported formats', () => {
    expect(checkImageMeta(file('image/gif'), null)).toEqual({ ok: false, reason: 'type' })
  })
  it('recognizes HEIC by extension when the browser gives no type', () => {
    expect(checkImageMeta(file('', 1000, 'IMG_0001.HEIC'), null).ok).toBe(true)
  })
  it('rejects files over 10 MB', () => {
    expect(checkImageMeta(file('image/jpeg', 11 * 1024 * 1024), null)).toEqual({ ok: false, reason: 'size' })
  })
})
