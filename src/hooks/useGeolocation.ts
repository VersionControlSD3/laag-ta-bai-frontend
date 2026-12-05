import { useCallback, useState } from 'react'
import { readJson, writeJson } from '@/lib/storage'

export type GeoState = {
  status: 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable'
  coords: { lat: number; lng: number } | null
  /** Key of `t.common.location`. */
  error: 'unsupported' | 'denied' | 'failed' | null
}

export const GRANTED_KEY = 'location-rationale-accepted'

/**
 * Location is requested only after the traveler accepts an in-app rationale
 * (SRS 3.5.3.1). Callers use coordinates for nearby landmarks, scan verification,
 * or transit directions when the traveler selects their current location.
 */
export function useGeolocation({ maximumAge = 60_000 } = {}) {
  const [state, setState] = useState<GeoState>({ status: 'idle', coords: null, error: null })
  const rationaleAccepted = readJson(GRANTED_KEY, false)

  /** Asks for the position; `onReady` runs with the coordinates once they arrive. */
  const locate = useCallback(async (onReady?: (coords: NonNullable<GeoState['coords']>) => void): Promise<GeoState['coords']> => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'unavailable', coords: null, error: 'unsupported' })
      return null
    }
    writeJson(GRANTED_KEY, true)
    setState((s) => ({ ...s, status: 'locating' }))
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = { lat: position.coords.latitude, lng: position.coords.longitude }
          setState({ status: 'ready', coords, error: null })
          resolve(coords)
          onReady?.(coords)
        },
        (error) => {
          const denied = error.code === error.PERMISSION_DENIED
          setState({ status: denied ? 'denied' : 'unavailable', coords: null, error: denied ? 'denied' : 'failed' })
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: 10_000, maximumAge },
      )
    })
  }, [maximumAge])
  const request = useCallback(() => locate(), [locate])

  return { ...state, rationaleAccepted, request, locate }
}
