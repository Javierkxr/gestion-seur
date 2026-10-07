// Tokens de acceso a SEUR y Shopify. Solo se usan en el servidor, nunca se exponen por la API.
// Devuelven { ok, status, data } con la respuesta del proveedor.

const SEUR_TOKEN_TTL_MS = 25 * 60 * 1000

let seurCachedToken = null
let seurCachedAt = 0

export async function getSeurToken() {
  const now = Date.now()

  if (seurCachedToken && now - seurCachedAt < SEUR_TOKEN_TTL_MS) {
    return { ok: true, status: 200, data: seurCachedToken }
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

  if (response.ok) {
    seurCachedToken = data
    seurCachedAt = now
  }

  return { ok: response.ok, status: response.status, data }
}

export async function getShopifyToken() {
  const response = await fetch(
    `https://${process.env.SHOPIFY_STORE}/admin/oauth/access_token`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: process.env.SHOPIFY_CLIENT_ID,
        client_secret: process.env.SHOPIFY_CLIENT_SECRET,
        grant_type: 'client_credentials',
      }),
    }
  )

  const data = await response.json()

  return { ok: response.ok, status: response.status, data }
}
