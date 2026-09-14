import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ROLE_COOKIE } from '@/lib/post-auth-home';

const AUTH_PREFIXES = [
  '/login',
  '/register',
  '/activate',
  '/api/auth',
];

const STAFF_PREFIXES = [
  '/dashboard',
  '/properties',
  '/clients',
  '/documents',
  '/services',
  '/service-requests',
  '/workflows',
  '/users',
  '/analytics',
  '/executive',
  '/files',
  '/audit',
  '/admin',
  '/profile',
];

function isAuthRoute(pathname: string): boolean {
  return AUTH_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

function isStaffRoute(pathname: string): boolean {
  if (pathname === '/') return true;
  return STAFF_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

function isPortalRoute(pathname: string): boolean {
  return pathname === '/portal' || pathname.startsWith('/portal/');
}

/**
 * customer-006 — partition client vs staff shells using opsflow_role cookie
 * (set after auth/me). Unauthenticated portal/staff → login when no NextAuth
 * session cookie is present.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  if (isAuthRoute(pathname)) {
    return NextResponse.next();
  }

  const role = request.cookies.get(ROLE_COOKIE)?.value;
  const hasSession =
    request.cookies.has('authjs.session-token') ||
    request.cookies.has('__Secure-authjs.session-token') ||
    request.cookies.has('next-auth.session-token') ||
    request.cookies.has('__Secure-next-auth.session-token');

  if (isPortalRoute(pathname)) {
    if (!hasSession && !role) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(url);
    }
    if (role && role !== 'client') {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard';
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (isStaffRoute(pathname) && role === 'client') {
    const url = request.nextUrl.clone();
    url.pathname = '/portal';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
