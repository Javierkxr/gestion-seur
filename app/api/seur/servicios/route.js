export async function GET(request) {
  const tokenResponse = await fetch(new URL('/api/seur/token', request.url))
  const tokenData = await tokenResponse.json()

  if (!tokenResponse.ok) {
    return Response.json(tokenData, { status: tokenResponse.status })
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
