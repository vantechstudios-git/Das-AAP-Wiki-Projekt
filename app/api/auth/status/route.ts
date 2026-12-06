import { NextResponse } from 'next/server';
import { getAuthStatus } from '@/lib/server/auth-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status = getAuthStatus();
  return NextResponse.json(status, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
