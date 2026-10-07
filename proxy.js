import { NextResponse } from 'next/server'
import { SESSION_COOKIE, sessionToken } from './lib/auth'

const RUTAS_PUBLICAS = ['/login', '/api/auth/login', '/api/auth/logout']

export function proxy(request) {
  const { pathname } = request.nextUrl

  if (RUTAS_PUBLICAS.includes(pathname)) {
    return NextResponse.next()
  }

  const session = request.cookies.get(SESSION_COOKIE)?.value
  const validToken = sessionToken()

  if (!validToken || session !== validToken) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)', ],
}
