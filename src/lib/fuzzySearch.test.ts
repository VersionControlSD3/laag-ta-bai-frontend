import { describe, expect, it } from 'vitest'
import type { LandmarkSummary } from '@/api/types'
import { editDistance, fuzzySearchLandmarks, normalizeSearchText } from './fuzzySearch'

const make = (id: string, name: string, category: LandmarkSummary['category'], district: string, rating = 4.5): LandmarkSummary => ({
  id,
  name,
  category,
  district,
  latitude: 10.3,
  longitude: 123.9,
  imageUrl: null,
  admissionFee: 0,
  rating,
  visitCount: 10,
  estimatedVisitMinutes: 30,
  visitingHours: 'Open daily',
})

const catalog: LandmarkSummary[] = [
  make('basilica-santo-nino', 'Basilica Minore del Santo Niño', 'church', 'Cebu City (Downtown)', 4.9),
  make('casa-gorordo', 'Casa Gorordo Museum', 'museum', 'Parian, Cebu City', 4.6),
  make('taoist-temple', 'Cebu Taoist Temple', 'temple', 'Beverly Hills, Lahug', 4.6),
  make('fort-san-pedro', 'Fort San Pedro', 'fort', 'Cebu City (Pier Area)', 4.7),
  make('heritage-of-cebu-monument', 'Heritage of Cebu Monument', 'monument', 'Parian, Cebu City', 4.2),
  make('magellans-cross', "Magellan's Cross", 'monument', 'Cebu City (Downtown)', 4.8),
  make('museo-sugbo', 'Museo Sugbo', 'museum', 'Cebu City (Tejero)', 4.4),
  make('simala-shrine', 'Simala Shrine (Monastery of the Holy Eucharist)', 'church', 'Sibonga, Cebu', 4.8),
  make('sirao-garden', 'Sirao Garden', 'heritage_house', 'Busay, Cebu City', 4.5),
  make('temple-of-leah', 'Temple of Leah', 'temple', 'Busay, Cebu City', 4.5),
  make('yap-sandiego-house', 'Yap-Sandiego Ancestral House', 'heritage_house', 'Parian, Cebu City', 4.5),
]

const cebuanoCategories: Record<string, string> = {
  church: 'Simbahan',
  fort: 'Kuta',
  monument: 'Monumento',
  museum: 'Museyo',
  heritage_house: 'Karaang Balay',
  temple: 'Templo',
}

describe('normalizeSearchText & editDistance', () => {
  it('strips accents, apostrophes, and punctuation and expands local abbreviations', () => {
    expect(normalizeSearchText("Magellan's Cross")).toBe('magellans cross')
    expect(normalizeSearchText('Basilica Minore del Santo Niño')).toBe('basilica minore del santo nino')
    expect(normalizeSearchText('Yap-Sandiego Ancestral House')).toBe('yap sandiego ancestral house')
    expect(normalizeSearchText('Sto. Niño')).toBe('santo nino')
    expect(normalizeSearchText('Sta. Cruz')).toBe('santa cruz')
    expect(normalizeSearchText('Mt. Manunggal')).toBe('mount manunggal')
  })

  it('counts transpositions as a single edit', () => {
    expect(editDistance('musoe', 'museo')).toBe(1)
    expect(editDistance('pedor', 'pedro')).toBe(1)
    expect(editDistance('taost', 'taoist')).toBe(1)
  })
})

describe('fuzzySearchLandmarks', () => {
  it('matches diacritics, apostrophes, hyphenated names, and local Sto./Sta./Mt. abbreviations', () => {
    expect(fuzzySearchLandmarks(catalog, 'santo nino')[0]?.id).toBe('basilica-santo-nino')
    expect(fuzzySearchLandmarks(catalog, 'Sto. Niño')[0]?.id).toBe('basilica-santo-nino')
    expect(fuzzySearchLandmarks(catalog, 'sto nino')[0]?.id).toBe('basilica-santo-nino')
    expect(fuzzySearchLandmarks(catalog, 'magellans cross')[0]?.id).toBe('magellans-cross')
    expect(fuzzySearchLandmarks(catalog, 'yap sandiego')[0]?.id).toBe('yap-sandiego-house')
  })

  it('tolerates common typos and letter transpositions', () => {
    expect(fuzzySearchLandmarks(catalog, 'magelan')[0]?.id).toBe('magellans-cross')
    expect(fuzzySearchLandmarks(catalog, 'basillica')[0]?.id).toBe('basilica-santo-nino')
    expect(fuzzySearchLandmarks(catalog, 'santo ninyo')[0]?.id).toBe('basilica-santo-nino')
    expect(fuzzySearchLandmarks(catalog, 'taost temple')[0]?.id).toBe('taoist-temple')
    expect(fuzzySearchLandmarks(catalog, 'fort san pedor')[0]?.id).toBe('fort-san-pedro')
    expect(fuzzySearchLandmarks(catalog, 'casa gorodo')[0]?.id).toBe('casa-gorordo')
    expect(fuzzySearchLandmarks(catalog, 'musoe sugbo')[0]?.id).toBe('museo-sugbo')
    expect(fuzzySearchLandmarks(catalog, 'simla shrine')[0]?.id).toBe('simala-shrine')
    expect(fuzzySearchLandmarks(catalog, 'siroa')[0]?.id).toBe('sirao-garden')
  })

  it('supports out-of-order multi-word queries, district matches, and merged words', () => {
    expect(fuzzySearchLandmarks(catalog, 'cebu temple')[0]?.id).toBe('taoist-temple')
    expect(fuzzySearchLandmarks(catalog, 'temple leah')[0]?.id).toBe('temple-of-leah')
    expect(fuzzySearchLandmarks(catalog, 'busay leah')[0]?.id).toBe('temple-of-leah')
    expect(fuzzySearchLandmarks(catalog, 'santonino')[0]?.id).toBe('basilica-santo-nino')
    expect(fuzzySearchLandmarks(catalog, 'magellancross')[0]?.id).toBe('magellans-cross')
    expect(fuzzySearchLandmarks(catalog, 'magelancross')[0]?.id).toBe('magellans-cross')
    expect(fuzzySearchLandmarks(catalog, 'parian').map((l) => l.id)).toEqual(
      expect.arrayContaining(['casa-gorordo', 'heritage-of-cebu-monument', 'yap-sandiego-house']),
    )
  })

  it('matches English and Cebuano category labels', () => {
    expect(fuzzySearchLandmarks(catalog, 'heritage house').map((l) => l.id)).toEqual(
      expect.arrayContaining(['sirao-garden', 'yap-sandiego-house']),
    )
    expect(fuzzySearchLandmarks(catalog, 'simbahan', cebuanoCategories).map((l) => l.id)).toEqual(
      expect.arrayContaining(['basilica-santo-nino', 'simala-shrine']),
    )
    expect(fuzzySearchLandmarks(catalog, 'kuta', cebuanoCategories).map((l) => l.id)).toContain('fort-san-pedro')
  })

  it('ranks exact and prefix name matches ahead of looser district or typo matches', () => {
    const templeMatches = fuzzySearchLandmarks(catalog, 'temple')
    expect(templeMatches.slice(0, 2).map((l) => l.id)).toEqual(['temple-of-leah', 'taoist-temple'])
  })

  it('preserves nearest-first GPS distance ordering for equal-score matches', () => {
    const nearChurch = { ...make('basilica-santo-nino', 'Basilica Minore del Santo Niño', 'church', 'Downtown', 4.5), distanceMeters: 200 }
    const farChurch = { ...make('simala-shrine', 'Simala Shrine', 'church', 'Sibonga', 4.9), distanceMeters: 55_000 }

    expect(fuzzySearchLandmarks([farChurch, nearChurch], 'simbahan', cebuanoCategories).map((l) => l.id)).toEqual([
      'basilica-santo-nino',
      'simala-shrine',
    ])

    // Without GPS coordinates, equal-score matches still fall back to rating descending.
    const noGpsNear = make('basilica-santo-nino', 'Basilica Minore del Santo Niño', 'church', 'Downtown', 4.5)
    const noGpsFar = make('simala-shrine', 'Simala Shrine', 'church', 'Sibonga', 4.9)
    expect(fuzzySearchLandmarks([noGpsNear, noGpsFar], 'simbahan', cebuanoCategories).map((l) => l.id)).toEqual([
      'simala-shrine',
      'basilica-santo-nino',
    ])
  })

  it('returns no matches for unrelated, punctuation-only, emoji, or non-Latin queries', () => {
    expect(fuzzySearchLandmarks(catalog, 'zzz')).toEqual([])
    expect(fuzzySearchLandmarks(catalog, 'manila')).toEqual([])
    expect(fuzzySearchLandmarks(catalog, 'qwerty')).toEqual([])
    expect(fuzzySearchLandmarks(catalog, '???')).toEqual([])
    expect(fuzzySearchLandmarks(catalog, '!!!')).toEqual([])
    expect(fuzzySearchLandmarks(catalog, '🏝️')).toEqual([])
    expect(fuzzySearchLandmarks(catalog, 'セブ')).toEqual([])
  })

  it('returns the full list unchanged when the query is blank', () => {
    expect(fuzzySearchLandmarks(catalog, '   ')).toHaveLength(catalog.length)
  })
})
