import type { LandmarkSummary } from '@/api/types'

const LOCAL_ABBREVIATIONS: Record<string, string> = {
  sto: 'santo',
  sta: 'santa',
  mt: 'mount',
}

/**
 * Normalises text for accent-, apostrophe-, and punctuation-insensitive matching,
 * expanding common local Cebu/Filipino prefixes (`Sto.` -> `santo`, `Sta.` -> `santa`, `Mt.` -> `mount`):
 * e.g. "Magellan's Cross" -> "magellans cross", "Sto. Niño" -> "santo nino", "Yap-Sandiego" -> "yap sandiego".
 */
export function normalizeSearchText(value: string): string {
  const cleaned = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['‘’ʼ`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  if (!cleaned) return ''
  return cleaned.replace(/\b(sto|sta|mt)\b/g, (word) => LOCAL_ABBREVIATIONS[word] ?? word)
}

function tokenize(value: string): string[] {
  const normalized = normalizeSearchText(value)
  return normalized ? normalized.split(' ') : []
}

/**
 * Optimal String Alignment (restricted Damerau-Levenshtein) distance.
 * Counts single-character insertions, deletions, substitutions, and adjacent transpositions as 1 edit.
 */
export function editDistance(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let best = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost, // substitution
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, dp[i - 2][j - 2] + 1) // transposition
      }
      dp[i][j] = best
    }
  }
  return dp[m][n]
}

function maxEditsFor(length: number): number {
  if (length <= 2) return 0
  if (length <= 5) return 1
  return 2
}

/**
 * Scores a single query token against a single normalised target word.
 * Returns 0 when the word is not a plausible match.
 */
function scoreTokenAgainstWord(token: string, word: string): number {
  if (word === token) return 100
  if (word.startsWith(token)) return 85
  if (token.length >= 3 && word.includes(token)) return 70

  const maxEdits = maxEditsFor(token.length)
  if (maxEdits === 0) return 0

  // For 3-char tokens, require full-word match (avoids matching unrelated prefixes of long words).
  if (token.length === 3) {
    if (Math.abs(word.length - token.length) > 1) return 0
    return editDistance(token, word) <= 1 ? 55 : 0
  }

  // Full word comparison
  let bestDist = Infinity
  if (Math.abs(word.length - token.length) <= maxEdits) {
    bestDist = editDistance(token, word)
  }

  // Prefix comparison for partial typing with typos (e.g. "magela" -> "magellans", "basilic" -> "basilica")
  if (word.length > token.length) {
    const end = Math.min(word.length, token.length + maxEdits)
    const start = Math.max(token.length - 1, 3)
    for (let len = start; len <= end; len++) {
      const dist = editDistance(token, word.slice(0, len))
      if (dist < bestDist) bestDist = dist
    }
  }

  if (bestDist <= 1) return 55
  if (bestDist <= maxEdits) return 35
  return 0
}

type WeightedField = {
  normalized: string
  words: string[]
  weight: number
}

function scoreLandmark(landmark: LandmarkSummary, queryNorm: string, queryTokens: string[], extraCategoryLabels?: Record<string, string>): number {
  const categoryTerms = [
    landmark.category.replace(/_/g, ' '),
    extraCategoryLabels?.[landmark.category] ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  const fields: WeightedField[] = [
    { normalized: normalizeSearchText(landmark.name), words: tokenize(landmark.name), weight: 1.0 },
    { normalized: normalizeSearchText(landmark.district), words: tokenize(landmark.district), weight: 0.7 },
    { normalized: normalizeSearchText(categoryTerms), words: tokenize(categoryTerms), weight: 0.6 },
  ]

  // Check space-collapsed match on name for merged words like "santonino" or "magellancross".
  const queryCompact = queryNorm.replace(/\s+/g, '')
  const nameCompact = fields[0].normalized.replace(/\s+/g, '')
  let compactBonus = 0
  if (queryCompact.length >= 4) {
    if (nameCompact.includes(queryCompact)) {
      compactBonus = 75
    } else if (queryCompact.length >= 6) {
      const maxCompactEdits = queryCompact.length >= 8 ? 2 : 1
      if (Math.abs(nameCompact.length - queryCompact.length) <= maxCompactEdits && editDistance(queryCompact, nameCompact) <= maxCompactEdits) {
        compactBonus = 50
      } else if (nameCompact.length >= queryCompact.length) {
        const maxSlice = Math.min(nameCompact.length, queryCompact.length + maxCompactEdits)
        for (let len = queryCompact.length; len <= maxSlice; len++) {
          if (editDistance(queryCompact, nameCompact.slice(0, len)) <= 1) {
            compactBonus = 45
            break
          }
        }
      }
    }
  }

  let total = 0
  let matchedAllTokens = true

  for (const token of queryTokens) {
    let bestTokenScore = 0
    for (const field of fields) {
      for (const word of field.words) {
        const s = scoreTokenAgainstWord(token, word) * field.weight
        if (s > bestTokenScore) bestTokenScore = s
      }
    }
    if (bestTokenScore === 0) {
      matchedAllTokens = false
      break
    }
    total += bestTokenScore
  }

  if (!matchedAllTokens) {
    return compactBonus
  }

  let score = total / queryTokens.length
  if (fields[0].normalized.startsWith(queryNorm)) score += 25
  else if (fields[0].normalized.includes(queryNorm)) score += 15

  return Math.max(score, compactBonus)
}

/**
 * Fuzzy-searches landmarks across name, district, and category (including localised category labels).
 * Handles accents, apostrophes/hyphens, typos, transpositions, partial prefixes, and out-of-order words,
 * ranked by match relevance then rating.
 */
export function fuzzySearchLandmarks(
  landmarks: readonly LandmarkSummary[],
  query: string,
  categoryLabels?: Record<string, string>,
): LandmarkSummary[] {
  if (!query.trim()) return [...landmarks]
  const queryNorm = normalizeSearchText(query)
  if (!queryNorm) return []
  const queryTokens = queryNorm.split(' ').filter(Boolean)

  return landmarks
    .map((landmark) => ({
      landmark,
      score: scoreLandmark(landmark, queryNorm, queryTokens, categoryLabels),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (a.landmark.distanceMeters !== undefined && b.landmark.distanceMeters !== undefined) {
        if (a.landmark.distanceMeters !== b.landmark.distanceMeters) {
          return a.landmark.distanceMeters - b.landmark.distanceMeters
        }
      }
      return b.landmark.rating - a.landmark.rating || a.landmark.name.localeCompare(b.landmark.name)
    })
    .map((entry) => entry.landmark)
}
