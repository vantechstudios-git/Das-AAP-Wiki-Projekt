import { exec } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { NextRequest, NextResponse } from 'next/server';
import { isTrustedMutationRequest, verifyRequestAuth } from '@/lib/server/auth-store';

export const dynamic = 'force-dynamic';

const execAsync = promisify(exec);

interface GitServerStatus {
  ok: boolean;
  isGitRepo: boolean;
  branch: string | null;
  commit: string | null;
  fullCommit: string | null;
  commitMessage: string | null;
  commitDate: string | null;
  remoteUrl: string | null;
  isClean: boolean;
  hasUpdateScript: boolean;
  dockerEnvironment: boolean;
  serverTime: string;
}

async function safeGitExec(command: string, cwd: string): Promise<string> {
  const { stdout } = await execAsync(command, {
    cwd,
    timeout: 30000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  return stdout.trim();
}

export async function GET(req: NextRequest) {
  const user = verifyRequestAuth(req);
  if (!user || user.role !== 'admin') {
    return NextResponse.json(
      { ok: false, error: 'Zugriff verweigert. Nur Administratoren dürfen den Serverstatus einsehen.' },
      { status: 401 }
    );
  }

  const appDir = process.cwd();
  const scriptPath = path.resolve(appDir, 'scripts/update-server.sh');
  const hasUpdateScript = fs.existsSync(scriptPath);
  const isDocker = fs.existsSync('/.dockerenv') || fs.existsSync('/app/data');

  try {
    const isGit = await safeGitExec('git rev-parse --is-inside-work-tree', appDir)
      .then((res) => res === 'true')
      .catch(() => false);

    if (!isGit) {
      const response: GitServerStatus = {
        ok: true,
        isGitRepo: false,
        branch: null,
        commit: null,
        fullCommit: null,
        commitMessage: null,
        commitDate: null,
        remoteUrl: null,
        isClean: true,
        hasUpdateScript,
        dockerEnvironment: isDocker,
        serverTime: new Date().toISOString(),
      };
      return NextResponse.json(response);
    }

    const [branch, commit, fullCommit, commitMessage, commitDate, remoteUrl, status] = await Promise.all([
      safeGitExec('git branch --show-current', appDir).catch(() => 'unbekannt'),
      safeGitExec('git rev-parse --short HEAD', appDir).catch(() => 'unbekannt'),
      safeGitExec('git rev-parse HEAD', appDir).catch(() => 'unbekannt'),
      safeGitExec('git log -1 --pretty=%B', appDir).catch(() => ''),
      safeGitExec('git log -1 --pretty=%cd --date=iso', appDir).catch(() => ''),
      safeGitExec('git config --get remote.origin.url', appDir).catch(() => null),
      safeGitExec('git status --porcelain', appDir).catch(() => ''),
    ]);

    const isClean = status.length === 0;

    const response: GitServerStatus = {
      ok: true,
      isGitRepo: true,
      branch: branch || 'main',
      commit,
      fullCommit,
      commitMessage: commitMessage.split('\n')[0] || null,
      commitDate: commitDate || null,
      remoteUrl,
      isClean,
      hasUpdateScript,
      dockerEnvironment: isDocker,
      serverTime: new Date().toISOString(),
    };

    return NextResponse.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, error: `Fehler beim Ermitteln des Git-Status: ${message}` },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = verifyRequestAuth(req);
  if (!user || user.role !== 'admin') {
    return NextResponse.json(
      { ok: false, error: 'Zugriff verweigert. Nur Administratoren dürfen Server-Updates ausführen.' },
      { status: 401 }
    );
  }

  if (!isTrustedMutationRequest(req)) {
    return NextResponse.json(
      { ok: false, error: 'Ungültige Anfrage (CSRF-Schutz).' },
      { status: 403 }
    );
  }

  let mode: 'git-pull' | 'script' = 'git-pull';
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.mode === 'script') {
      mode = 'script';
    }
  } catch {
    // Standard git-pull
  }

  const appDir = process.cwd();
  const scriptPath = path.resolve(appDir, 'scripts/update-server.sh');
  const logs: string[] = [];

  const addLog = (msg: string) => {
    const timestamp = new Date().toLocaleTimeString('de-DE');
    logs.push(`[${timestamp}] ${msg}`);
  };

  addLog(`[AAP Server] Update-Prozess angefordert durch ${user.displayName} (@${user.username}).`);
  addLog(`[AAP Server] Arbeitsverzeichnis: ${appDir}`);

  try {
    const initialCommit = await safeGitExec('git rev-parse --short HEAD', appDir).catch(() => 'unbekannt');
    addLog(`[Git] Aktueller Commit vor Update: ${initialCommit}`);

    if (mode === 'script' && fs.existsSync(scriptPath)) {
      addLog(`[Skript] Starte scripts/update-server.sh...`);
      const { stdout, stderr } = await execAsync('bash scripts/update-server.sh', {
        cwd: appDir,
        timeout: 180000,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      });
      if (stdout) logs.push(stdout);
      if (stderr) logs.push(`[STDERR]\n${stderr}`);
    } else {
      addLog(`[Git] Führe git fetch origin aus...`);
      const fetchResult = await execAsync('git fetch origin', {
        cwd: appDir,
        timeout: 60000,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      });
      if (fetchResult.stdout) logs.push(fetchResult.stdout);
      if (fetchResult.stderr) logs.push(fetchResult.stderr);

      addLog(`[Git] Führe git pull --ff-only aus...`);
      const pullResult = await execAsync('git pull --ff-only', {
        cwd: appDir,
        timeout: 60000,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      });
      if (pullResult.stdout) logs.push(pullResult.stdout);
      if (pullResult.stderr) logs.push(pullResult.stderr);
    }

    const newCommit = await safeGitExec('git rev-parse --short HEAD', appDir).catch(() => 'unbekannt');
    const isUpdated = initialCommit !== newCommit;

    addLog(`[AAP Server] Neuer Commit nach Update: ${newCommit}`);
    if (isUpdated) {
      addLog(`[AAP Server] Erfolgreich aktualisiert: ${initialCommit} -> ${newCommit}`);
    } else {
      addLog(`[AAP Server] Codebase war bereits auf dem aktuellen Stand.`);
    }

    return NextResponse.json({
      ok: true,
      initialCommit,
      newCommit,
      isUpdated,
      output: logs.join('\n'),
    });
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    addLog(`[FEHLER] Update fehlgeschlagen: ${errorMessage}`);
    return NextResponse.json(
      {
        ok: false,
        error: errorMessage,
        output: logs.join('\n'),
      },
      { status: 500 }
    );
  }
}
