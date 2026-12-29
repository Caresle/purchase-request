import { jwtVerify, SignJWT } from 'jose'
import type { User } from '../types'

/**
 * Mock mode only: the "server" lives in the browser, so it signs HS256 tokens with a dev secret.
 * That is not secure and doesn't need to be: the Flask API signs the real tokens with its own key,
 * and the frontend code that reads them (lib/jwt.ts) stays the same.
 */
const SECRET = new TextEncoder().encode('mock-only-dev-secret-not-for-production')
const ISSUER = 'purchase-requests-mock'
export const TOKEN_TTL = '8h'

export async function issueToken(user: User): Promise<string> {
  return new SignJWT({ email: user.email, role: user.roleId })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(user.id)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(TOKEN_TTL)
    .sign(SECRET)
}

/** Returns the user id in the token, or null when it is missing, tampered with or expired. */
export async function verifyToken(token: string | null): Promise<string | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, SECRET, { issuer: ISSUER, algorithms: ['HS256'] })
    return payload.sub ?? null
  } catch {
    return null
  }
}
