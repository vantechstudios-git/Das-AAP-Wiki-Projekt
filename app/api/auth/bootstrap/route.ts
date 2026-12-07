import { NextRequest, NextResponse } from 'next/server';
import { bootstrapFirstAdminAccount, buildSessionCookieHeader } from '@/lib/server/auth-store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Bitte Benutzername und Passwort angeben.' },
        { status: 400 }
      );
    }

    const result = bootstrapFirstAdminAccount(username, password);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode });
    }

    const res = NextResponse.json(
      {
        token: result.token,
        user: result.user,
        status: result.status,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
    res.headers.append('Set-Cookie', buildSessionCookieHeader(req, result.token));
    return res;
  } catch {
    return NextResponse.json(
      { error: 'Ungültige Anfrage bei der Erst-Einrichtung.' },
      { status: 400 }
    );
  }
}
