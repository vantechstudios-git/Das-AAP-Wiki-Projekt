import { NextRequest, NextResponse } from 'next/server';
import {
  clearKollektivAccountPassword,
  isTrustedMutationRequest,
  setKollektivAccountPassword,
  verifyRequestAuth,
} from '@/lib/server/auth-store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isTrustedMutationRequest(req)) {
    return NextResponse.json({ error: 'Ungültige Herkunft der Anfrage.' }, { status: 403 });
  }
  const actor = verifyRequestAuth(req);
  if (!actor || actor.role !== 'admin') {
    return NextResponse.json(
      { error: 'Admin-Authentifizierung erforderlich.' },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: unknown;
      targetUsername?: unknown;
      password?: unknown;
    };

    const action = body.action === 'clear' ? 'clear' : 'set';
    const targetUsername =
      typeof body.targetUsername === 'string' ? body.targetUsername.trim() : '';

    if (!targetUsername) {
      return NextResponse.json(
        { error: 'Ziel-Account fehlt.' },
        { status: 400 }
      );
    }

    if (action === 'clear') {
      const res = clearKollektivAccountPassword(actor, targetUsername);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: res.statusCode });
      }
      return NextResponse.json(
        { status: res.status },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const password = typeof body.password === 'string' ? body.password : '';
    const res = setKollektivAccountPassword(actor, targetUsername, password);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.statusCode });
    }

    return NextResponse.json(
      { status: res.status },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Ungültige Anfrage zur Account-Verwaltung.' },
      { status: 400 }
    );
  }
}
