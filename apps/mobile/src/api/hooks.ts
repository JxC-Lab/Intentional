import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '.'
import type { Availability, HangoutCreate, MePatch, ParticipantStatus, PurchaseVerify } from './types'

export const keys = {
  me: ['me'] as const,
  friends: ['friends'] as const,
  hangouts: ['hangouts'] as const,
  hangout: (id: string) => ['hangouts', id] as const,
  matching: (id: string) => ['hangouts', id, 'matching'] as const,
  events: ['events'] as const,
  conversations: ['conversations'] as const,
  messages: (id: string) => ['conversations', id, 'messages'] as const,
  myAvailability: (weekStart: string) => ['availability', 'me', weekStart] as const,
  friendsAvailability: (ids: string[], weekStart: string) => ['availability', 'friends', [...ids].sort().join(','), weekStart] as const,
}

/** Monday 00:00 → next Monday 00:00 as ISO strings. */
const weekBounds = (weekStart: Date) => {
  const to = new Date(weekStart)
  to.setDate(to.getDate() + 7)
  return { from: weekStart.toISOString(), to: to.toISOString() }
}

export const useMe = () => useQuery({ queryKey: keys.me, queryFn: api.getMe })
/** While a request is waiting for an answer, the list is refreshed so « En attente » turns into « Ami·e ». */
export const useFriends = () =>
  useQuery({ queryKey: keys.friends, queryFn: api.getFriends, refetchInterval: q => (q.state.data?.some(f => f.status === 'pending') ? 5000 : false) })

export function useRequestFriend() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (userId: string) => api.requestFriend(userId), onSuccess: () => qc.invalidateQueries({ queryKey: keys.friends }) })
}
export const useHangouts = () => useQuery({ queryKey: keys.hangouts, queryFn: () => api.listHangouts() })
export const useHangout = (id: string) => useQuery({ queryKey: keys.hangout(id), queryFn: () => api.getHangout(id), enabled: !!id })
export const useMatching = (id: string, enabled = true) => useQuery({ queryKey: keys.matching(id), queryFn: () => api.getMatching(id), enabled: enabled && !!id })
export const useEvents = (pos: { lat: number; lng: number }) =>
  useQuery({ queryKey: [...keys.events, pos.lat, pos.lng], queryFn: () => api.listEvents({ ...pos, radius: 10_000, from: new Date().toISOString() }) })
export const useConversations = () => useQuery({ queryKey: keys.conversations, queryFn: api.listConversations })
export const useMessages = (id: string) => useQuery({ queryKey: keys.messages(id), queryFn: () => api.listMessages(id) })

export const useMyAvailability = (weekStart: Date) =>
  useQuery({ queryKey: keys.myAvailability(weekStart.toISOString()), queryFn: () => api.getMyAvailability(weekBounds(weekStart)) })

export const useFriendsAvailability = (ids: string[], weekStart: Date) =>
  useQuery({
    queryKey: keys.friendsAvailability(ids, weekStart.toISOString()),
    queryFn: () => api.getFriendsAvailability(ids, weekBounds(weekStart)),
    enabled: ids.length > 0,
  })

/** Replaces my availability for the week, optimistically (the grid updates on tap). */
export function useSaveMyAvailability(weekStart: Date) {
  const qc = useQueryClient()
  const key = keys.myAvailability(weekStart.toISOString())
  return useMutation({
    mutationFn: (slots: Availability[]) => api.putMyAvailability({ ...weekBounds(weekStart), slots }),
    onMutate: async slots => {
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<Availability[]>(key)
      qc.setQueryData(key, slots)
      return { previous }
    },
    onError: (_e, _slots, ctx) => qc.setQueryData(key, ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })
}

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
