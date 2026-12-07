/**
 * Authentication and Member Role Definitions for AAP Wiki.
 * 
 * Supports the public read-only model vs. authenticated members-only editing.
 */

export type UserRole = 'guest' | 'member' | 'editor' | 'admin';

export interface UserPermissions {
  canViewPublicPages: boolean;
  canViewDrafts: boolean;
  canEditArticles: boolean;
  canCreateArticles: boolean;
  canDeleteArticles: boolean;
  canUploadMedia: boolean;
  canManageCategories: boolean;
  canManageHotspots: boolean;
  canManageRelations: boolean;
  canAccessAdminPanel: boolean;
}

export interface WikiUser {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  role: UserRole;
  avatarUrl?: string;
  title?: string; // e.g. "AAP Archivar", "Lore-Beauftragter", "Lead Developer"
  joinedAt: string;
}

export const ROLE_PERMISSIONS: Record<UserRole, UserPermissions> = {
  guest: {
    canViewPublicPages: true,
    canViewDrafts: false,
    canEditArticles: false,
    canCreateArticles: false,
    canDeleteArticles: false,
    canUploadMedia: false,
    canManageCategories: false,
    canManageHotspots: false,
    canManageRelations: false,
    canAccessAdminPanel: false,
  },
  member: {
    canViewPublicPages: true,
    canViewDrafts: true,
    canEditArticles: true,
    canCreateArticles: true,
    canDeleteArticles: false,
    canUploadMedia: true,
    canManageCategories: false,
    canManageHotspots: true,
    canManageRelations: true,
    canAccessAdminPanel: false,
  },
  editor: {
    canViewPublicPages: true,
    canViewDrafts: true,
    canEditArticles: true,
    canCreateArticles: true,
    canDeleteArticles: true,
    canUploadMedia: true,
    canManageCategories: true,
    canManageHotspots: true,
    canManageRelations: true,
    canAccessAdminPanel: false,
  },
  admin: {
    canViewPublicPages: true,
    canViewDrafts: true,
    canEditArticles: true,
    canCreateArticles: true,
    canDeleteArticles: true,
    canUploadMedia: true,
    canManageCategories: true,
    canManageHotspots: true,
    canManageRelations: true,
    canAccessAdminPanel: true,
  },
};

export const ROLE_LABELS: Record<UserRole, string> = {
  guest: 'Öffentlicher Besucher',
  member: 'AAP Kollektiv-Mitglied',
  editor: 'Lore-Redakteur',
  admin: 'Administrator',
};

export interface AccountCredentialSummary {
  username: string;
  displayName: string;
  title?: string;
  hasPassword: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AuthStatusResponse {
  serverAuthAvailable: boolean;
  initialized: boolean;
  hasEnvPasscode: boolean;
  accounts: AccountCredentialSummary[];
}

export const KOLLEKTIV_ACCOUNTS: WikiUser[] = [
  {
    id: 'user-luyeet',
    username: 'LuYeet',
    displayName: 'LuYeet',
    title: 'AAP Kollektivleitung & Initiator',
    role: 'admin',
    avatarUrl: '/temp/temp-aap-hero.svg',
    joinedAt: '2023-01-01T00:00:00Z',
  },
  {
    id: 'user-royeastmancodec',
    username: 'RoyEastmanCodec',
    displayName: 'RoyEastmanCodec',
    title: 'Filmregie & Hauptdrehbuch',
    role: 'admin',
    avatarUrl: '/temp/temp-der-flexer.svg',
    joinedAt: '2023-03-12T00:00:00Z',
  },
  {
    id: 'user-royboy',
    username: 'Royboy',
    displayName: 'Royboy',
    title: 'Kreativ-Entwicklung & Audioproduktion',
    role: 'admin',
    avatarUrl: '/temp/temp-der-flexer.svg',
    joinedAt: '2023-04-05T00:00:00Z',
  },
  {
    id: 'user-dimitrigorbatschow',
    username: 'DimitriGorbatschow',
    displayName: 'DimitriGorbatschow',
    title: 'Sicherheit & Bad Vöslau Taktik',
    role: 'admin',
    avatarUrl: '/temp/temp-bad-voslau-map.svg',
    joinedAt: '2023-06-20T00:00:00Z',
  },
  {
    id: 'user-anderson',
    username: 'Anderson',
    displayName: 'Anderson',
    title: 'Hüter des GP Towers & Archivist',
    role: 'admin',
    avatarUrl: '/temp/temp-rodriguez-haupt.svg',
    joinedAt: '2023-01-15T00:00:00Z',
  },
  {
    id: 'user-rodriguezsanchez',
    username: 'RodriguezSanchez',
    displayName: 'RodriguezSanchez',
    title: 'Reichsverwaltung & Beobachter',
    role: 'admin',
    avatarUrl: '/temp/temp-rodriguez-ura.svg',
    joinedAt: '2023-01-10T00:00:00Z',
  },
  {
    id: 'user-susoweger',
    username: 'Susoweger',
    displayName: 'Susoweger',
    title: 'Kollektiv-Autor & Lore-Scout',
    role: 'admin',
    avatarUrl: '/temp/temp-jason-black.svg',
    joinedAt: '2023-08-01T00:00:00Z',
  },
  {
    id: 'user-heinzruediger',
    username: 'HeinzRüdiger',
    displayName: 'HeinzRüdiger',
    title: 'Technik & Archiv-Dokumentation',
    role: 'admin',
    avatarUrl: '/temp/temp-aap-hero.svg',
    joinedAt: '2023-09-18T00:00:00Z',
  },
  {
    id: 'user-nixime',
    username: 'Nixime',
    displayName: 'Nixime',
    title: 'Kollektiv-Admin & Kreativ-Mitglied',
    role: 'admin',
    avatarUrl: '/temp/temp-falling-worlds.svg',
    joinedAt: '2024-01-12T00:00:00Z',
  },
  {
    id: 'user-dr-stones',
    username: 'Dr. Stones',
    displayName: 'Dr. Stones',
    title: 'Kollektiv-Admin & Wissenschafts-Lore',
    role: 'admin',
    avatarUrl: '/temp/temp-overload.svg',
    joinedAt: '2024-02-04T00:00:00Z',
  },
  {
    id: 'user-disayakiller',
    username: 'Disayakiller',
    displayName: 'Disayakiller',
    title: 'Kollektiv-Admin & Story-Archiv',
    role: 'admin',
    avatarUrl: '/temp/temp-raceways.svg',
    joinedAt: '2024-03-19T00:00:00Z',
  },
  {
    id: 'user-gothserk',
    username: 'Gothserk',
    displayName: 'Gothserk',
    title: 'Kollektiv-Admin & Weltenbau',
    role: 'admin',
    avatarUrl: '/temp/temp-schwitzerreich.svg',
    joinedAt: '2024-04-22T00:00:00Z',
  },
];

export function findKollektivAccount(usernameOrId: string): WikiUser | undefined {
  const norm = usernameOrId.trim().toLowerCase();
  if (!norm) return undefined;
  return KOLLEKTIV_ACCOUNTS.find(
    (u) =>
      u.username.toLowerCase() === norm ||
      u.displayName.toLowerCase() === norm ||
      u.id.toLowerCase() === norm
  );
}

export function getPermissionsForRole(role: UserRole): UserPermissions {
  return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.guest;
}
