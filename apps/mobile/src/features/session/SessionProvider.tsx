import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, onSignedOut } from '@/api'
import { tokenStore } from '@/api/tokenStore'

type Status = 'loading' | 'signedOut' | 'signedIn'

interface Session {
  status: Status
  /** Stores tokens after OTP verification. */
  verify: (phoneE164: string, code: string) => Promise<void>
  signOut: () => Promise<void>
  /** Account deleted: tokens are already revoked server-side. */
  forget: () => Promise<void>
}

const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    void tokenStore.get().then(t => setStatus(t ? 'signedIn' : 'signedOut'))
    onSignedOut(() => {
      qc.clear()
      setStatus('signedOut')
    })
  }, [qc])

  const verify = useCallback(async (phone: string, code: string) => {
    await api.verifyOtp(phone, code)
    setStatus('signedIn')
  }, [])

  const signOut = useCallback(async () => {
    await api.logout()
    qc.clear()
    setStatus('signedOut')
  }, [qc])

  const forget = useCallback(async () => {
    await tokenStore.set(null)
    qc.clear()
    setStatus('signedOut')
  }, [qc])

  const value = useMemo(() => ({ status, verify, signOut, forget }), [status, verify, signOut, forget])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  return ctx
}
