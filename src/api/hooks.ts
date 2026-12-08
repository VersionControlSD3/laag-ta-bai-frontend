import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthContext'
import { useCelebrate } from '@/features/progress/CelebrationContext'
import { api } from './client'
import type { ChatRequest, CommuteInput, LandmarkQuery, ProfileUpdate, ProgressUpdate, RedemptionRequest } from './types'

export const queryKeys = {
  landmarks: (query: LandmarkQuery) => ['landmarks', query] as const,
  landmark: (id: string) => ['landmark', id] as const,
  quests: (userId: string | null) => ['quests', userId] as const,
  me: (userId: string | null) => ['me', userId] as const,
  partnerByQr: (qrToken: string, userId: string | null) => ['partnerByQr', qrToken, userId] as const,
  redemptions: (userId: string | null) => ['redemptions', userId] as const,
}

export function useLandmarks(query: LandmarkQuery = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.landmarks(query),
    queryFn: ({ signal }) => api.listLandmarks(query, signal),
    enabled: options.enabled,
  })
}

export function useLandmark(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.landmark(id ?? ''),
    queryFn: ({ signal }) => api.getLandmark(id!, signal),
    enabled: Boolean(id),
  })
}

export function useQuests() {
  const { token, user } = useAuth()
  return useQuery({ queryKey: queryKeys.quests(user?.id ?? null), queryFn: () => api.listQuests(token) })
}

export function useMe() {
  const { token, user, isSyncingProfile } = useAuth()
  return useQuery({
    queryKey: queryKeys.me(user?.id ?? null),
    queryFn: () => api.getMe(token!),
    // Wait for any pending sign-up PATCH /v1/me to finish before fetching so ProfileGate
    // never caches a stale termsAcceptedAt: null while sign-up sync is in flight (bug #25).
    enabled: Boolean(token) && !isSyncingProfile,
  })
}

/** Refreshes progress-related data and shows XP / level-up feedback. */
function useProgressHandler() {
  const queryClient = useQueryClient()
  const celebrate = useCelebrate()
  return (progress: ProgressUpdate | null | undefined) => {
    if (!progress) return
    celebrate(progress)
    queryClient.invalidateQueries({ queryKey: ['me'] })
    queryClient.invalidateQueries({ queryKey: ['quests'] })
  }
}

export function useUpdateMe() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (update: ProfileUpdate) => api.updateMe(update, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })
}

export function useScan() {
  const { token } = useAuth()
  const onProgress = useProgressHandler()
  return useMutation({
    mutationFn: (input: { image: File; lat?: number; lng?: number }) => api.scan(input, token),
    onSuccess: (result) => onProgress(result.progress),
  })
}

export function useChat() {
  const { token } = useAuth()
  const onProgress = useProgressHandler()
  return useMutation({
    mutationFn: (input: ChatRequest) => api.chat(input, token),
    onSuccess: (result) => onProgress(result.progress),
  })
}

export function useCheckIn() {
  const { token } = useAuth()
  const onProgress = useProgressHandler()
  return useMutation({
    mutationFn: (landmarkId: string) => api.checkIn(landmarkId, token!),
    onSuccess: (result) => onProgress(result),
  })
}

/** Transit directions to a landmark (Google Routes via the API). No auth needed. */
export function useCommute() {
  return useMutation({ mutationFn: (input: CommuteInput) => api.commute(input) })
}

export function usePartnerByQr(qrToken: string | undefined) {
  const { token, user } = useAuth()
  return useQuery({
    queryKey: queryKeys.partnerByQr(qrToken ?? '', user?.id ?? null),
    queryFn: ({ signal }) => api.getPartnerByQr(qrToken!, token, signal),
    enabled: Boolean(qrToken),
  })
}

export function useMyRedemptions() {
  const { token, user } = useAuth()
  return useQuery({
    queryKey: queryKeys.redemptions(user?.id ?? null),
    queryFn: ({ signal }) => api.listMyRedemptions(token!, signal),
    enabled: Boolean(token),
  })
}

export function useRedeemOffer() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: RedemptionRequest) => api.redeemOffer(input, token!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      queryClient.invalidateQueries({ queryKey: ['partnerByQr'] })
      queryClient.invalidateQueries({ queryKey: ['redemptions'] })
    },
  })
}
