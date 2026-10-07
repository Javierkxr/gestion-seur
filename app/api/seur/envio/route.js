import { getServicio } from '../../../../lib/seur-servicios'

async function parseJsonOrText(response) {
  const text = await response.text()
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export async function POST(request) {
  const { order_id, nombre, direccion, ciudad, codigo_postal, telefono, peso, servicio } =
    await request.json()
  const { serviceCode, productCode } = getServicio(servicio)

  const seurTokenResponse = await fetch(new URL('/api/seur/token', request.url))
  const seurTokenData = await seurTokenResponse.json()

  if (!seurTokenResponse.ok) {
    return Response.json(seurTokenData, { status: seurTokenResponse.status })
  }

  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const dd = String(tomorrow.getDate()).padStart(2, '0')
  const mm = String(tomorrow.getMonth() + 1).padStart(2, '0')
  const yyyy = tomorrow.getFullYear()
  const observations = `ENTREGA:${dd}/${mm}/${yyyy},Alimentación/lácteos`

  const seurBody = {
    serviceCode,
    productCode,
    paymentType: 'P',
    observations,
    sender: {
      accountNumber: '18372-14',
      name: 'Pastelería Butterfly',
      idNumber: '30962625W',
      phone: '957000000',
      email: 'pasteleriabutterfly@gmail.com',
      contactName: 'Pastelería Butterfly',
      address: {
        streetName: 'Avenida Cañito Bazán 1 Local 10',
        cityName: 'Córdoba',
        postalCode: '14011',
        country: 'ES',
      },
    },
    receiver: {
      accountNumber: '18372-14',
      name: nombre,
      phone: telefono,
      contactName: nombre,
      address: {
        streetName: direccion,
        cityName: ciudad,
        postalCode: codigo_postal,
        country: 'ES',
      },
    },
    ref: order_id.toString(),
    parcels: [
      {
        weight: peso / 1000,
      },
    ],
  }

  const seurUrl = 'https://servicios.api.seur.io/pic/v1/shipments'

  console.log('SEUR shipment request URL:', seurUrl)
  console.log('SEUR shipment request body:', JSON.stringify(seurBody))

  const seurResponse = await fetch(seurUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${seurTokenData.access_token}`,
    },
    body: JSON.stringify(seurBody),
  })

  const seurData = await parseJsonOrText(seurResponse)

  console.log('SEUR shipment response status:', seurResponse.status)
  console.log('SEUR shipment response headers:', JSON.stringify(Object.fromEntries(seurResponse.headers.entries())))
  console.log('SEUR shipment response body:', JSON.stringify(seurData))

  const shipmentCode = seurData.data?.shipmentCode

  if (!seurResponse.ok && !shipmentCode) {
    return Response.json(seurData, { status: seurResponse.status })
  }

  if (!shipmentCode) {
    return Response.json(seurData, { status: 502 })
  }

  const tracking = shipmentCode.substring(6, 13)
  const ecb = seurData.data?.ecbs?.[0]

  let etiquetaPdf = null

  const etiquetaUrl = `https://servicios.api.seur.io/pic/v1/labels?type=PDF&entity=EXPEDITIONS&templateType=NORMAL&code=${shipmentCode}`

  try {
    console.log('SEUR label request URL:', etiquetaUrl)

    const etiquetaResponse = await fetch(etiquetaUrl, {
      headers: {
        Authorization: `Bearer ${seurTokenData.access_token}`,
        Accept: 'application/json',
      },
    })

    console.log('SEUR label response status:', etiquetaResponse.status)

    if (etiquetaResponse.ok) {
      const etiquetaData = await etiquetaResponse.json()
      console.log('SEUR label response body:', JSON.stringify(etiquetaData))
      etiquetaPdf = etiquetaData?.data?.[0]?.pdf ?? null
    } else {
      const errText = await etiquetaResponse.text()
      console.log('SEUR label error body:', errText)
    }
  } catch (err) {
    console.log('SEUR label request error:', err)
    etiquetaPdf = null
  }

  return Response.json({
    tracking,
    shipmentCode,
    ecb,
    etiqueta_pdf: etiquetaPdf,
  })
}
