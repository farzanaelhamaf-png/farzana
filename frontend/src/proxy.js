import { NextResponse } from 'next/server';
import { getLocale, getPublicLocale } from './lib/locales';

export function proxy(request) {
  const firstSegment = request.nextUrl.pathname.split('/').filter(Boolean)[0];
  if (getLocale(firstSegment) && !getPublicLocale(firstSegment)) {
    const url = request.nextUrl.clone();
    url.pathname = request.nextUrl.pathname.replace(/^\/[^/]+(?=\/|$)/, '') || '/';
    return NextResponse.redirect(url, 308);
  }

  const locale = getPublicLocale(firstSegment)?.code || 'en';
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-site-locale', locale);

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
