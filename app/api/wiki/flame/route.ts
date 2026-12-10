import { NextRequest, NextResponse } from 'next/server';
import { isTrustedMutationRequest, verifyRequestAuth } from '@/lib/server/auth-store';
import { togglePageFlame } from '@/lib/server/wiki-store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isTrustedMutationRequest(req)) {
    return NextResponse.json({ error: 'Ungültige Herkunft der Anfrage.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      slug?: unknown;
      voterId?: unknown;
    };

    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const rawVoterId = typeof body.voterId === 'string' ? body.voterId.trim() : '';

    if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
      return NextResponse.json({ error: 'Ungültiger Seiten-Slug.' }, { status: 400 });
    }

    const admin = verifyRequestAuth(req);
    const voterKey = admin
      ? `user:${admin.username.toLowerCase()}`
      : rawVoterId && /^[a-zA-Z0-9._-]{4,80}$/.test(rawVoterId)
        ? `visitor:${rawVoterId}`
        : '';

    if (!voterKey) {
      return NextResponse.json({ error: 'Besucher-Kennung fehlt.' }, { status: 400 });
    }

    const result = togglePageFlame({ slug, voterKey, allowDrafts: Boolean(admin) });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode });
    }

    return NextResponse.json(
      {
        ok: true,
        slug: result.slug,
        flames: result.flames,
        flamedBy: result.flamedBy,
        hasFlamed: result.hasFlamed,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Flamme konnte nicht verarbeitet werden.' },
      { status: 500 }
    );
  }
}
