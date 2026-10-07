export async function POST(request) {
  const { order_id, tracking_number } = await request.json()

  const shopifyTokenResponse = await fetch(new URL('/api/shopify/token', request.url))
  const shopifyTokenData = await shopifyTokenResponse.json()

  if (!shopifyTokenResponse.ok) {
    return Response.json(shopifyTokenData, { status: shopifyTokenResponse.status })
  }

  const accessToken = shopifyTokenData.access_token

  console.log('Shopify access token (first 10 chars):', accessToken?.slice(0, 10))

  const fulfillmentOrdersResponse = await fetch(
    `https://${process.env.SHOPIFY_STORE}/admin/api/2024-01/orders/${encodeURIComponent(order_id)}/fulfillment_orders.json`,
    {
      headers: {
        'X-Shopify-Access-Token': accessToken,
      },
    }
  )

  const fulfillmentOrdersText = await fulfillmentOrdersResponse.text()

  console.log('Shopify fulfillment_orders response status:', fulfillmentOrdersResponse.status)
  console.log('Shopify fulfillment_orders response body:', fulfillmentOrdersText)

  let fulfillmentOrdersData
  try {
    fulfillmentOrdersData = JSON.parse(fulfillmentOrdersText)
  } catch {
    fulfillmentOrdersData = fulfillmentOrdersText
  }

  if (!fulfillmentOrdersResponse.ok) {
    return Response.json(fulfillmentOrdersData, { status: fulfillmentOrdersResponse.status })
  }

  const fulfillmentOrderId = fulfillmentOrdersData.fulfillment_orders?.[0]?.id

  console.log('Fulfillment order ID extraído:', fulfillmentOrderId)

  if (!fulfillmentOrderId) {
    return Response.json(
      { error: 'No se ha encontrado ningún fulfillment order para este pedido' },
      { status: 404 }
    )
  }

  const fulfillmentResponse = await fetch(
    `https://${process.env.SHOPIFY_STORE}/admin/api/2024-01/fulfillments.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': accessToken,
      },
      // Sin tracking_number: se marca como enviado sin seguimiento y sin avisar al cliente
      body: JSON.stringify({
        fulfillment: {
          line_items_by_fulfillment_order: [
            { fulfillment_order_id: fulfillmentOrderId },
          ],
          ...(tracking_number && {
            tracking_info: {
              number: tracking_number,
              company: 'SEUR',
              url: `https://www.seur.com/seguimiento?referencia=${tracking_number}`,
            },
          }),
          notify_customer: Boolean(tracking_number),
        },
      }),
    }
  )

  const fulfillmentText = await fulfillmentResponse.text()

  console.log('Shopify fulfillments response status:', fulfillmentResponse.status)
  console.log('Shopify fulfillments response body:', fulfillmentText)

  let fulfillmentData
  try {
    fulfillmentData = JSON.parse(fulfillmentText)
  } catch {
    fulfillmentData = fulfillmentText
  }

  if (!fulfillmentResponse.ok) {
    return Response.json(fulfillmentData, { status: fulfillmentResponse.status })
  }

  return Response.json(fulfillmentData)
}
