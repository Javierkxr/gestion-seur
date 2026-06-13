async function parseJsonOrText(response) {
  const text = await response.text()
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export async function POST(request) {
  const { order_id, nombre, direccion, ciudad, codigo_postal, telefono, peso } =
    await request.json()

  const seurTokenResponse = await fetch(new URL('/api/seur/token', request.url))
  const seurTokenData = await seurTokenResponse.json()

  if (!seurTokenResponse.ok) {
    return Response.json(seurTokenData, { status: seurTokenResponse.status })
  }

  const seurBody = {
    shipper: {
      businessUnit: '14',
      accountNumber: '3383120',
      cif: '30962625W',
      clientCode: '18372-14',
    },
    sender: {
      name: 'Pastelería Butterfly',
      nif: '30962625W',
      ccc: '18372',
      address: {
        street: 'Avenida Cañito Bazán 1 Local 10',
        city: 'Córdoba',
        zipCode: '14011',
        countryCode: 'ES',
      },
    },
    recipient: {
      name: nombre,
      address: {
        street: direccion,
        city: ciudad,
        zipCode: codigo_postal,
        countryCode: 'ES',
      },
      phone: telefono,
    },
    parcels: [{ weight: peso / 1000 }],
    productCode: '18',
    serviceCode: '9',
    reference: order_id.toString(),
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
  console.log('SEUR shipment response body:', JSON.stringify(seurData))

  if (!seurResponse.ok) {
    return Response.json(seurData, { status: seurResponse.status })
  }

  const tracking = seurData.localizador ?? seurData.tracking

  if (!tracking) {
    return Response.json(seurData, { status: 502 })
  }

  let etiquetaPdf = null

  try {
    const etiquetaResponse = await fetch(
      `https://servicios.api.seur.io/pic/v2/etiquetas/${encodeURIComponent(tracking)}`,
      {
        headers: {
          Authorization: `Bearer ${seurTokenData.access_token}`,
          Accept: 'application/pdf',
        },
      }
    )

    if (etiquetaResponse.ok) {
      const etiquetaBuffer = await etiquetaResponse.arrayBuffer()
      etiquetaPdf = Buffer.from(etiquetaBuffer).toString('base64')
    }
  } catch {
    etiquetaPdf = null
  }

  const shopifyTokenResponse = await fetch(new URL('/api/shopify/token', request.url))
  const shopifyTokenData = await shopifyTokenResponse.json()

  if (!shopifyTokenResponse.ok) {
    return Response.json(shopifyTokenData, { status: shopifyTokenResponse.status })
  }

  const fulfillmentResponse = await fetch(
    `https://${process.env.SHOPIFY_STORE}/admin/api/2024-01/orders/${encodeURIComponent(order_id)}/fulfillments.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': shopifyTokenData.access_token,
      },
      body: JSON.stringify({
        fulfillment: {
          tracking_number: tracking,
          tracking_company: 'SEUR',
          notify_customer: true,
        },
      }),
    }
  )

  const fulfillmentData = await parseJsonOrText(fulfillmentResponse)

  return Response.json({
    tracking,
    fulfillment: fulfillmentData.fulfillment ?? fulfillmentData,
    fulfillmentStatus: fulfillmentResponse.status,
    etiqueta_pdf: etiquetaPdf,
  })
}
