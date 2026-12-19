import { decodeJwt } from 'jose'

export interface TokenClaims {
  sub: string
  email: string
  role: string
  exp: number
}

/**
 * Reads claims without verifying the signature. The browser never holds the signing key of a
 * real backend: it only needs the claims to know who is signed in and when the token expires.
 */
export function readTokenClaims(token: string): TokenClaims | null {
  try {
    const c = decodeJwt(token)
    if (typeof c.sub !== 'string' || typeof c.exp !== 'number') return null
    return { sub: c.sub, email: String(c.email ?? ''), role: String(c.role ?? ''), exp: c.exp }
  } catch {
    return null
  }
}

export const isTokenExpired = (token: string, now = Date.now()) => {
  const c = readTokenClaims(token)
  return !c || c.exp * 1000 <= now
}
