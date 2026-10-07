import crypto from 'crypto'

export const SESSION_COOKIE = 'auth_session'

export function credencialesValidas(username, password) {
  const { AUTH_USER, AUTH_PASSWORD } = process.env
  if (!AUTH_USER || !AUTH_PASSWORD) return false
  return username === AUTH_USER && password === AUTH_PASSWORD
}

export function sessionToken() {
  const { AUTH_USER, AUTH_PASSWORD, AUTH_SECRET } = process.env
  if (!AUTH_USER || !AUTH_PASSWORD || !AUTH_SECRET) return null
  return crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${AUTH_USER}:${AUTH_PASSWORD}`)
    .digest('hex')
}
