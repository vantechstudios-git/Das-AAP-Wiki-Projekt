import { NextRequest, NextResponse } from 'next/server';
import { isTrustedMutationRequest, verifyRequestAuth } from '@/lib/server/auth-store';
import {
  getActivePresenceSnapshot,
  releaseCommandCenterPresence,
  releasePageEditPresence,
  upsertCommandCenterPresence,
  upsertPageEditPresence,
} from '@/lib/server/presence-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = verifyRequestAuth(req);
  const slug = req.nextUrl.searchParams.get('slug') || undefined;
  const sessionId = req.nextUrl.searchParams.get('sessionId') || undefined;

  const snapshot = getActivePresenceSnapshot({
    slug,
    currentSessionId: sessionId,
    includeCommand: Boolean(admin && admin.role === 'admin'),
  });

  return NextResponse.json(
    {
      available: true,
      ...snapshot,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  if (!isTrustedMutationRequest(req)) {
    return NextResponse.json({ error: 'Ungültige Herkunft.' }, { status: 403 });
  }

  const admin = verifyRequestAuth(req);
  if (!admin || admin.role !== 'admin') {
    return NextResponse.json({ error: 'Admin-Authentifizierung erforderlich.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      action?: 'heartbeat' | 'release';
      kind?: 'page' | 'command';
      sessionId?: string;
      pageId?: string;
      slug?: string;
      tab?: string;
    };

    const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
    if (!sessionId || !/^[a-zA-Z0-9._-]{4,80}$/.test(sessionId)) {
      return NextResponse.json({ error: 'Ungültige Sitzungs-ID.' }, { status: 400 });
    }

    if (body.kind === 'page') {
      if (body.action === 'release') {
        releasePageEditPresence({
          sessionId,
          pageId: typeof body.pageId === 'string' ? body.pageId : undefined,
          slug: typeof body.slug === 'string' ? body.slug : undefined,
        });
      } else {
        const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
        const pageId = typeof body.pageId === 'string' ? body.pageId.trim() : '';
        if (slug || pageId) {
          upsertPageEditPresence({
            pageId: pageId || slug,
            slug: slug || pageId,
            editorUsername: admin.username,
            editorDisplayName: admin.displayName || admin.username,
            sessionId,
          });
        }
      }
    } else if (body.kind === 'command') {
      if (body.action === 'release') {
        releaseCommandCenterPresence(sessionId);
      } else {
        upsertCommandCenterPresence({
          editorUsername: admin.username,
          editorDisplayName: admin.displayName || admin.username,
          tab: typeof body.tab === 'string' ? body.tab : 'storage',
          sessionId,
        });
      }
    }

    const snapshot = getActivePresenceSnapshot({
      currentSessionId: sessionId,
      includeCommand: true,
    });

    return NextResponse.json(
      { ok: true, ...snapshot },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: 400 });
  }
}
