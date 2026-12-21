// Mirrors laag-ta-bai-api/openapi.yaml. Update both in the same change.

export type LandmarkCategory = 'church' | 'fort' | 'monument' | 'museum' | 'heritage_house' | 'temple'

export type LandmarkStory = {
  about: string
  significance: string
  architecture: string
  trivia: string
}

export type LandmarkSummary = {
  id: string
  name: string
  category: LandmarkCategory
  district: string
  latitude: number
  longitude: number
  imageUrl: string | null
  admissionFee: number
  rating: number
  visitCount: number
  estimatedVisitMinutes: number
  visitingHours: string
  /** On-site radius for scan verification; null or absent means the server default (250 m). */
  geofenceRadiusMeters?: number | null
  distanceMeters?: number
}

export type Landmark = LandmarkSummary & { story: LandmarkStory }

export type QuestProgress = {
  id: string
  title: string
  description: string
  badgeName: string
  landmarkIds: string[]
  completedLandmarkIds: string[]
  completed: boolean
}

export type Rank = {
  level: number
  title: string
  xp: number
  currentLevelXp: number
  nextLevelXp: number | null
}

export type ProgressUpdate = {
  xpAwarded: number
  rank: Rank
  leveledUp: boolean
  newBadges: string[]
}

export type ScanStatus = 'identified' | 'low_confidence' | 'not_nearby' | 'unrecognized'

/** Why `candidates` were suggested on a scan that was not identified. */
export type ScanCandidateSource = 'geofence' | 'nearby' | 'visual_related' | 'popular'

export type ScanResult = {
  status: ScanStatus
  confidence: number
  landmark: Landmark | null
  /** 3–5 landmarks on every status except `identified`. */
  candidates: LandmarkSummary[]
  /** Null when identified. Absent from API versions before the geofencing change. */
  candidateSource?: ScanCandidateSource | null
  /** True only for an identified scan made inside the landmark's geofence (an on-site visit that earns XP). */
  geofenceVerified?: boolean
  /** Whether the sent coordinates are in the Cebu service area; null when GPS was not sent. */
  inCebu?: boolean | null
  /** Short English description of what the photo shows, e.g. "Scenic mountain overlook". */
  detectedHint?: string | null
  progress: ProgressUpdate | null
}

export type ChatMessage = { role: 'user' | 'model'; content: string }

/** `POST /v1/chat`. `language` is the app language; the guide replies in it (English when omitted). */
export type ChatRequest = { landmarkId: string; messages: ChatMessage[]; language?: Profile['language'] }

export type Profile = {
  id: string
  displayName: string
  avatarUrl: string | null
  nationality: string | null
  bio: string | null
  language: 'en' | 'ceb'
  xp: number
  /** Lifetime XP spent on partner rewards; spendable balance is `xp - xpSpent`. */
  xpSpent: number
  streakCount: number
  lastActiveDate: string | null
  /** When the user accepted the Terms; null for a new Google account until it completes its profile. */
  termsAcceptedAt: string | null
}

export type ProfileUpdate = Partial<Pick<Profile, 'displayName' | 'avatarUrl' | 'nationality' | 'bio' | 'language'>> & {
  /** The API stamps `termsAcceptedAt` once; there is no way to withdraw from the client. */
  acceptTerms?: true
}

export type Visit = {
  id: string
  userId: string
  landmarkId: string
  source: 'scan' | 'chat' | 'manual'
  xpAwarded: number
  createdAt: string
}

export type Me = {
  profile: Profile
  /** Spendable XP for partner rewards (`profile.xp - profile.xpSpent`). */
  xpBalance: number
  email: string | null
  rank: Rank
  stats: { visitedCount: number; districtCoveragePercent: number; streakCount: number }
  badges: { questId: string; name: string }[]
  recentVisits: Visit[]
}

export type LandmarkQuery = {
  q?: string
  category?: LandmarkCategory
  free?: boolean
  lat?: number
  lng?: number
  radiusKm?: number
  limit?: number
}

/** `POST /v1/auth/login` (and `/v1/auth/signup`) response. */
export type AuthSession = {
  accessToken: string
  /** Present in Supabase mode; memory mode issues `dev:<id>` tokens with no refresh token. */
  refreshToken?: string
  tokenType: string
  expiresIn: number
}

/** `POST /v1/auth/signup` body (Bug #24/#25). Date of birth is never sent (DPA proportionality). */
export type SignUpRequest = {
  email: string
  password: string
  displayName: string
  nationality?: string | null
  bio?: string | null
  acceptTerms?: true
  emailRedirectTo?: string
}

export type AuthResult = {
  user: { id: string; email: string; displayName: string }
  /** Null when Supabase still needs the email confirmed. */
  session: AuthSession | null
}

export type SignUpResult = {
  user: { id: string; email: string; displayName: string } | null
  /** Null when Supabase still needs the email confirmed. */
  session: AuthSession | null
}

/** `POST /v1/commute` body (openapi `CommuteInput`, SRS 3.1.5). */
export type CommuteInput = {
  origin: { latitude: number; longitude: number }
  destinationLandmarkId: string
  /** RFC 3339; the API accepts 7 days back through 100 days ahead and defaults to now. */
  departureTime?: string
  preference?: 'LESS_WALKING' | 'FEWER_TRANSFERS'
}

export type CommuteTransit = {
  lineName: string | null
  lineCode: string | null
  /** Google vehicle type, e.g. BUS, SHARE_TAXI, FERRY. */
  vehicleType: string | null
  headsign: string | null
  departureStop: string | null
  arrivalStop: string | null
  departureTime: string | null
  arrivalTime: string | null
  stopCount: number | null
  agencies: { name: string | null; uri: string | null }[]
}

export type CommuteStep = {
  /** Usually WALK or TRANSIT. */
  travelMode: string
  instruction: string | null
  distanceMeters: number
  durationSeconds: number
  transit: CommuteTransit | null
}

export type CommuteRoute = {
  distanceMeters: number
  durationSeconds: number
  encodedPolyline: string | null
  /** Google's localized fare when known; null does not mean free. */
  fareText: string | null
  steps: CommuteStep[]
}

/** Routes come sorted by walking distance, then journey time; the first is the suggestion. */
export type CommuteResult = {
  provider: 'google_routes'
  status: 'ok' | 'no_routes'
  destination: { id: string; name: string; latitude: number; longitude: number }
  routes: CommuteRoute[]
}

/** Partner rewards (Ticket #56 / #57). */
export type Partner = {
  id: string
  name: string
  category: string
  description: string
  address: string
  latitude: number
  longitude: number
  logoUrl: string | null
  /** Maximum distance in meters to redeem at the store; null allows redeeming anywhere. */
  maxRedeemDistanceMeters: number | null
  /** Present when lat/lng were sent. */
  distanceMeters?: number
}

export type PartnerOffer = {
  id: string
  partnerId: string
  title: string
  description: string
  xpCost: number
  discountType: 'percent' | 'fixed'
  /** Percent off (1–100) or pesos off. */
  discountValue: number
}

export type PartnerWithOffers = Partner & { offers: PartnerOffer[] }

export type PartnerByQr = {
  partner: Partner
  offers: PartnerOffer[]
  /** Null when signed out. */
  xpBalance: number | null
  /** Offer IDs the signed-in traveler already redeemed today (PHT). */
  redeemedTodayOfferIds: string[]
}

export type Redemption = {
  id: string
  userId: string
  partnerId: string
  offerId: string
  xpSpent: number
  /** 6-character code the cashier reads off the screen. */
  code: string
  createdAt: string
  expiresAt: string
  /** True until expiresAt. */
  active: boolean
  partner: { id: string; name: string; address: string } | null
  offer: { id: string; title: string; discountType: 'percent' | 'fixed'; discountValue: number } | null
}

export type RedemptionRequest = {
  qrToken: string
  offerId: string
  idempotencyKey: string
  lat?: number
  lng?: number
}

export type RedemptionResult = {
  redemption: Redemption
  /** Spendable XP after this redemption. */
  xpBalance: number
}
