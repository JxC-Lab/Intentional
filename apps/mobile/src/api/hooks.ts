import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '.'
import type { HangoutCreate, MePatch, ParticipantStatus, PurchaseVerify } from './types'

export const keys = {
  me: ['me'] as const,
  friends: ['friends'] as const,
  hangouts: ['hangouts'] as const,
  hangout: (id: string) => ['hangouts', id] as const,
  matching: (id: string) => ['hangouts', id, 'matching'] as const,
  events: ['events'] as const,
  conversations: ['conversations'] as const,
  messages: (id: string) => ['conversations', id, 'messages'] as const,
}

export const useMe = () => useQuery({ queryKey: keys.me, queryFn: api.getMe })
export const useFriends = () => useQuery({ queryKey: keys.friends, queryFn: api.getFriends })
export const useHangouts = () => useQuery({ queryKey: keys.hangouts, queryFn: () => api.listHangouts() })
export const useHangout = (id: string) => useQuery({ queryKey: keys.hangout(id), queryFn: () => api.getHangout(id), enabled: !!id })
export const useMatching = (id: string, enabled = true) => useQuery({ queryKey: keys.matching(id), queryFn: () => api.getMatching(id), enabled: enabled && !!id })
export const useEvents = (pos: { lat: number; lng: number }) =>
  useQuery({ queryKey: [...keys.events, pos.lat, pos.lng], queryFn: () => api.listEvents({ ...pos, radius: 10_000, from: new Date().toISOString() }) })
export const useConversations = () => useQuery({ queryKey: keys.conversations, queryFn: api.listConversations })
export const useMessages = (id: string) => useQuery({ queryKey: keys.messages(id), queryFn: () => api.listMessages(id) })

export function useUpdateMe() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (patch: MePatch) => api.updateMe(patch), onSuccess: me => qc.setQueryData(keys.me, me) })
}

export function useRespond() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: Exclude<ParticipantStatus, 'invited'> }) => api.respond(id, status),
    onSuccess: h => {
      qc.setQueryData(keys.hangout(h.id), h)
      void qc.invalidateQueries({ queryKey: keys.hangouts })
    },
  })
}

export function useCreateHangout() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (body: HangoutCreate) => api.createHangout(body), onSuccess: () => qc.invalidateQueries({ queryKey: keys.hangouts }) })
}

export function useConfirmHangout(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (slot: { start: string; end: string }) => api.confirmHangout(id, slot),
    onSuccess: h => {
      qc.setQueryData(keys.hangout(id), h)
      void qc.invalidateQueries({ queryKey: keys.hangouts })
    },
  })
}

export function useCancelHangout(id: string) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => api.cancelHangout(id), onSuccess: () => qc.invalidateQueries({ queryKey: keys.hangouts }) })
}

export function useJoinEvent() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id: string) => api.joinEvent(id), onSuccess: () => qc.invalidateQueries({ queryKey: keys.events }) })
}

export function useSendMessage(conversationId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (text: string) => api.sendMessage(conversationId, text),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.messages(conversationId) })
      void qc.invalidateQueries({ queryKey: keys.conversations })
    },
  })
}

export function useVerifyPurchase() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (body: PurchaseVerify) => api.verifyPurchase(body), onSuccess: me => qc.setQueryData(keys.me, me) })
}
