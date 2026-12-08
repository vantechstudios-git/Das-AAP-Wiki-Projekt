/**
 * Unified Storage Adapter Interface for AAP Wiki.
 * 
 * Provides transparent persistence switching:
 * 1. StaticStorageAdapter: Read-only memory snapshot (used during Next.js SSG / GitHub Pages export)
 * 2. LocalStorageAdapter: Browser persistence for member test edits without requiring backend setup
 * 3. ApiStorageAdapter: Stub for future Firebase or REST backend integration
 */

import { WikiDatabase, WikiPage } from '@/types/wiki';
import { SEED_WIKI_DATA } from '@/lib/seed-data';

export interface WikiStorageAdapter {
  name: string;
  isReadOnly: boolean;
  loadDatabase(): Promise<WikiDatabase>;
  saveDatabase(db: WikiDatabase): Promise<void>;
  savePage(page: WikiPage): Promise<WikiPage>;
  deletePage(slug: string): Promise<boolean>;
  resetToDefaults(): Promise<WikiDatabase>;
}

const LOCAL_STORAGE_KEY = 'aap_wiki_db_v1';

/**
 * Static read-only adapter (always delivers initial seed data, safe for SSG/Pages).
 */
export class StaticStorageAdapter implements WikiStorageAdapter {
  name = 'Static Seed Storage';
  isReadOnly = true;

  async loadDatabase(): Promise<WikiDatabase> {
    return structuredClone(SEED_WIKI_DATA);
  }

  async saveDatabase(): Promise<void> {
    // No-op in static read-only mode
  }

  async savePage(page: WikiPage): Promise<WikiPage> {
    return page;
  }

  async deletePage(): Promise<boolean> {
    return false;
  }

  async resetToDefaults(): Promise<WikiDatabase> {
    return structuredClone(SEED_WIKI_DATA);
  }
}

/**
 * LocalStorage adapter for immediate browser-local persistence.
 * Allows members to edit and create pages in testing without needing a remote DB.
 */
export class LocalStorageAdapter implements WikiStorageAdapter {
  name = 'Browser LocalStorage';
  isReadOnly = false;

  async loadDatabase(): Promise<WikiDatabase> {
    if (typeof window === 'undefined') {
      return structuredClone(SEED_WIKI_DATA);
    }
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) {
        const seed = structuredClone(SEED_WIKI_DATA);
        window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      const parsed = JSON.parse(raw) as WikiDatabase;
      if (!parsed || !Array.isArray(parsed.pages)) {
        return structuredClone(SEED_WIKI_DATA);
      }
      return parsed;
    } catch {
      return structuredClone(SEED_WIKI_DATA);
    }
  }

  async saveDatabase(db: WikiDatabase): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors when server persistence handles full storage
    }
  }

  async savePage(page: WikiPage): Promise<WikiPage> {
    const db = await this.loadDatabase();
    const existingIndex = db.pages.findIndex((p) => p.slug === page.slug || p.id === page.id);
    const updatedPage: WikiPage = {
      ...page,
      updatedAt: new Date().toISOString(),
    };
    if (existingIndex >= 0) {
      db.pages[existingIndex] = updatedPage;
    } else {
      db.pages.push(updatedPage);
    }
    await this.saveDatabase(db);
    return updatedPage;
  }

  async deletePage(slug: string): Promise<boolean> {
    const db = await this.loadDatabase();
    const initialLen = db.pages.length;
    db.pages = db.pages.filter((p) => p.slug !== slug);
    if (db.pages.length !== initialLen) {
      await this.saveDatabase(db);
      return true;
    }
    return false;
  }

  async resetToDefaults(): Promise<WikiDatabase> {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
    return structuredClone(SEED_WIKI_DATA);
  }
}

/**
 * Stub for future Firebase or API routes.
 */
export class RemoteApiStorageAdapter implements WikiStorageAdapter {
  name = 'Remote Backend / Firebase';
  isReadOnly = false;

  constructor(private apiBaseUrl: string = '/api/wiki') {}

  async loadDatabase(): Promise<WikiDatabase> {
    const res = await fetch(this.apiBaseUrl);
    if (!res.ok) throw new Error('Failed to load database from remote API');
    return (await res.json()) as WikiDatabase;
  }

  async saveDatabase(db: WikiDatabase): Promise<void> {
    await fetch(this.apiBaseUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(db),
    });
  }

  async savePage(page: WikiPage): Promise<WikiPage> {
    const res = await fetch(`${this.apiBaseUrl}/pages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(page),
    });
    if (!res.ok) throw new Error('Failed to save page to remote API');
    return (await res.json()) as WikiPage;
  }

  async deletePage(slug: string): Promise<boolean> {
    const res = await fetch(`${this.apiBaseUrl}/pages/${encodeURIComponent(slug)}`, {
      method: 'DELETE',
    });
    return res.ok;
  }

  async resetToDefaults(): Promise<WikiDatabase> {
    return structuredClone(SEED_WIKI_DATA);
  }
}

/**
 * Returns the recommended adapter depending on the runtime context.
 */
export function getStorageAdapter(): WikiStorageAdapter {
  if (typeof window === 'undefined' || process.env.STATIC_EXPORT === 'true') {
    return new StaticStorageAdapter();
  }
  return new LocalStorageAdapter();
}
