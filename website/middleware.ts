import { NextResponse } from 'next/server';
/** Signed-in pages and their data must never be cached. Access itself is checked in lib/operations.ts. */
export function middleware() {
  const response = NextResponse.next();
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
export const config = { matcher: ['/order/:path*', '/admin/:path*', '/installer/:path*', '/auth/:path*', '/api/operations/:path*', '/api/payments/:path*', '/api/auth/:path*'] };
