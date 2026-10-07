export async function POST() {
  const response = Response.json({ ok: true })
  response.headers.set(
    'Set-Cookie',
    'auth_session=; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=0'
  )
  return response
}
