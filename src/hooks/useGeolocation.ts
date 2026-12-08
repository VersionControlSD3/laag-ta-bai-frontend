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
 * (SRS 3.5.3.1). Coordinates stay in the browser and are sent to the API only
 * for distance sorting, scan verification, commute routing, and partner store
 * redemption proximity checks (SRS 3.5.3.2).
 */
export function useGeolocation({ maximumAge = 60_000 } = {}) {
  const [state, setState] = useState<GeoState>({ status: 'idle', coords: null, error: null })
  const rationaleAccepted = readJson(GRANTED_KEY, false)

  /** Asks for the position; `onReady` runs with the coordinates once they arrive. */
  const locate = useCallback((onReady?: (coords: { lat: number; lng: number }) => void) => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'unavailable', coords: null, error: 'unsupported' })
      return
    }
    writeJson(GRANTED_KEY, true)
    setState((s) => ({ ...s, status: 'locating' }))
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = { lat: position.coords.latitude, lng: position.coords.longitude }
        setState({ status: 'ready', coords, error: null })
        onReady?.(coords)
      },
      (error) =>
        setState({
          status: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable',
          coords: null,
          error: error.code === error.PERMISSION_DENIED ? 'denied' : 'failed',
        }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge },
    )
  }, [maximumAge])
  const request = useCallback(() => locate(), [locate])

  return { ...state, rationaleAccepted, request, locate }
}
