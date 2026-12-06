/**
 * Media and Asset Registry Types for AAP Wiki.
 * 
 * Supports both clear temporary placeholder assets and production uploaded media.
 */

export type MediaAssetCategory =
  | 'character'
  | 'work'
  | 'location'
  | 'map'
  | 'system'
  | 'misc';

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
  /**
   * When true, clearly rendered as a stylized temporary artwork
   * to avoid confusing mock art with official production assets.
   */
  isPlaceholder: boolean;
  category: MediaAssetCategory;
  tags?: string[];
}

export const SEED_MEDIA_ASSETS: MediaAsset[] = [
  {
    id: 'media-rodriguez-haupt',
    filename: 'reada.png',
    url: '/temp/temp-rodriguez-haupt.svg',
    title: 'Rodriguez Sanchez (Haupt / Anderson Büro)',
    caption: 'Dunkelblonde Haare, Schnauzer, brauner Büroanzug im GP Tower',
    uploadedBy: 'Anderson',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'character',
    tags: ['rodriguez', 'gadw', 'gp-tower'],
  },
  {
    id: 'media-rodriguez-ura',
    filename: 'rodriguez.png',
    url: '/temp/temp-rodriguez-ura.svg',
    title: 'Rodriguez Sanchez (URA / Wahre Gestalt)',
    caption: 'Kosmischer Beobachter & Voidmirror-Form',
    uploadedBy: 'Anderson',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'character',
    tags: ['rodriguez', 'ura', 'voidmirror'],
  },
  {
    id: 'media-bad-voslau-map',
    filename: 'bad_voeslau_untergrund.png',
    url: '/temp/temp-bad-voslau-map.svg',
    title: 'Untergrundreich Bad Vöslau (Kavernen-Sektoren)',
    caption: 'Schichtenplan von Bastion bis Kristallkavernen',
    uploadedBy: 'Lukas Forstner',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'map',
    tags: ['bad-vöslau', 'kavernen', 'map'],
  },
  {
    id: 'media-der-flexer',
    filename: 'der_flexer_cover.png',
    url: '/temp/temp-der-flexer.svg',
    title: 'Der Flexer (Film-Plakat)',
    caption: 'Kinowerk der Austrian Anime Productions',
    uploadedBy: 'Lukas Forstner',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'work',
    tags: ['film', 'der-flexer'],
  },
  {
    id: 'media-jason-black',
    filename: 'jason_black_cover.png',
    url: '/temp/temp-jason-black.svg',
    title: 'Jason Black (Buchband / Lore)',
    caption: 'Kanonisches Werk über Jason Black und den göttlichen Koffer',
    uploadedBy: 'Anderson',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'work',
    tags: ['buch', 'jason-black'],
  },
  {
    id: 'media-aap-hero',
    filename: 'aap_hero_banner.png',
    url: '/temp/temp-aap-hero.svg',
    title: 'AAP Hero Showcase (Atmosphärenbanner)',
    caption: 'Obsidian & Rot-Grün-Aura der AAP',
    uploadedBy: 'Lukas Forstner',
    uploadedAt: '2026-12-01T12:00:00Z',
    isPlaceholder: true,
    category: 'misc',
    tags: ['banner', 'hero'],
  },
];
