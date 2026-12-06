'use client';

import React, { createContext, useContext, useState } from 'react';
import {
  findKollektivAccount,
  getPermissionsForRole,
  KOLLEKTIV_ACCOUNTS,
  UserPermissions,
  UserRole,
  WikiUser,
} from '@/types/auth';

interface AuthContextValue {
  user: WikiUser | null;
  isLoggedIn: boolean;
  role: UserRole;
  permissions: UserPermissions;
  loginAsDemo(username: string): void;
  loginAsKollektiv(username: string): boolean;
  login(username: string, displayName?: string, role?: UserRole): void;
  logout(): void;
  canEdit: boolean;
  canCreate: boolean;
  canManage: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_STORAGE_KEY = 'aap_wiki_member_session';

export function WikiAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<WikiUser | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = window.localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as WikiUser;
        if (parsed && parsed.role) {
          return parsed;
        }
      }
    } catch {
      // Ignore localStorage errors
    }
    return null;
  });

  const role: UserRole = user?.role || 'guest';
  const permissions = getPermissionsForRole(role);

  const loginAsDemo = (username: string) => {
    const found = findKollektivAccount(username);
    if (found) {
      setUser(found);
      try {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(found));
      } catch {
        // Ignore
      }
    }
  };

  const loginAsKollektiv = (username: string): boolean => {
    const found = findKollektivAccount(username);
    if (found) {
      setUser(found);
      try {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(found));
      } catch {
        // Ignore
      }
      return true;
    }
    return false;
  };

  const login = (username: string, displayName?: string, userRole?: UserRole) => {
    // If entered name matches any Kollektiv account, link to it automatically
    const existing = findKollektivAccount(username);
    if (existing) {
      setUser(existing);
      try {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(existing));
      } catch {
        // Ignore
      }
      return;
    }

    const newUser: WikiUser = {
      id: `user-${Date.now()}`,
      username: username.trim(),
      displayName: displayName || username.trim(),
      role: userRole || 'member',
      title: userRole === 'admin' ? 'Administrator' : 'Kollektiv-Mitglied',
      joinedAt: new Date().toISOString(),
    };
    setUser(newUser);
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newUser));
    } catch {
      // Ignore
    }
  };

  const logout = () => {
    setUser(null);
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const value: AuthContextValue = {
    user,
    isLoggedIn: !!user,
    role,
    permissions,
    loginAsDemo,
    loginAsKollektiv,
    login,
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
    // Graceful fallback if called outside provider
    const permissions = getPermissionsForRole('guest');
    return {
      user: null,
      isLoggedIn: false,
      role: 'guest',
      permissions,
      loginAsDemo: () => {},
      loginAsKollektiv: () => false,
      login: () => {},
      logout: () => {},
      canEdit: false,
      canCreate: false,
      canManage: false,
    };
  }
  return context;
}
