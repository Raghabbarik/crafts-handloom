import { type NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/middleware';

export async function middleware(request: NextRequest) {
  try {
    const { supabase, supabaseResponse } = createClient(request);
    await supabase.auth.getUser();
    return supabaseResponse;
  } catch {
    return NextResponse.next({
      request: {
        headers: request.headers,
      },
    });
  }
}

export const config = {
  matcher: [
    '/((?!api/|_next/static|_next/image|favicon.ico|sample-media|icons|manifest.json|sw.js).*)',
  ],
};
