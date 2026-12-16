import { ApiError, type IntentionalApi } from './client'
import { tokenStore } from './tokenStore'
import type { ApiErrorBody, LocationUpdate, Tokens } from './types'

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/**
 * Client for the FastAPI backend (`/api/v1`). Reference: `packages/contract/openapi.yaml`.
 * Access tokens last 15 min: on a 401 the refresh token is rotated once (single flight) and the
 * request replayed; if the refresh fails the session is cleared and `onSignedOut` fires.
 */
export class HttpApi implements IntentionalApi {
  private refreshing: Promise<Tokens | null> | null = null

  constructor(private baseUrl: string, private onSignedOut: () => void = () => {}) {}

  private async request<T>(method: Method, path: string, body?: unknown, { auth = true, retry = true } = {}): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const tokens = auth ? await tokenStore.get() : null
    if (tokens) headers.Authorization = `Bearer ${tokens.access_token}`

    const res = await fetch(`${this.baseUrl}/api/v1${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })

    if (res.status === 401 && auth && retry) {
      const fresh = await this.refresh()
      if (fresh) return this.request<T>(method, path, body, { auth, retry: false })
    }
    if (!res.ok) {
      const err = (await res.json().catch(() => null)) as ApiErrorBody | null
      throw new ApiError(res.status, err?.error.code ?? 'http_error', err?.error.message ?? res.statusText)
    }
    if (res.status === 204) return undefined as T
    return (await res.json()) as T
  }

  private refresh(): Promise<Tokens | null> {
    this.refreshing ??= (async () => {
      const current = await tokenStore.get()
      if (!current) return null
      try {
        const next = await this.request<Tokens>('POST', '/auth/refresh', { refresh_token: current.refresh_token }, { auth: false, retry: false })
        await tokenStore.set(next)
        return next
      } catch {
        await tokenStore.set(null)
        this.onSignedOut()
        return null
      } finally {
        this.refreshing = null
      }
    })()
    return this.refreshing
  }

  requestOtp: IntentionalApi['requestOtp'] = phone => this.request('POST', '/auth/otp/request', { phone_e164: phone }, { auth: false })
  verifyOtp: IntentionalApi['verifyOtp'] = async (phone, code) => {
    const tokens = await this.request<Tokens>('POST', '/auth/otp/verify', { phone_e164: phone, code }, { auth: false })
    await tokenStore.set(tokens)
    return tokens
  }
  logout: IntentionalApi['logout'] = async () => {
    const tokens = await tokenStore.get()
    if (tokens) await this.request('POST', '/auth/logout', { refresh_token: tokens.refresh_token }).catch(() => {})
    await tokenStore.set(null)
  }
  getMe: IntentionalApi['getMe'] = () => this.request('GET', '/users/me')
  updateMe: IntentionalApi['updateMe'] = patch => this.request('PATCH', '/users/me', patch)
  deleteMe: IntentionalApi['deleteMe'] = async () => {
    await this.request('DELETE', '/users/me')
    await tokenStore.set(null)
  }
  exportMe: IntentionalApi['exportMe'] = () => this.request('GET', '/users/me/export')
  matchContacts: IntentionalApi['matchContacts'] = hashes => this.request('POST', '/contacts/match', { phone_hashes: hashes })
  getFriends: IntentionalApi['getFriends'] = () => this.request('GET', '/friends')
  requestFriend: IntentionalApi['requestFriend'] = (userId, circle) => this.request('POST', '/friends/requests', { user_id: userId, ...(circle ? { circle } : {}) })
  answerFriendRequest: IntentionalApi['answerFriendRequest'] = (userId, body) => this.request('PATCH', `/friends/requests/${userId}`, body)

  listHangouts: IntentionalApi['listHangouts'] = params => this.request('GET', `/hangouts${params?.status ? `?status=${params.status}` : ''}`)
  getHangout: IntentionalApi['getHangout'] = id => this.request('GET', `/hangouts/${id}`)
  createHangout: IntentionalApi['createHangout'] = body => this.request('POST', '/hangouts', body)
  cancelHangout: IntentionalApi['cancelHangout'] = id => this.request('DELETE', `/hangouts/${id}`)
  putAvailabilities: IntentionalApi['putAvailabilities'] = (id, slots) => this.request('PUT', `/hangouts/${id}/availabilities`, { slots })
  getMatching: IntentionalApi['getMatching'] = id => this.request('GET', `/hangouts/${id}/matching`)
  confirmHangout: IntentionalApi['confirmHangout'] = (id, slot) => this.request('POST', `/hangouts/${id}/confirm`, slot)
  respond: IntentionalApi['respond'] = (id, status) => this.request('POST', `/hangouts/${id}/respond`, { status })

  createInvite: IntentionalApi['createInvite'] = (hangoutId, label) => this.request('POST', `/hangouts/${hangoutId}/invites`, { label })
  claimInvite: IntentionalApi['claimInvite'] = token => this.request('POST', '/invites/claim', { token })

  startLocationShare: IntentionalApi['startLocationShare'] = body => this.request('POST', '/location/shares', body)
  stopLocationShare: IntentionalApi['stopLocationShare'] = id => this.request('DELETE', `/location/shares/${id}`)
  connectLocation: IntentionalApi['connectLocation'] = ({ onUpdate }) => {
    let ws: WebSocket | null = null
    let closed = false
    const queue: string[] = []
    void tokenStore.get().then(tokens => {
      if (closed || !tokens) return
      const wsUrl = this.baseUrl.replace(/^http/, 'ws')
      ws = new WebSocket(`${wsUrl}/api/v1/ws/location?token=${encodeURIComponent(tokens.access_token)}`)
      ws.onopen = () => queue.splice(0).forEach(m => ws?.send(m))
      ws.onmessage = e => {
        try {
          onUpdate(JSON.parse(String(e.data)) as LocationUpdate)
        } catch {
          // ignore malformed frames
        }
      }
    })
    return {
      send: pos => {
        const msg = JSON.stringify({ type: 'position', ...pos, ts: new Date().toISOString() })
        if (ws?.readyState === WebSocket.OPEN) ws.send(msg)
        else queue.push(msg)
      },
      close: () => {
        closed = true
        ws?.close()
      },
    }
  }

  registerDevice: IntentionalApi['registerDevice'] = (token, platform) => this.request('POST', '/devices', { token, platform })
  verifyPurchase: IntentionalApi['verifyPurchase'] = body => this.request('POST', '/purchases/verify', body)

  listEvents: IntentionalApi['listEvents'] = ({ lat, lng, radius, from }) =>
    this.request('GET', `/events?lat=${lat}&lng=${lng}&radius=${radius}${from ? `&from=${encodeURIComponent(from)}` : ''}`)
  joinEvent: IntentionalApi['joinEvent'] = id => this.request('POST', `/events/${id}/join`)

  // Chat is not in the contract: fail loudly so nobody ships the mock behaviour against the real backend by accident.
  private notInV1 = (): never => {
    throw new ApiError(501, 'not_in_api_v1', 'Endpoint absent du cahier des charges v1.1')
  }
  listConversations: IntentionalApi['listConversations'] = async () => this.notInV1()
  listMessages: IntentionalApi['listMessages'] = async () => this.notInV1()
  sendMessage: IntentionalApi['sendMessage'] = async () => this.notInV1()

  // Routes PROPOSÉES par le design, fixées dans packages/contract/openapi.yaml (x-status: proposed).
  previewMatching: IntentionalApi['previewMatching'] = body => this.request('POST', '/matching/preview', body)
  getMyAvailability: IntentionalApi['getMyAvailability'] = ({ from, to }) =>
    this.request('GET', `/me/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
  putMyAvailability: IntentionalApi['putMyAvailability'] = body => this.request('PUT', '/me/availability', body)
  getFriendsAvailability: IntentionalApi['getFriendsAvailability'] = (ids, { from, to }) =>
    this.request('GET', `/friends/availability?ids=${ids.map(encodeURIComponent).join(',')}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
}
