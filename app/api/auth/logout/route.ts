import { NextRequest, NextResponse } from 'next/server';
import { buildSessionCookieHeader, isTrustedMutationRequest } from '@/lib/server/auth-store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isTrustedMutationRequest(req)) {
    return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: 403 });
  }
  const res = NextResponse.json(
    { ok: true },
    { headers: { 'Cache-Control': 'no-store' } }
  );
  res.headers.append('Set-Cookie', buildSessionCookieHeader(req, '', 0));
  return res;
}
