import { describe, expect, it } from 'vitest'
import type { CommuteRoute, CommuteTransit } from '@/api/types'
import { agenciesOf, minutesOf, segmentsOf, vehicleKind, walkingMeters } from './commute'

const transit = (agency: string): CommuteTransit => ({
  lineName: null,
  lineCode: '01K',
  vehicleType: 'BUS',
  headsign: null,
  departureStop: 'A',
  arrivalStop: 'B',
  departureTime: null,
  arrivalTime: null,
  stopCount: 3,
  agencies: [{ name: agency, uri: null }],
})

const route: CommuteRoute = {
  distanceMeters: 0,
  durationSeconds: 0,
  encodedPolyline: null,
  fareText: null,
  steps: [
    { travelMode: 'WALK', instruction: null, distanceMeters: 100, durationSeconds: 60, transit: null },
    { travelMode: 'WALK', instruction: null, distanceMeters: 50, durationSeconds: 30, transit: null },
    { travelMode: 'TRANSIT', instruction: null, distanceMeters: 2000, durationSeconds: 600, transit: transit('MyBus') },
    { travelMode: 'WALK', instruction: null, distanceMeters: 0, durationSeconds: 0, transit: null },
    { travelMode: 'TRANSIT', instruction: null, distanceMeters: 900, durationSeconds: 300, transit: transit('MyBus') },
  ],
}

describe('commute helpers', () => {
  it('merges walking steps and drops empty transfers', () => {
    expect(segmentsOf(route).map((s) => [s.kind, s.distanceMeters, s.durationSeconds])).toEqual([
      ['walk', 150, 90],
      ['transit', 2000, 600],
      ['transit', 900, 300],
    ])
    // The route object itself is not mutated.
    expect(route.steps[0].distanceMeters).toBe(100)
  })

  it('totals walking, rounds minutes and lists each operator once', () => {
    expect(walkingMeters(route)).toBe(150)
    expect(minutesOf(10)).toBe(1)
    expect(minutesOf(2460)).toBe(41)
    expect(agenciesOf(route)).toEqual([{ name: 'MyBus', uri: null }])
  })

  it('names Google vehicle types', () => {
    expect(vehicleKind('SHARE_TAXI')).toBe('jeepney')
    expect(vehicleKind('INTERCITY_BUS')).toBe('bus')
    expect(vehicleKind('FERRY')).toBe('ferry')
    expect(vehicleKind(null)).toBe('other')
  })
})
