export async function GET(request) {
  const tokenResponse = await fetch(new URL('/api/shopify/token', request.url))
  const tokenData = await tokenResponse.json()

  if (!tokenResponse.ok) {
    return Response.json(tokenData, { status: tokenResponse.status })
  }

  const ordersResponse = await fetch(
    `https://${process.env.SHOPIFY_STORE}/admin/api/2024-01/orders.json?status=open&fulfillment_status=unfulfilled&limit=250&order=created_at+desc`,
    {
      headers: {
        'X-Shopify-Access-Token': tokenData.access_token,
      },
    }
  )

  const ordersData = await ordersResponse.json()

  if (!ordersResponse.ok) {
    return Response.json(ordersData, { status: ordersResponse.status })
  }

  return Response.json(ordersData.orders)
}
