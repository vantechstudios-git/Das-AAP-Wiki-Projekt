/**
 * Media and Asset Registry Types for AAP Wiki.
 *
 * Supports both clear temporary placeholder assets (/public/temp/*.svg)
 * and member-added media assets stored locally or externally.
 */

export type MediaAssetCategory =
  | 'character'
  | 'work'
  | 'location'
  | 'map'
  | 'system'
  | 'misc';

export type MediaType = 'image' | 'video' | 'audio';

export interface MediaAsset {
  id: string;
  filename: string;
  url: string;
  thumbnailUrl?: string;
  title: string;
  caption?: string;
  uploadedBy: string;
  uploadedAt: string;
  fileSizeBytes?: number;
  dimensions?: {
    width: number;
    height: number;
  };
  durationSeconds?: number;
  /**
   * When true, clearly labeled as a stylized temporary artwork
   * so placeholder assets are never mistaken for final production renders.
   */
  isPlaceholder: boolean;
  sourceType?: 'temp' | 'upload' | 'link';
  mediaType?: MediaType;
  category: MediaAssetCategory;
  tags?: string[];
}

export const SEED_MEDIA_ASSETS: MediaAsset[] = [
  {
    id: 'media-rodriguez-haupt',
    filename: 'temp-rodriguez-haupt.svg',
    url: '/temp/temp-rodriguez-haupt.svg',
    title: 'Rodriguez Sanchez (GP Tower / GadW)',
    caption: 'TEMP-ARTWORK · Dunkelblonde Haare, Schnauzer, brauner Büroanzug',
    uploadedBy: 'Anderson',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'character',
    tags: ['rodriguez', 'gadw', 'gp-tower'],
  },
  {
    id: 'media-rodriguez-ura',
    filename: 'temp-rodriguez-ura.svg',
    url: '/temp/temp-rodriguez-ura.svg',
    title: 'Rodriguez Sanchez (URA / Beobachter)',
    caption: 'TEMP-ARTWORK · Ägyptische Gestalt & Voidmirror-Aspekt',
    uploadedBy: 'Anderson',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'character',
    tags: ['rodriguez', 'ura', 'voidmirror'],
  },
  {
    id: 'media-anderson',
    filename: 'temp-anderson.svg',
    url: '/temp/temp-anderson.svg',
    title: 'Anderson (Reichsverwalter)',
    caption: 'TEMP-ARTWORK · Herrscher des Untergrundreichs Bad Vöslau',
    uploadedBy: 'Anderson',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'character',
    tags: ['anderson', 'gp-tower', 'tee'],
  },
  {
    id: 'media-bad-voslau-map',
    filename: 'temp-bad-voslau-map.svg',
    url: '/temp/temp-bad-voslau-map.svg',
    title: 'Untergrundreich Bad Vöslau (Kavernen-Karte)',
    caption: 'TEMP-ARTWORK · Schichtenplan von Obere Bastion bis Kristallkavernen',
    uploadedBy: 'LuYeet',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'map',
    tags: ['bad-voeslau', 'kavernen', 'map'],
  },
  {
    id: 'media-der-flexer',
    filename: 'temp-der-flexer.svg',
    url: '/temp/temp-der-flexer.svg',
    title: 'Der Flexer (Film-Cover)',
    caption: 'TEMP-ARTWORK · Kinowerk der Austrian Anime Productions',
    uploadedBy: 'RoyEastmanCodec',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'work',
    tags: ['film', 'der-flexer'],
  },
  {
    id: 'media-jason-black',
    filename: 'temp-jason-black.svg',
    url: '/temp/temp-jason-black.svg',
    title: 'Jason Black (Buchband / Relikt-Lore)',
    caption: 'TEMP-ARTWORK · Kanonisches Werk über Jason Black & seinen Koffer',
    uploadedBy: 'Anderson',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'work',
    tags: ['buch', 'jason-black'],
  },
  {
    id: 'media-falling-worlds',
    filename: 'temp-falling-worlds.svg',
    url: '/temp/temp-falling-worlds.svg',
    title: 'Falling Worlds (Werk-Cover)',
    caption: 'TEMP-ARTWORK · Dimensionsübergreifende Erzählung',
    uploadedBy: 'RoyEastmanCodec',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'work',
    tags: ['falling-worlds', 'werk'],
  },
  {
    id: 'media-overload',
    filename: 'temp-overload.svg',
    url: '/temp/temp-overload.svg',
    title: 'Overload (Werk-Cover)',
    caption: 'TEMP-ARTWORK · Energie- & Magie-Eskalation im AAP-Kosmos',
    uploadedBy: 'Royboy',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'work',
    tags: ['overload', 'werk'],
  },
  {
    id: 'media-raceways',
    filename: 'temp-raceways.svg',
    url: '/temp/temp-raceways.svg',
    title: 'Raceways (Spiel-Cover)',
    caption: 'TEMP-ARTWORK · Hochgeschwindigkeits-Rennen in den Kavernen',
    uploadedBy: 'Susoweger',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'work',
    tags: ['spiel', 'raceways'],
  },
  {
    id: 'media-schwitzerreich',
    filename: 'temp-schwitzerreich.svg',
    url: '/temp/temp-schwitzerreich.svg',
    title: 'Schwitzerreich (Werk-Cover)',
    caption: 'TEMP-ARTWORK · Satirisch-epischer Zweig des Universums',
    uploadedBy: 'DimitriGorbatschow',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'work',
    tags: ['schwitzerreich', 'werk'],
  },
  {
    id: 'media-aap-hero',
    filename: 'temp-aap-hero.svg',
    url: '/temp/temp-aap-hero.svg',
    title: 'AAP Hero Showcase (Atmosphärenbanner)',
    caption: 'TEMP-ARTWORK · Obsidian & Rot-Grün-Aura der AAP',
    uploadedBy: 'LuYeet',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'misc',
    tags: ['banner', 'hero'],
  },
];
