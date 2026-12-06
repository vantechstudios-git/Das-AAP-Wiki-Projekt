import { NextRequest, NextResponse } from 'next/server';
import { verifyBearerToken } from '@/lib/server/auth-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = verifyBearerToken(req.headers.get('authorization'));
  if (!user) {
    return NextResponse.json({ error: 'Nicht autorisiert.' }, { status: 401 });
  }
  return NextResponse.json(
    { user },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
