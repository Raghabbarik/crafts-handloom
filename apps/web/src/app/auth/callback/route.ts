import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { readSellers } from '@/lib/sellers-store';
import { createClient } from '@/utils/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host');
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
  const baseUrl =
    process.env.NODE_ENV !== 'development' && forwardedHost
      ? `${forwardedProto}://${forwardedHost}`
      : origin;
  const code = searchParams.get('code');
  const next = searchParams.get('next') || '/';

  if (code) {
    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser();
      const sellers = await readSellers().catch(() => []);
      const matchedSeller = user
        ? sellers.find(
            (s) =>
              s.userId === user.id ||
              (user.email && s.email?.toLowerCase() === user.email.toLowerCase()),
          )
        : null;

      if (next.startsWith('/seller') || matchedSeller || user?.user_metadata?.role === 'SELLER') {
        await supabase.auth.updateUser({ data: { role: 'SELLER' } }).catch(() => undefined);
        return NextResponse.redirect(`${baseUrl}/seller`);
      }
      return NextResponse.redirect(`${baseUrl}${next}`);
    }
  }

  return NextResponse.redirect(`${baseUrl}/login?error=oauth_failed`);
}
