import { CommandCenterPresence, PageEditPresence } from '@/types/wiki';

interface InternalPageLock {
  key: string;
  pageId: string;
  slug: string;
  editorUsername: string;
  editorDisplayName: string;
  sessionId: string;
  startedAt: string;
  lastHeartbeatAt: number;
}

interface InternalCommandPresence {
  sessionId: string;
  editorUsername: string;
  editorDisplayName: string;
  tab: string;
  startedAt: string;
  lastHeartbeatAt: number;
}

const PAGE_LOCK_TTL_MS = 45_000;
const COMMAND_PRESENCE_TTL_MS = 45_000;

const globalPresence = globalThis as typeof globalThis & {
  __aapPresenceState?: {
    pageLocks: Map<string, InternalPageLock>;
    commandAdmins: Map<string, InternalCommandPresence>;
  };
};

function getPresenceMaps() {
  if (!globalPresence.__aapPresenceState) {
    globalPresence.__aapPresenceState = {
      pageLocks: new Map<string, InternalPageLock>(),
      commandAdmins: new Map<string, InternalCommandPresence>(),
    };
  }
  return globalPresence.__aapPresenceState;
}

function pruneExpired(): void {
  const now = Date.now();
  const { pageLocks, commandAdmins } = getPresenceMaps();

  for (const [k, lock] of pageLocks.entries()) {
    if (now - lock.lastHeartbeatAt > PAGE_LOCK_TTL_MS) {
      pageLocks.delete(k);
    }
  }
  for (const [k, cmd] of commandAdmins.entries()) {
    if (now - cmd.lastHeartbeatAt > COMMAND_PRESENCE_TTL_MS) {
      commandAdmins.delete(k);
    }
  }
}

export function upsertPageEditPresence(input: {
  pageId: string;
  slug: string;
  editorUsername: string;
  editorDisplayName: string;
  sessionId: string;
}): void {
  pruneExpired();
  const { pageLocks } = getPresenceMaps();
  const safeSession = input.sessionId.trim().slice(0, 80);
  const safeTarget = (input.pageId || input.slug).trim().slice(0, 120);
  if (!safeSession || !safeTarget) return;

  // One editor session only actively edits one page at a time; remove any stale lock from same session
  for (const [k, existing] of pageLocks.entries()) {
    if (existing.sessionId === safeSession && existing.pageId !== input.pageId && existing.slug !== input.slug) {
      pageLocks.delete(k);
    }
  }

  const key = `${safeTarget}::${safeSession}`;
  const prev = pageLocks.get(key);
  pageLocks.set(key, {
    key,
    pageId: input.pageId,
    slug: input.slug,
    editorUsername: input.editorUsername,
    editorDisplayName: input.editorDisplayName,
    sessionId: safeSession,
    startedAt: prev?.startedAt || new Date().toISOString(),
    lastHeartbeatAt: Date.now(),
  });
}

export function releasePageEditPresence(input: {
  sessionId: string;
  pageId?: string;
  slug?: string;
}): void {
  pruneExpired();
  const { pageLocks } = getPresenceMaps();
  const safeSession = input.sessionId.trim();
  if (!safeSession) return;

  for (const [k, lock] of pageLocks.entries()) {
    if (lock.sessionId !== safeSession) continue;
    if (!input.pageId && !input.slug) {
      pageLocks.delete(k);
      continue;
    }
    if ((input.pageId && lock.pageId === input.pageId) || (input.slug && lock.slug === input.slug)) {
      pageLocks.delete(k);
    }
  }
}

export function upsertCommandCenterPresence(input: {
  editorUsername: string;
  editorDisplayName: string;
  tab: string;
  sessionId: string;
}): void {
  pruneExpired();
  const { commandAdmins } = getPresenceMaps();
  const safeSession = input.sessionId.trim().slice(0, 80);
  if (!safeSession) return;

  const prev = commandAdmins.get(safeSession);
  commandAdmins.set(safeSession, {
    sessionId: safeSession,
    editorUsername: input.editorUsername,
    editorDisplayName: input.editorDisplayName,
    tab: input.tab || 'storage',
    startedAt: prev?.startedAt || new Date().toISOString(),
    lastHeartbeatAt: Date.now(),
  });
}

export function releaseCommandCenterPresence(sessionId: string): void {
  pruneExpired();
  const { commandAdmins } = getPresenceMaps();
  const safeSession = sessionId.trim();
  if (!safeSession) return;
  commandAdmins.delete(safeSession);
}

export function getActivePresenceSnapshot(opts?: {
  slug?: string;
  currentSessionId?: string;
  includeCommand?: boolean;
}): {
  pageLocks: PageEditPresence[];
  commandAdmins: CommandCenterPresence[];
} {
  pruneExpired();
  const { pageLocks, commandAdmins } = getPresenceMaps();
  const curSid = opts?.currentSessionId?.trim();

  const locks: PageEditPresence[] = [];
  for (const lock of pageLocks.values()) {
    if (opts?.slug && lock.slug !== opts.slug) continue;
    locks.push({
      pageId: lock.pageId,
      slug: lock.slug,
      editorUsername: lock.editorUsername,
      editorDisplayName: lock.editorDisplayName,
      startedAt: lock.startedAt,
      isOwnSession: Boolean(curSid && lock.sessionId === curSid),
    });
  }

  const admins: CommandCenterPresence[] = [];
  if (opts?.includeCommand) {
    for (const cmd of commandAdmins.values()) {
      admins.push({
        editorUsername: cmd.editorUsername,
        editorDisplayName: cmd.editorDisplayName,
        tab: cmd.tab,
        startedAt: cmd.startedAt,
        isOwnSession: Boolean(curSid && cmd.sessionId === curSid),
      });
    }
  }

  return {
    pageLocks: locks,
    commandAdmins: admins,
  };
}
