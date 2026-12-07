import { NextRequest, NextResponse } from 'next/server';
import { issueSessionToken, verifyRequestAuth } from '@/lib/server/auth-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = verifyRequestAuth(req);
  if (!user) {
    return NextResponse.json({ error: 'Nicht autorisiert.' }, { status: 401 });
  }
  return NextResponse.json(
    { user, token: issueSessionToken(user) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
