import { SESSION_COOKIE, credencialesValidas, sessionToken } from '../../../../lib/auth'

export async function POST(request) {
  const { username, password } = await request.json()

  if (!credencialesValidas(username, password)) {
    return Response.json({ error: 'Credenciales incorrectas' }, { status: 401 })
  }

  const maxAge = 7 * 24 * 60 * 60
  const response = Response.json({ ok: true })
  response.headers.set(
    'Set-Cookie',
    `${SESSION_COOKIE}=${sessionToken()}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=${maxAge}`
  )
  return response
}
