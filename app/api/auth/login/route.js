import crypto from 'crypto'

const SECRET = 'gestion-seur-secret-2024'
const VALID_TOKEN = crypto
  .createHmac('sha256', SECRET)
  .update('butterfly:seur2024')
  .digest('hex')

export async function POST(request) {
  const { username, password } = await request.json()

  if (username !== 'butterfly' || password !== 'seur2024') {
    return Response.json({ error: 'Credenciales incorrectas' }, { status: 401 })
  }

  const maxAge = 7 * 24 * 60 * 60
  const response = Response.json({ ok: true })
  response.headers.set(
    'Set-Cookie',
    `auth_session=${VALID_TOKEN}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}`
  )
  return response
}
