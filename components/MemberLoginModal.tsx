'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useWikiAuth } from '@/lib/auth-context';
import { KOLLEKTIV_ACCOUNTS, ROLE_LABELS } from '@/types/auth';
import {
  Check,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface MemberLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExportArchive?: () => void | Promise<void>;
  onImportArchive?: (
    jsonText: string
  ) => boolean | { ok: boolean; message?: string } | Promise<boolean | { ok: boolean; message?: string }>;
  onResetArchive?: () => void;
}

const PASSWORD_WORDS = [
  'Kaverne',
  'Sektor',
  'Voeslau',
  'Archiv',
  'Tower',
  'Chronik',
  'Aether',
  'Kodex',
  'Siegel',
  'Beacon',
];

const SAFE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function generateReadableStrongPassword(): string {
  const bytes = new Uint32Array(12);
  window.crypto.getRandomValues(bytes);
  const word = PASSWORD_WORDS[bytes[0] % PASSWORD_WORDS.length];
  const digits = String(1000 + (bytes[1] % 9000));
  let suffix = '';
  for (let i = 2; i < 8; i += 1) {
    suffix += SAFE_CHARS[bytes[i] % SAFE_CHARS.length];
  }
  return `AAP-${word}-${digits}-${suffix}`;
}

export function MemberLoginModal({
  isOpen,
  onClose,
  onExportArchive,
  onImportArchive,
  onResetArchive,
}: MemberLoginModalProps) {
  const {
    user,
    isLoggedIn,
    authStatus,
    refreshAuthStatus,
    loginWithPassword,
    bootstrapFirstAdmin,
    setAccountPassword,
    clearAccountPassword,
    logout,
  } = useWikiAuth();

  // Login form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // First-run webhoster setup state
  const [setupUsername, setSetupUsername] = useState(KOLLEKTIV_ACCOUNTS[0]?.username || 'LuYeet');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  // Admin account password management state
  const [editingAccount, setEditingAccount] = useState<string | null>(null);
  const [accountNewPassword, setAccountNewPassword] = useState('');
  const [showAccountPassword, setShowAccountPassword] = useState(false);
  const [confirmClearTarget, setConfirmClearTarget] = useState<string | null>(null);
  const [oneTimeShareBox, setOneTimeShareBox] = useState<{
    username: string;
    password: string;
  } | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  // General UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    refreshAuthStatus().then(() => {
      if (!active) return;
    });
    return () => {
      active = false;
    };
  }, [isOpen, refreshAuthStatus]);

  if (!isOpen) return null;

  const handleClose = () => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setLoginPassword('');
    setSetupPassword('');
    setSetupConfirm('');
    setAccountNewPassword('');
    setEditingAccount(null);
    setOneTimeShareBox(null);
    setConfirmClearTarget(null);
    setConfirmReset(false);
    onClose();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    setIsSubmitting(true);
    const res = await loginWithPassword(loginUsername.trim(), loginPassword);
    setIsSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Benutzername oder Passwort ungültig.');
      return;
    }

    setLoginPassword('');
    setFeedbackMsg('Erfolgreich als Kollektiv-Admin angemeldet.');
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);

    if (setupPassword.length < 8) {
      setErrorMsg('Das Passwort muss mindestens 8 Zeichen lang sein.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setErrorMsg('Die beiden Passwörter stimmen nicht überein.');
      return;
    }

    setIsSubmitting(true);
    const res = await bootstrapFirstAdmin(setupUsername, setupPassword);
    setIsSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Erst-Einrichtung fehlgeschlagen.');
      return;
    }

    setOneTimeShareBox({ username: setupUsername, password: setupPassword });
    setSetupPassword('');
    setSetupConfirm('');
    setFeedbackMsg('Erst-Einrichtung abgeschlossen. Du kannst nun weitere Kollektiv-Passwörter festlegen.');
  };

  const handleSaveAccountPassword = async (targetUsername: string) => {
    setErrorMsg(null);
    setFeedbackMsg(null);

    if (accountNewPassword.length < 8) {
      setErrorMsg('Das Passwort muss mindestens 8 Zeichen lang sein.');
      return;
    }

    setIsSubmitting(true);
    const res = await setAccountPassword(targetUsername, accountNewPassword);
    setIsSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Passwort konnte nicht gespeichert werden.');
      return;
    }

    setOneTimeShareBox({ username: targetUsername, password: accountNewPassword });
    setCopiedShare(false);
    setAccountNewPassword('');
    setEditingAccount(null);
    setFeedbackMsg(`Passwort für ${targetUsername} geschützt gespeichert.`);
  };

  const handleClearAccountPassword = async (targetUsername: string) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setIsSubmitting(true);
    const res = await clearAccountPassword(targetUsername);
    setIsSubmitting(false);
    setConfirmClearTarget(null);

    if (!res.ok) {
      setErrorMsg(res.error || 'Passwort konnte nicht entfernt werden.');
      return;
    }

    setFeedbackMsg(`Passwort für ${targetUsername} zurückgesetzt.`);
  };

  const handleCopyShareCredentials = async () => {
    if (!oneTimeShareBox) return;
    const text = `AAP Wiki Zugangsdaten\nBenutzername: ${oneTimeShareBox.username}\nPasswort: ${oneTimeShareBox.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      setErrorMsg('Zwischenablage nicht verfügbar – bitte manuell kopieren.');
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportArchive) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        setFeedbackMsg('Importiere Backup...');
        const result = await onImportArchive(reader.result);
        const ok = typeof result === 'boolean' ? result : result.ok;
        const msg =
          typeof result === 'object' && result.message
            ? result.message
            : ok
            ? 'Wiki-Archiv erfolgreich importiert.'
            : 'Ungültige JSON-Archivdatei.';
        if (ok) {
          setFeedbackMsg(msg);
          setErrorMsg(null);
          await refreshAuthStatus();
        } else {
          setFeedbackMsg(null);
          setErrorMsg(msg);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const serverReady = authStatus?.serverAuthAvailable ?? null;
  const needsBootstrap =
    serverReady === true &&
    !isLoggedIn &&
    !authStatus?.initialized &&
    !authStatus?.hasEnvPasscode;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/85 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="aap-top-accent aap-shadow-panel relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-gradient-to-b from-[#17140F] via-[#100D0B] to-[#0A0908] text-[#F2EDE8]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-black/80 p-6 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="block text-[11px] font-semibold tracking-[0.26em] uppercase text-[#4AB91E]">
                Austrian Anime Productions
              </span>
              <span className="aap-shadow-control rounded-full bg-[#0A0908] px-2.5 py-0.5 text-[10px] text-[#F2EDE8]/70">
                {KOLLEKTIV_ACCOUNTS.length} Admin-Accounts · Passwortgeschützt
              </span>
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#F2EDE8]">
              {isLoggedIn
                ? 'Admin- & Passwort-Verwaltung'
                : needsBootstrap
                ? 'Webhoster Erst-Einrichtung'
                : 'Kollektiv-Anmeldung'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Schließen"
            className="aap-shadow-control flex h-9 w-9 items-center justify-center rounded-full bg-[#0A0908] text-[#F2EDE8]/80 hover:bg-[#C4170A] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="space-y-5 overflow-y-auto p-6 text-xs text-[#F2EDE8]/80">
          {/* Status / Security Info */}
          <div className="aap-shadow-inset rounded-xl bg-[#0A0908]/65 p-4 leading-relaxed text-[#F2EDE8]/75">
            <p>
              <strong className="text-[#F2EDE8]">Geschützter Admin-Zugang:</strong> Alle{' '}
              {KOLLEKTIV_ACCOUNTS.length} Kollektiv-Mitglieder besitzen eigene Admin-Konten mit individuellem,
              serverseitig gehashtem Passwort. Öffentliche Besucher sehen ausschließlich die schreibgeschützte
              Leseansicht.
            </p>
          </div>

          {/* Static-only Hosting Notice */}
          {serverReady === false && (
            <div className="space-y-2 rounded-xl border border-[#E62310]/40 bg-[#C4170A]/10 p-4 text-xs text-[#F2EDE8]/85">
              <div className="flex items-center gap-2 font-semibold text-[#F0715E]">
                <Lock className="h-4 w-4" />
                <span>Statische Vorschau (kein Node.js-Auth-Server aktiv)</span>
              </div>
              <p className="leading-relaxed text-[#F2EDE8]/75">
                Auf rein statischem Hosting (z. B. GitHub Pages oder klassischem PHP/HTML-Webspace) ist kein
                Passwort-Backend aktiv. Starte das Projekt über Node.js (<code className="text-[#5CD62E]">npm start</code>{' '}
                bzw. auf deinem Server), um Passwörter zu setzen und dich anzumelden.
              </p>
            </div>
          )}

          {/* Error & Feedback Banners */}
          {errorMsg && (
            <div className="rounded-xl border border-[#E62310]/50 bg-[#C4170A]/15 px-4 py-3 text-xs font-medium text-[#F0715E]">
              {errorMsg}
            </div>
          )}
          {feedbackMsg && (
            <div className="rounded-xl border border-[#4AB91E]/50 bg-[#4AB91E]/15 px-4 py-3 text-xs font-medium text-[#5CD62E]">
              {feedbackMsg}
            </div>
          )}

          {/* One-time Share Credentials Box */}
          {oneTimeShareBox && isLoggedIn && (
            <div className="space-y-2.5 rounded-xl border border-[#4AB91E]/50 bg-[#4AB91E]/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-[#5CD62E]">
                  <KeyRound className="h-4 w-4" />
                  <span>Einmalige Weitergabe-Ansicht (wird nicht im Klartext gespeichert)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOneTimeShareBox(null)}
                  className="text-[11px] text-[#F2EDE8]/60 hover:text-white cursor-pointer"
                >
                  Ausblenden
                </button>
              </div>
              <div className="aap-shadow-inset flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#0A0908] px-3.5 py-2.5 font-mono text-xs">
                <div className="space-y-0.5">
                  <div>
                    <span className="text-[#F2EDE8]/50">Username: </span>
                    <span className="text-[#F2EDE8] font-semibold">{oneTimeShareBox.username}</span>
                  </div>
                  <div>
                    <span className="text-[#F2EDE8]/50">Passwort: </span>
                    <span className="text-[#5CD62E] font-semibold">{oneTimeShareBox.password}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyShareCredentials}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#4AB91E]/40 bg-[#4AB91E]/15 px-3 py-1.5 text-[11px] font-sans font-semibold text-[#5CD62E] hover:bg-[#4AB91E]/25 cursor-pointer"
                >
                  {copiedShare ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedShare ? 'Kopiert' : 'Kopieren'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Case 1: First-run Bootstrap Setup */}
          {needsBootstrap && (
            <form
              onSubmit={handleBootstrapSubmit}
              className="space-y-4 rounded-xl border border-[#4AB91E]/35 bg-[#0A0908]/75 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-[#4AB91E]" />
                  <h3 className="font-semibold text-sm text-[#F2EDE8]">
                    Ersten Webhoster-Admin einrichten
                  </h3>
                </div>
                <span className="rounded-full bg-[#4AB91E]/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#5CD62E]">
                  Einmaliges Setup
                </span>
              </div>

              <p className="text-[11px] text-[#F2EDE8]/65 leading-relaxed">
                Es ist noch kein Konto-Passwort hinterlegt. Lege jetzt das Passwort für deinen ersten Admin-Account
                fest. Danach kannst du eingeloggt die Passwörter für alle übrigen{' '}
                {Math.max(1, KOLLEKTIV_ACCOUNTS.length - 1)} Kollektiv-Konten vergeben.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
                    Dein Admin-Username
                  </label>
                  <select
                    value={setupUsername}
                    onChange={(e) => setSetupUsername(e.target.value)}
                    className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2.5 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                  >
                    {KOLLEKTIV_ACCOUNTS.map((acc) => (
                      <option key={acc.id} value={acc.username}>
                        {acc.username} ({acc.title})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
                      Neues Passwort (min. 8 Zeichen)
                    </label>
                    <div className="relative">
                      <input
                        type={showSetupPassword ? 'text' : 'password'}
                        value={setupPassword}
                        onChange={(e) => setSetupPassword(e.target.value)}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        placeholder="Passwort wählen…"
                        className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2.5 pr-9 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSetupPassword((v) => !v)}
                        aria-label="Passwort anzeigen"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#F2EDE8]/50 hover:text-white cursor-pointer"
                      >
                        {showSetupPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
                      Passwort bestätigen
                    </label>
                    <input
                      type={showSetupPassword ? 'text' : 'password'}
                      value={setupConfirm}
                      onChange={(e) => setSetupConfirm(e.target.value)}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      placeholder="Passwort wiederholen…"
                      className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2.5 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const pw = generateReadableStrongPassword();
                    setSetupPassword(pw);
                    setSetupConfirm(pw);
                    setShowSetupPassword(true);
                  }}
                  className="aap-shadow-control inline-flex items-center gap-1.5 rounded-lg bg-[#131110] px-3 py-2 text-[11px] font-medium text-[#F2EDE8]/85 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#4AB91E]" />
                  <span>Sicheres Passwort generieren</span>
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || setupPassword.length < 8}
                  className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition-opacity disabled:opacity-40 cursor-pointer"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>{isSubmitting ? 'Speichere…' : 'Erst-Admin aktivieren'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Case 2: Standard Username + Password Login (No 1-Click Login) */}
          {serverReady === true && !isLoggedIn && !needsBootstrap && (
            <form
              onSubmit={handleLoginSubmit}
              className="aap-shadow-panel space-y-4 rounded-xl bg-[#0A0908]/75 p-5"
            >
              <div className="flex items-center gap-2 text-[#F2EDE8]">
                <Lock className="h-4 w-4 text-[#4AB91E]" />
                <h3 className="font-semibold text-sm">Mit Benutzername &amp; Passwort anmelden</h3>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
                    Benutzername
                  </label>
                  <input
                    type="text"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    autoComplete="username"
                    required
                    placeholder="Kollektiv-Username eingeben…"
                    className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2.5 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#F2EDE8]/60">
                    Passwort
                  </label>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                      placeholder="Persönliches Konto-Passwort…"
                      className="aap-shadow-inset w-full rounded-xl bg-[#131110] px-3.5 py-2.5 pr-9 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((v) => !v)}
                      aria-label="Passwort anzeigen"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#F2EDE8]/50 hover:text-white cursor-pointer"
                    >
                      {showLoginPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-[#F2EDE8]/50">
                  Zugangsdaten erhältst du direkt vom Webhoster des Kollektivs.
                </span>

                <button
                  type="submit"
                  disabled={isSubmitting || !loginUsername.trim() || !loginPassword}
                  className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition-opacity disabled:opacity-40 cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{isSubmitting ? 'Prüfe…' : 'Als Admin anmelden'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Case 3: Logged-in Admin Session + Password Vault */}
          {isLoggedIn && user && (
            <>
              <div className="space-y-4 rounded-xl border border-[#4AB91E]/30 bg-[#4AB91E]/10 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#4AB91E]/25 text-[#5CD62E]">
                      <Crown className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-display text-xl font-semibold text-[#F2EDE8]">
                          {user.displayName}
                        </p>
                        <span className="rounded-full bg-[#4AB91E]/20 border border-[#4AB91E]/40 px-2 py-0.5 text-[10px] font-semibold text-[#5CD62E]">
                          {ROLE_LABELS[user.role]}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#F2EDE8]/60 mt-0.5">
                        Username: <code className="text-[#4AB91E]">@{user.username}</code> · {user.title}
                      </p>
                    </div>
                  </div>

                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#4AB91E]/20 px-2.5 py-1 text-[11px] font-medium text-[#5CD62E]">
                    <Check className="h-3 w-3" />
                    Admin aktiv
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/80 pt-4">
                  <p className="text-[11px] text-[#F2EDE8]/60">
                    Voller Zugriff auf Block-Editor, Medien, Kavernen-Karte, Lore-Graph und Account-Passwörter.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setOneTimeShareBox(null);
                        setFeedbackMsg('Abgemeldet. Wiki läuft im öffentlichen Gastmodus.');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#C4170A]/50 bg-[#C4170A]/20 px-4 py-2 text-xs font-semibold text-[#F0715E] hover:bg-[#C4170A] hover:text-white transition-colors cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Abmelden</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition-transform hover:-translate-y-0.5 cursor-pointer"
                    >
                      <span>Zum Wiki</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Password Management for all 8 Admin Accounts */}
              <div className="aap-shadow-panel space-y-3 rounded-xl bg-[#0A0908]/60 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm text-[#F2EDE8]">
                      Kollektiv-Accounts &amp; Passwörter (Alle Admin)
                    </h3>
                    <p className="text-[11px] text-[#F2EDE8]/55 mt-0.5">
                      Vergib oder generiere für jeden Username ein eigenes Passwort zum Weitergeben.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => refreshAuthStatus()}
                    aria-label="Status aktualisieren"
                    className="aap-shadow-control rounded-lg bg-[#131110] p-2 text-[#F2EDE8]/70 hover:text-white cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  {(authStatus?.accounts || []).map((acc) => {
                    const isEditingThis = editingAccount === acc.username;
                    const isSelf = acc.username.toLowerCase() === user.username.toLowerCase();

                    return (
                      <div
                        key={acc.username}
                        className="aap-shadow-inset rounded-xl bg-[#131110]/70 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#F2EDE8]">{acc.displayName}</span>
                              {isSelf && (
                                <span className="rounded bg-black/50 px-1.5 py-0.5 text-[10px] text-[#F2EDE8]/70">
                                  Du
                                </span>
                              )}
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  acc.hasPassword
                                    ? 'bg-[#4AB91E]/20 text-[#5CD62E]'
                                    : 'bg-[#C4170A]/20 text-[#F0715E]'
                                }`}
                              >
                                {acc.hasPassword ? 'Passwort aktiv' : 'Kein Passwort'}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#F2EDE8]/45 truncate mt-0.5">
                              {acc.title}
                              {acc.updatedBy ? ` · zuletzt geändert von ${acc.updatedBy}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditingThis) {
                                  setEditingAccount(null);
                                  setAccountNewPassword('');
                                } else {
                                  setEditingAccount(acc.username);
                                  setAccountNewPassword('');
                                  setShowAccountPassword(true);
                                  setConfirmClearTarget(null);
                                }
                              }}
                              className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#131110] px-2.5 py-1.5 text-[11px] font-medium text-[#F2EDE8]/85 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                            >
                              <KeyRound className="h-3 w-3" />
                              <span>{acc.hasPassword ? 'Ändern' : 'Passwort setzen'}</span>
                            </button>

                            {acc.hasPassword && !isSelf && (
                              confirmClearTarget === acc.username ? (
                                <div className="inline-flex items-center gap-1 rounded-lg border border-[#C4170A]/60 bg-[#C4170A]/15 px-2 py-1 text-[11px]">
                                  <button
                                    type="button"
                                    onClick={() => handleClearAccountPassword(acc.username)}
                                    className="font-semibold text-white hover:underline cursor-pointer"
                                  >
                                    Sperren
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmClearTarget(null)}
                                    className="text-[#F2EDE8]/70 hover:text-white cursor-pointer"
                                  >
                                    Abbr.
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmClearTarget(acc.username)}
                                  aria-label={`Passwort von ${acc.username} entfernen`}
                                  className="aap-shadow-control rounded-lg bg-[#131110] p-1.5 text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        {isEditingThis && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-black/80 pt-3">
                            <div className="relative flex-1 min-w-[180px]">
                              <input
                                type={showAccountPassword ? 'text' : 'password'}
                                value={accountNewPassword}
                                onChange={(e) => setAccountNewPassword(e.target.value)}
                                placeholder="Neues Passwort (min. 8 Zeichen)…"
                                className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 pr-8 text-xs text-[#F2EDE8] focus:border-[#4AB91E] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setShowAccountPassword((v) => !v)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#F2EDE8]/50 hover:text-white cursor-pointer"
                              >
                                {showAccountPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setAccountNewPassword(generateReadableStrongPassword());
                                setShowAccountPassword(true);
                              }}
                              className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#131110] px-2.5 py-1.5 text-[11px] text-[#F2EDE8]/85 hover:border-[#4AB91E] cursor-pointer"
                            >
                              <Sparkles className="h-3 w-3 text-[#4AB91E]" />
                              <span>Generieren</span>
                            </button>

                            <button
                              type="button"
                              disabled={isSubmitting || accountNewPassword.length < 8}
                              onClick={() => handleSaveAccountPassword(acc.username)}
                              className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40 cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              <span>Speichern</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Archive Export / Import / Reset for Local Browser Persistence */}
              {(onExportArchive || onImportArchive || onResetArchive) && (
                <div className="aap-shadow-panel flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0A0908]/60 px-4 py-3">
                  <span className="text-[11px] font-medium text-[#F2EDE8]/65">
                    Lokaler Speicher &amp; Kollektiv-Backup:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {onExportArchive && (
                      <button
                        type="button"
                        onClick={async () => {
                          setFeedbackMsg('Erstelle Backup...');
                          await onExportArchive();
                          setFeedbackMsg('Voll-Backup heruntergeladen.');
                        }}
                        className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8]/85 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>Voll-Backup Export</span>
                      </button>
                    )}

                    {onImportArchive && (
                      <>
                        <input
                          ref={fileRef}
                          type="file"
                          accept="application/json,.json"
                          onChange={handleImportFile}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F2EDE8]/85 hover:border-[#4AB91E] hover:text-[#5CD62E] cursor-pointer"
                        >
                          <Upload className="h-3 w-3" />
                          <span>JSON Import</span>
                        </button>
                      </>
                    )}

                    {onResetArchive && (
                      confirmReset ? (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#C4170A]/60 bg-[#C4170A]/15 px-2.5 py-1 text-[11px]">
                          <span className="text-[#F0715E]">Zurücksetzen?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onResetArchive();
                              setConfirmReset(false);
                              setFeedbackMsg('Auf Standard-Kanon zurückgesetzt.');
                            }}
                            className="font-semibold text-white hover:underline cursor-pointer"
                          >
                            Ja
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="text-[#F2EDE8]/70 hover:text-white cursor-pointer"
                          >
                            Nein
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmReset(true)}
                          className="aap-shadow-control inline-flex items-center gap-1 rounded-lg bg-[#0A0908] px-2.5 py-1 text-[11px] font-medium text-[#F0715E] hover:border-[#C4170A] cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Reset</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
