'use client';

import React, { useMemo, useState } from 'react';
import { useWikiAuth } from '@/lib/auth-context';
import {
  findKollektivAccount,
  KOLLEKTIV_ACCOUNTS,
  ROLE_LABELS,
  UserRole,
  WikiUser,
} from '@/types/auth';
import {
  Check,
  Crown,
  Feather,
  Key,
  LogIn,
  LogOut,
  Search,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';

interface MemberLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MemberLoginModal({ isOpen, onClose }: MemberLoginModalProps) {
  const { user, isLoggedIn, loginAsDemo, login, logout } = useWikiAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('member');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const filteredMembers = KOLLEKTIV_ACCOUNTS.filter((acc) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      acc.username.toLowerCase().includes(q) ||
      acc.displayName.toLowerCase().includes(q) ||
      (acc.title && acc.title.toLowerCase().includes(q))
    );
  });

  const exactMatch = findKollektivAccount(searchQuery);

  const handleSelectAccount = (account: WikiUser) => {
    loginAsDemo(account.username);
    setFeedbackMsg(`Erfolgreich als ${account.displayName} angemeldet.`);
    setTimeout(() => {
      setFeedbackMsg(null);
      onClose();
    }, 450);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    if (exactMatch) {
      handleSelectAccount(exactMatch);
      return;
    }

    login(searchQuery.trim(), searchQuery.trim(), selectedRole);
    setFeedbackMsg(`Angemeldet als ${searchQuery.trim()}.`);
    setTimeout(() => {
      setFeedbackMsg(null);
      onClose();
    }, 450);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/85 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="aap-top-accent relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-[#17140F] via-[#100D0B] to-[#0A0908] shadow-2xl text-[#F2EDE8]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 p-6 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="block text-[11px] font-semibold tracking-[0.26em] uppercase text-[#4AB91E]">
                Austrian Anime Productions
              </span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[#F2EDE8]/70">
                8 Kollektiv-Accounts
              </span>
            </div>
            <h2 className="mt-1 font-display italic text-2xl sm:text-3xl font-semibold text-[#F2EDE8]">
              Mitglieder-Authentifizierung
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.03] text-[#F2EDE8]/80 hover:bg-[#C4170A] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="space-y-6 overflow-y-auto p-6 text-xs text-[#F2EDE8]/80">
          {/* Explanation Banner */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs leading-relaxed text-[#F2EDE8]/75">
            <p>
              <strong className="text-[#F2EDE8]">Öffentlichkeit vs. Kollektiv:</strong> Nicht angemeldete Besucher
              sehen das AAP-Wiki als rein klickbare Leseansicht ohne Edit-Buttons. Kollektiv-Mitglieder schalten durch
              ihren Login Autorenrechte für Infoboxen, Kavernen-Karten, Lore-Graph und Dossiers frei.
            </p>
          </div>

          {/* If already logged in */}
          {isLoggedIn && user ? (
            <div className="space-y-4 rounded-xl border border-[#4AB91E]/30 bg-[#4AB91E]/10 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#4AB91E]/25 text-[#5CD62E] font-display text-lg font-bold">
                    {user.role === 'admin' ? (
                      <Crown className="h-6 w-6" />
                    ) : user.role === 'editor' ? (
                      <Feather className="h-6 w-6" />
                    ) : (
                      <Shield className="h-6 w-6" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-display italic text-xl font-semibold text-[#F2EDE8]">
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
                  Redaktion aktiv
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <p className="text-[11px] text-[#F2EDE8]/60">
                  Du kannst alle Artikel, Kavernen-Zonen und Lore-Relationen des Universums editieren.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setFeedbackMsg('Abgemeldet. Wiki läuft im Gastmodus.');
                      setTimeout(() => setFeedbackMsg(null), 1200);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C4170A]/50 bg-[#C4170A]/20 px-4 py-2 text-xs font-semibold text-[#F0715E] hover:bg-[#C4170A] hover:text-white transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Abmelden</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition-transform hover:-translate-y-0.5 cursor-pointer"
                  >
                    <span>Zum Wiki</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* Quick 1-Click Kollektiv Member Selection Grid */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-semibold uppercase tracking-wider text-[#F2EDE8]/60 text-[11px]">
                Offizielle Kollektiv-Accounts (1-Klick Login)
              </span>
              <span className="text-[11px] text-[#F2EDE8]/40">Klicke zum Einloggen</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {filteredMembers.map((member) => {
                const isCurrent = user?.username.toLowerCase() === member.username.toLowerCase();
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => handleSelectAccount(member)}
                    className={`group relative flex items-start gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      isCurrent
                        ? 'border-[#4AB91E] bg-[#4AB91E]/15 shadow-[0_0_15px_rgba(74,185,30,0.15)]'
                        : 'border-white/10 bg-white/[0.03] hover:border-[#4AB91E]/60 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-bold text-xs ${
                        member.role === 'admin'
                          ? 'bg-[#C4170A]/25 text-[#F0715E]'
                          : member.role === 'editor'
                          ? 'bg-[#4AB91E]/25 text-[#5CD62E]'
                          : 'bg-white/10 text-[#F2EDE8]'
                      }`}
                    >
                      {member.role === 'admin' ? (
                        <Crown className="h-4 w-4" />
                      ) : member.role === 'editor' ? (
                        <Feather className="h-4 w-4" />
                      ) : (
                        <User className="h-4 w-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-[#F2EDE8] group-hover:text-[#5CD62E] truncate">
                          {member.displayName}
                        </span>
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                            member.role === 'admin'
                              ? 'bg-[#C4170A]/20 text-[#F0715E]'
                              : member.role === 'editor'
                              ? 'bg-[#4AB91E]/20 text-[#5CD62E]'
                              : 'bg-white/10 text-[#F2EDE8]/60'
                          }`}
                        >
                          {member.role === 'admin'
                            ? 'Admin'
                            : member.role === 'editor'
                            ? 'Redaktion'
                            : 'Mitglied'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#F2EDE8]/50 truncate mt-0.5">
                        {member.title}
                      </p>
                    </div>

                    {isCurrent && (
                      <span className="absolute top-2 right-2 flex h-2 w-2 rounded-full bg-[#4AB91E]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Username Input Form */}
          <div className="rounded-xl border border-white/10 bg-[#0A0908]/60 p-4">
            <div className="flex items-center gap-2 mb-2 text-[#F2EDE8]/70">
              <Key className="h-3.5 w-3.5 text-[#4AB91E]" />
              <span className="font-semibold text-xs">Direkte Username-Eingabe</span>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="z. B. LuYeet, Anderson, RodriguezSanchez, DimitriGorbatschow…"
                  className="w-full rounded-xl border border-white/15 bg-[#131110] px-3.5 py-2.5 text-xs text-[#F2EDE8] placeholder:text-[#F2EDE8]/35 focus:border-[#4AB91E] focus:outline-none"
                />
                {exactMatch && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[11px] font-semibold text-[#5CD62E]">
                    <Check className="h-3.5 w-3.5" />
                    Kollektiv-Match
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-[#F2EDE8]/50">
                  {exactMatch
                    ? `Erkannt: ${exactMatch.displayName} (${ROLE_LABELS[exactMatch.role]})`
                    : 'Tippe einen der 8 Namen für Direkt-Freischaltung.'}
                </span>

                <button
                  type="submit"
                  disabled={!searchQuery.trim()}
                  className="aap-gradient-bg inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition-opacity disabled:opacity-40 cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Einloggen</span>
                </button>
              </div>
            </form>
          </div>

          {/* Feedback Toast */}
          {feedbackMsg && (
            <div className="rounded-lg border border-[#4AB91E]/50 bg-[#4AB91E]/20 px-3.5 py-2 text-center text-xs font-semibold text-[#5CD62E]">
              {feedbackMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
