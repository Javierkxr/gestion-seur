export async function POST(request) {
  const { codigo_servicio, peso, codigo_postal_origen, codigo_postal_destino } =
    await request.json()

  const tokenResponse = await fetch(new URL('/api/seur/token', request.url))
  const tokenData = await tokenResponse.json()

  if (!tokenResponse.ok) {
    return Response.json(tokenData, { status: tokenResponse.status })
  }

  const response = await fetch('https://servicios.api.seur.io/pic/v2/rates', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenData.access_token}`,
    },
    body: JSON.stringify({
      codigo_servicio,
      peso,
      codigo_postal_origen,
      codigo_postal_destino,
    }),
  })

  const data = await response.json()

  if (!response.ok) {
    return Response.json(data, { status: response.status })
  }

  return Response.json(data)
}
