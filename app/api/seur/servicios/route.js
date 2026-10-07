import { getSeurToken } from '../../../../lib/tokens'

export async function GET() {
  const { ok: tokenOk, status: tokenStatus, data: tokenData } = await getSeurToken()

  if (!tokenOk) {
    return Response.json(tokenData, { status: tokenStatus })
  }

  const response = await fetch('https://servicios.api.seur.io/pic/v2/shipments/services', {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
    },
  })

  const text = await response.text()

  return new Response(text, {
    status: response.status,
    headers: {
      'Content-Type': 'text/plain',
    },
  })
}
