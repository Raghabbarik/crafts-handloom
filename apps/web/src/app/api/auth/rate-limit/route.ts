import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/redis';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const scope = String(body.scope || 'auth');
    const identifier = String(body.identifier || 'anon').trim().toLowerCase();
    const ip = request.headers.get('x-forwarded-for') || 'local';

    const result = await checkRateLimit(`rl:${scope}:${identifier}:${ip}`, 5, 180);

    if (!result.allowed) {
      return NextResponse.json(
        {
          allowed: false,
          error: `Too many attempts. Please wait ${result.retryAfterSeconds} seconds before trying again.`,
          retryAfterSeconds: result.retryAfterSeconds,
        },
        { status: 429 },
      );
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ allowed: true, remaining: 5, retryAfterSeconds: 0 });
  }
}
