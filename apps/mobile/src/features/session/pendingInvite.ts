let pendingToken: string | null = null

/** Remembers an invite token opened while signed out, so the hangout opens right after the first login (L3). */
export const rememberInviteToken = (token: string | null) => {
  pendingToken = token
}

export const takeInviteToken = () => {
  const token = pendingToken
  pendingToken = null
  return token
}
