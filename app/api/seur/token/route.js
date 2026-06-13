const TOKEN_TTL_MS = 25 * 60 * 1000

let cachedToken = null
let cachedAt = 0

export async function GET() {
  const now = Date.now()

  if (cachedToken && now - cachedAt < TOKEN_TTL_MS) {
    return Response.json(cachedToken)
  }

  const body = new URLSearchParams({
    grant_type: 'password',
    client_id: process.env.SEUR_CLIENT_ID,
    client_secret: process.env.SEUR_SECRET,
    username: process.env.SEUR_USERNAME,
    password: process.env.SEUR_PASSWORD,
  })

  const response = await fetch('https://servicios.api.seur.io/pic_token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  })

  const data = await response.json()

  if (!response.ok) {
    return Response.json(data, { status: response.status })
  }

  cachedToken = data
  cachedAt = now

  return Response.json(data)
}
