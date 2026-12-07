'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AuthStatusResponse,
  getPermissionsForRole,
  UserPermissions,
  UserRole,
  WikiUser,
} from '@/types/auth';
import { withBasePath } from '@/lib/assets';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  user: WikiUser | null;
  token: string | null;
  isLoggedIn: boolean;
  sessionChecked: boolean;
  role: UserRole;
  permissions: UserPermissions;
  authStatus: AuthStatusResponse | null;
  refreshAuthStatus: () => Promise<AuthStatusResponse | null>;
  loginWithPassword: (username: string, password: string) => Promise<AuthActionResult>;
  bootstrapFirstAdmin: (username: string, password: string) => Promise<AuthActionResult>;
  setAccountPassword: (targetUsername: string, password: string) => Promise<AuthActionResult>;
  clearAccountPassword: (targetUsername: string) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  canEdit: boolean;
  canCreate: boolean;
  canManage: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STATIC_UNAVAILABLE_STATUS: AuthStatusResponse = {
  serverAuthAvailable: false,
  initialized: false,
  hasEnvPasscode: false,
  accounts: [],
};

export function WikiAuthProvider({ children }: { children: React.ReactNode }) {
  // Active session is maintained via HttpOnly server cookie + optional memory Bearer token
  const [user, setUser] = useState<WikiUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);

  const role: UserRole = user?.role || 'guest';
  const permissions = getPermissionsForRole(role);

  const refreshAuthStatus = useCallback(async (): Promise<AuthStatusResponse | null> => {
    try {
      const res = await fetch(withBasePath('/api/auth/status'), {
        cache: 'no-store',
        credentials: 'include',
      });
      if (!res.ok) {
        setAuthStatus(STATIC_UNAVAILABLE_STATUS);
        return STATIC_UNAVAILABLE_STATUS;
      }
      const data = (await res.json()) as AuthStatusResponse;
      if (!data || typeof data.serverAuthAvailable !== 'boolean') {
        setAuthStatus(STATIC_UNAVAILABLE_STATUS);
        return STATIC_UNAVAILABLE_STATUS;
      }
      setAuthStatus(data);
      return data;
    } catch {
      setAuthStatus(STATIC_UNAVAILABLE_STATUS);
      return STATIC_UNAVAILABLE_STATUS;
    }
  }, []);

  // Restore logged-in session across page reloads via HttpOnly cookie
  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      try {
        const res = await fetch(withBasePath('/api/auth/session'), {
          cache: 'no-store',
          credentials: 'include',
        });
        if (!cancelled && res.ok) {
          const data = (await res.json().catch(() => null)) as { user?: WikiUser; token?: string } | null;
          if (data?.user) {
            setUser(data.user);
            if (data.token) {
              setToken(data.token);
            }
          }
        }
      } catch {
        // Static export or offline
      } finally {
        if (!cancelled) {
          setSessionChecked(true);
        }
      }
    }
    async function loadInitialStatus() {
      try {
        const res = await fetch(withBasePath('/api/auth/status'), {
          cache: 'no-store',
          credentials: 'include',
        });
        if (cancelled) return;
        if (!res.ok) {
          setAuthStatus(STATIC_UNAVAILABLE_STATUS);
          return;
        }
        const data = (await res.json()) as AuthStatusResponse;
        if (!data || typeof data.serverAuthAvailable !== 'boolean') {
          setAuthStatus(STATIC_UNAVAILABLE_STATUS);
          return;
        }
        setAuthStatus(data);
      } catch {
        if (!cancelled) {
          setAuthStatus(STATIC_UNAVAILABLE_STATUS);
        }
      }
    }
    void restoreSession();
    void loadInitialStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const loginWithPassword = useCallback(
    async (username: string, password: string): Promise<AuthActionResult> => {
      try {
        const res = await fetch(withBasePath('/api/auth/login'), {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'AAPWiki',
          },
          body: JSON.stringify({ username, password }),
        });

        const data = (await res.json().catch(() => null)) as {
          token?: string;
          user?: WikiUser;
          error?: string;
        } | null;

        if (!res.ok || !data?.token || !data?.user) {
          return {
            ok: false,
            error: data?.error || 'Benutzername oder Passwort ungültig.',
          };
        }

        setToken(data.token);
        setUser(data.user);
        await refreshAuthStatus();
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Authentifizierungsserver nicht erreichbar.',
        };
      }
    },
    [refreshAuthStatus]
  );

  const bootstrapFirstAdmin = useCallback(
    async (username: string, password: string): Promise<AuthActionResult> => {
      try {
        const res = await fetch(withBasePath('/api/auth/bootstrap'), {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'AAPWiki',
          },
          body: JSON.stringify({ username, password }),
        });

        const data = (await res.json().catch(() => null)) as {
          token?: string;
          user?: WikiUser;
          status?: AuthStatusResponse;
          error?: string;
        } | null;

        if (!res.ok || !data?.token || !data?.user) {
          return {
            ok: false,
            error: data?.error || 'Erst-Einrichtung fehlgeschlagen.',
          };
        }

        setToken(data.token);
        setUser(data.user);
        if (data.status) {
          setAuthStatus(data.status);
        } else {
          await refreshAuthStatus();
        }
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Authentifizierungsserver nicht erreichbar.',
        };
      }
    },
    [refreshAuthStatus]
  );

  const setAccountPassword = useCallback(
    async (targetUsername: string, password: string): Promise<AuthActionResult> => {
      if (!user) {
        return { ok: false, error: 'Keine aktive Admin-Sitzung.' };
      }

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AAPWiki',
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const res = await fetch(withBasePath('/api/auth/accounts'), {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            action: 'set',
            targetUsername,
            password,
          }),
        });

        const data = (await res.json().catch(() => null)) as {
          status?: AuthStatusResponse;
          error?: string;
        } | null;

        if (!res.ok) {
          if (res.status === 401) {
            setUser(null);
            setToken(null);
          }
          return {
            ok: false,
            error: data?.error || 'Passwort konnte nicht gespeichert werden.',
          };
        }

        if (data?.status) {
          setAuthStatus(data.status);
        } else {
          await refreshAuthStatus();
        }
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Serverfehler beim Speichern des Passworts.',
        };
      }
    },
    [user, token, refreshAuthStatus]
  );

  const clearAccountPassword = useCallback(
    async (targetUsername: string): Promise<AuthActionResult> => {
      if (!user) {
        return { ok: false, error: 'Keine aktive Admin-Sitzung.' };
      }

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Requested-With': 'AAPWiki',
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const res = await fetch(withBasePath('/api/auth/accounts'), {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            action: 'clear',
            targetUsername,
          }),
        });

        const data = (await res.json().catch(() => null)) as {
          status?: AuthStatusResponse;
          error?: string;
        } | null;

        if (!res.ok) {
          if (res.status === 401) {
            setUser(null);
            setToken(null);
          }
          return {
            ok: false,
            error: data?.error || 'Passwort konnte nicht entfernt werden.',
          };
        }

        if (data?.status) {
          setAuthStatus(data.status);
        } else {
          await refreshAuthStatus();
        }
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Serverfehler beim Entfernen des Passworts.',
        };
      }
    },
    [user, token, refreshAuthStatus]
  );

  const logout = useCallback(async () => {
    setUser(null);
    setToken(null);
    try {
      await fetch(withBasePath('/api/auth/logout'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'AAPWiki' },
      });
    } catch {
      // Ignore network errors during logout
    }
  }, []);

  const value: AuthContextValue = {
    user,
    token,
    isLoggedIn: Boolean(user),
    sessionChecked,
    role,
    permissions,
    authStatus,
    refreshAuthStatus,
    loginWithPassword,
    bootstrapFirstAdmin,
    setAccountPassword,
    clearAccountPassword,
    logout,
    canEdit: permissions.canEditArticles,
    canCreate: permissions.canCreateArticles,
    canManage: permissions.canAccessAdminPanel || permissions.canManageCategories,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useWikiAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    const permissions = getPermissionsForRole('guest');
    return {
      user: null,
      token: null,
      isLoggedIn: false,
      sessionChecked: true,
      role: 'guest',
      permissions,
      authStatus: null,
      refreshAuthStatus: async () => null,
      loginWithPassword: async () => ({ ok: false, error: 'AuthProvider fehlt.' }),
      bootstrapFirstAdmin: async () => ({ ok: false, error: 'AuthProvider fehlt.' }),
      setAccountPassword: async () => ({ ok: false, error: 'AuthProvider fehlt.' }),
      clearAccountPassword: async () => ({ ok: false, error: 'AuthProvider fehlt.' }),
      logout: async () => {},
      canEdit: false,
      canCreate: false,
      canManage: false,
    };
  }
  return context;
}
