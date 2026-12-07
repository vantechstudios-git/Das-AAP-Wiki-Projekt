import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateKollektivUser,
  buildSessionCookieHeader,
  checkRateLimit,
  clearRateLimit,
  recordFailedAttempt,
} from '@/lib/server/auth-store';

export const dynamic = 'force-dynamic';

function getClientKey(req: NextRequest, username: string): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const ip = forwardedFor ? forwardedFor.split(',')[0].trim() : 'local';
  return `${ip}::${username.toLowerCase()}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Bitte Benutzername und Passwort eingeben.' },
        { status: 400 }
      );
    }

    const rateKey = getClientKey(req, username);
    if (!checkRateLimit(rateKey)) {
      return NextResponse.json(
        { error: 'Zu viele fehlgeschlagene Anmeldeversuche. Bitte in 5 Minuten erneut versuchen.' },
        { status: 429 }
      );
    }

    const result = authenticateKollektivUser(username, password);
    if (!result.ok) {
      recordFailedAttempt(rateKey);
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    clearRateLimit(rateKey);
    const res = NextResponse.json(
      {
        token: result.token,
        user: result.user,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
    res.headers.append('Set-Cookie', buildSessionCookieHeader(req, result.token));
    return res;
  } catch {
    return NextResponse.json(
      { error: 'Anmeldung konnte nicht verarbeitet werden.' },
      { status: 400 }
    );
  }
}
