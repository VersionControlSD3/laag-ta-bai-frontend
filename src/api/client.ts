import { env } from '@/lib/env'
import type {
  AuthResult,
  ChatMessage,
  ChatRequest,
  CommuteInput,
  CommuteResult,
  Landmark,
  LandmarkQuery,
  LandmarkSummary,
  Me,
  PartnerByQr,
  PartnerWithOffers,
  Profile,
  ProfileUpdate,
  ProgressUpdate,
  QuestProgress,
  Redemption,
  RedemptionRequest,
  RedemptionResult,
  ScanResult,
  SignUpRequest,
  SignUpResult,
  Visit,
} from './types'
import { MESSAGES } from '@/i18n'

// English on purpose: `errorText` (i18n/errors.ts) recognises these and shows them in the app language.
const CLIENT_ERRORS = MESSAGES.en.common.errors

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH'
  token?: string | null
  json?: unknown
  form?: FormData
  signal?: AbortSignal
}

const RETRYABLE = new Set([502, 503, 504])
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Fetch wrapper: JSON in/out, bearer auth, and retry with exponential backoff
 * on network errors and 502/503/504 (SRS 3.3.1.3, up to 3 attempts).
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}, attempts = 3): Promise<T> {
  const headers: Record<string, string> = {}
  if (options.token) headers.Authorization = `Bearer ${options.token}`
  if (options.json !== undefined) headers['Content-Type'] = 'application/json'

  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt > 0) await sleep(300 * 2 ** (attempt - 1))
    let response: Response
    try {
      response = await fetch(`${env.apiUrl}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body: options.form ?? (options.json !== undefined ? JSON.stringify(options.json) : undefined),
        signal: options.signal,
      })
    } catch (error) {
      if (options.signal?.aborted) throw error
      lastError = new ApiError(0, 'network_error', CLIENT_ERRORS.network)
      continue
    }

    if (RETRYABLE.has(response.status) && attempt < attempts - 1) {
      lastError = new ApiError(response.status, 'unavailable', CLIENT_ERRORS.busy)
      continue
    }

    const body = await response.json().catch(() => null)
    if (!response.ok) {
      const error = body?.error ?? {}
      throw new ApiError(response.status, error.code ?? 'error', error.message ?? CLIENT_ERRORS.generic, error.details)
    }
    return (body as { data: T }).data
  }
  throw lastError
}

function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const api = {
  /** Bugs #11/#16: whether an email already has an account. One attempt: sign-up must not wait on retries. */
  emailStatus: (email: string) =>
    apiRequest<{ registered: boolean }>('/v1/auth/email-status', { method: 'POST', json: { email } }, 1),
  /** Bug #24/#25: creates the account and persists nationality, bio and Terms server-side. One attempt (non-idempotent). */
  signup: (input: SignUpRequest) =>
    apiRequest<SignUpResult>('/v1/auth/signup', { method: 'POST', json: input }, 1),
  login: (input: { email: string; password: string }) =>
    apiRequest<AuthResult>('/v1/auth/login', { method: 'POST', json: input }),
  listLandmarks: (query: LandmarkQuery = {}, signal?: AbortSignal) =>
    apiRequest<LandmarkSummary[]>(`/v1/landmarks${toQuery(query)}`, { signal }),
  getLandmark: (id: string, signal?: AbortSignal) =>
    apiRequest<Landmark>(`/v1/landmarks/${encodeURIComponent(id)}`, { signal }),
  listQuests: (token: string | null) => apiRequest<QuestProgress[]>('/v1/quests', { token }),
  scan: (input: { image: File; lat?: number; lng?: number }, token: string | null) => {
    const form = new FormData()
    form.set('image', input.image)
    if (input.lat !== undefined && input.lng !== undefined) {
      form.set('lat', String(input.lat))
      form.set('lng', String(input.lng))
    }
    return apiRequest<ScanResult>('/v1/scan', { method: 'POST', form, token })
  },
  chat: (input: ChatRequest, token: string | null) =>
    apiRequest<{ message: ChatMessage; progress: ProgressUpdate | null }>('/v1/chat', {
      method: 'POST',
      json: input,
      token,
    }),
  /** Two attempts at most: each one is a billed Google Routes call and the API allows 20 a minute. */
  commute: (input: CommuteInput) =>
    apiRequest<CommuteResult>('/v1/commute', { method: 'POST', json: input }, 2),
  getMe: (token: string) => apiRequest<Me>('/v1/me', { token }),
  updateMe: (update: ProfileUpdate, token: string) =>
    apiRequest<Profile>('/v1/me', { method: 'PATCH', json: update, token }),
  checkIn: (landmarkId: string, token: string) =>
    apiRequest<ProgressUpdate & { visit: Visit }>('/v1/me/visits', { method: 'POST', json: { landmarkId }, token }),
  listPartners: (coords?: { lat: number; lng: number }, signal?: AbortSignal) =>
    apiRequest<PartnerWithOffers[]>(`/v1/partners${toQuery(coords ?? {})}`, { signal }),
  getPartnerByQr: (qrToken: string, token: string | null, signal?: AbortSignal) =>
    apiRequest<PartnerByQr>(`/v1/partners/by-qr/${encodeURIComponent(qrToken)}`, { token, signal }),
  redeemOffer: (input: RedemptionRequest, token: string) =>
    apiRequest<RedemptionResult>('/v1/redemptions', { method: 'POST', json: input, token }),
  listMyRedemptions: (token: string, signal?: AbortSignal) =>
    apiRequest<Redemption[]>('/v1/me/redemptions', { token, signal }),
}
