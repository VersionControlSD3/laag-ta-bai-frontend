import type { CommuteRoute, CommuteTransit } from '@/api/types'

export type CommuteSegment =
  | { kind: 'walk'; distanceMeters: number; durationSeconds: number }
  | { kind: 'transit'; distanceMeters: number; durationSeconds: number; transit: CommuteTransit }

/**
 * Google returns one step per turn while walking. Runs of non-transit steps become one walk
 * segment, so a route reads "walk → ride → walk" instead of a list of street turns.
 */
export function segmentsOf(route: CommuteRoute): CommuteSegment[] {
  const segments: CommuteSegment[] = []
  for (const step of route.steps) {
    if (step.transit) {
      segments.push({
        kind: 'transit',
        distanceMeters: step.distanceMeters,
        durationSeconds: step.durationSeconds,
        transit: step.transit,
      })
      continue
    }
    const last = segments.at(-1)
    if (last?.kind === 'walk') {
      last.distanceMeters += step.distanceMeters
      last.durationSeconds += step.durationSeconds
    } else {
      segments.push({ kind: 'walk', distanceMeters: step.distanceMeters, durationSeconds: step.durationSeconds })
    }
  }
  return segments.filter((segment) => segment.kind === 'transit' || segment.distanceMeters > 0)
}

export function walkingMeters(route: CommuteRoute): number {
  return route.steps.reduce((total, step) => total + (step.transit ? 0 : step.distanceMeters), 0)
}

/** Whole minutes, at least 1, for display. */
export function minutesOf(seconds: number): number {
  return Math.max(1, Math.round(seconds / 60))
}

/** Transit operators to credit, as Google requires; duplicates across legs are dropped. */
export function agenciesOf(route: CommuteRoute): { name: string; uri: string | null }[] {
  const seen = new Map<string, string | null>()
  for (const step of route.steps) {
    for (const agency of step.transit?.agencies ?? []) {
      if (agency.name && !seen.has(agency.name)) seen.set(agency.name, agency.uri)
    }
  }
  return [...seen].map(([name, uri]) => ({ name, uri }))
}

/** Google vehicle types (`transitLine.vehicle.type`) grouped into the labels the app names. */
export function vehicleKind(type: string | null): 'bus' | 'jeepney' | 'ferry' | 'other' {
  switch (type) {
    case 'BUS':
    case 'INTERCITY_BUS':
    case 'TROLLEYBUS':
      return 'bus'
    // Google files Philippine jeepneys under shared taxis.
    case 'SHARE_TAXI':
      return 'jeepney'
    case 'FERRY':
      return 'ferry'
    default:
      return 'other'
  }
}
