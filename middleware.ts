import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getAuthenticatedUser } from './lib/utils/auth-utils';

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();

  const { user, error } = await getAuthenticatedUser();
  
  if (error) {
    // If not authenticated and trying to access protected routes
    if (request.nextUrl.pathname.startsWith('/tutor') || 
        request.nextUrl.pathname.startsWith('/api')) {
      return NextResponse.redirect(new URL('http://localhost:3000/auth/signin'));
    }
    return response;
  }

  // Add user to request headers
  if (user) {
    response.headers.set('x-user-id', user.id);
    response.headers.set('x-user-email', user.email || '');
  }

  return response;
}

export const config = {
  matcher: ['/tutor/:path*', '/api/:path*'],
};
