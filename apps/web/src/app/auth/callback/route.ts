import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { readSellers } from '@/lib/sellers-store';
import { createClient } from '@/utils/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
  const baseUrl =
    process.env.NODE_ENV !== 'development' && forwardedHost
      ? `${forwardedProto}://${forwardedHost}`
      : origin;
  const code = searchParams.get('code');
  const cookieStore = await cookies();
  const cookieNext = cookieStore.get('ks_oauth_next')?.value
    ? decodeURIComponent(cookieStore.get('ks_oauth_next')!.value)
    : '';
  const rawNext = searchParams.get('next') || cookieNext || '/';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';

  const makeRedirect = (destPath: string) => {
    const res = NextResponse.redirect(`${baseUrl}${destPath}`);
    res.cookies.set('ks_oauth_next', '', { path: '/', maxAge: 0, sameSite: 'lax' });
    return res;
  };

  if (code) {
    const supabase = createClient(cookieStore);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const sellers = await readSellers().catch(() => []);
      const matchedSeller = user
        ? sellers.find(
            (s) =>
              s.userId === user.id ||
              (user.email && s.email?.toLowerCase() === user.email.toLowerCase()),
          )
        : null;

      if (next.startsWith('/profile')) {
        await supabase.auth.updateUser({ data: { role: 'BUYER' } }).catch(() => undefined);
        return makeRedirect(next);
      }

      if (next.startsWith('/seller') || matchedSeller || user?.user_metadata?.role === 'SELLER') {
        await supabase.auth.updateUser({ data: { role: 'SELLER' } }).catch(() => undefined);
        return makeRedirect('/seller');
      }
      return makeRedirect(next);
    }
  }

  return makeRedirect('/login?error=oauth_failed');
}
