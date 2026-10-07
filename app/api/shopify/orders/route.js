import { getShopifyToken } from '../../../../lib/tokens'

export async function GET() {
  const { ok: tokenOk, status: tokenStatus, data: tokenData } = await getShopifyToken()

  if (!tokenOk) {
    return Response.json(tokenData, { status: tokenStatus })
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
