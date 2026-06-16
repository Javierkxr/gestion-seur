import { NextResponse } from 'next/server'
import crypto from 'crypto'

const SECRET = 'gestion-seur-secret-2024'
const VALID_TOKEN = crypto
  .createHmac('sha256', SECRET)
  .update('butterfly:seur2024')
  .digest('hex')

export function proxy(request) {
  const { pathname } = request.nextUrl

  if (pathname.startsWith('/api/') || pathname.startsWith('/login')) {
    return NextResponse.next()
  }

  const session = request.cookies.get('auth_session')?.value

  if (session !== VALID_TOKEN) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)', ],
}
