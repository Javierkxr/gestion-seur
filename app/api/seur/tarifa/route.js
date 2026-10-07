import { getServicio } from '../../../../lib/seur-servicios'

export async function POST(request) {
  const { codigo_postal_destino, peso, servicio } = await request.json()
  const { serviceCode, productCode } = getServicio(servicio)

  const tokenResponse = await fetch(new URL('/api/seur/token', request.url))
  const tokenData = await tokenResponse.json()

  if (!tokenResponse.ok) {
    return Response.json(tokenData, { status: tokenResponse.status })
  }

  const ratesBody = {
    productCode,
    serviceCode,
    sender: {
      accountNumber: '18372-14',
      address: {
        postalCode: '14011',
        country: 'ES',
      },
    },
    receiver: {
      address: {
        postalCode: codigo_postal_destino,
        country: 'ES',
      },
    },
    parcels: [
      {
        weight: peso / 1000,
      },
    ],
  }

  console.log('SEUR rates request body:', JSON.stringify(ratesBody))

  const response = await fetch('https://servicios.api.seur.io/pic/v1/rates', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenData.access_token}`,
    },
    body: JSON.stringify(ratesBody),
  })

  const data = await response.json()

  console.log('SEUR rates response status:', response.status)
  console.log('SEUR rates response body:', JSON.stringify(data))

  if (!response.ok) {
    return Response.json(data, { status: response.status })
  }

  return Response.json(data)
}
