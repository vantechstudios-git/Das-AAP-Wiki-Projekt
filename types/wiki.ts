export type WikiPageType = 'character' | 'work' | 'location' | 'system' | 'hub';

export interface InfoboxTab {
  id: string;
  label: string;
  imageUrl: string;
  caption?: string;
}

export interface InfoboxField {
  id: string;
  key: string;
  value: string;
}

export interface GalleryItem {
  id: string;
  url: string;
  label: string;
  linkSlug?: string;
  caption?: string;
}

export interface StatBarItem {
  id: string;
  label: string;
  value: number;
  max?: number;
  note?: string;
}

export interface TimelineEntry {
  id: string;
  era: string;
  title: string;
  detail: string;
  linkSlug?: string;
}

export interface SectionTabItem {
  id: string;
  label: string;
  heading?: string;
  body: string;
}

export interface WikiPageColorScheme {
  enabled: boolean;
  presetId?: string;
  canvasColor: string;
  surfaceColor: string;
  accentPrimary: string;
  accentSecondary: string;
}

export type WikiBlock =
  | {
      id: string;
      type: 'heading';
      level: 2 | 3;
      text: string;
    }
  | {
      id: string;
      type: 'paragraph';
      text: string;
    }
  | {
      id: string;
      type: 'quote';
      text: string;
      attribution?: string;
    }
  | {
      id: string;
      type: 'list';
      ordered: boolean;
      items: string[];
    }
  | {
      id: string;
      type: 'image';
      url: string;
      alt: string;
      caption?: string;
      align: 'left' | 'right' | 'center' | 'wide';
      widthPx?: number;
      wrapText?: boolean;
    }
  | {
      id: string;
      type: 'callout';
      kind: 'summary' | 'note' | 'lore';
      title: string;
      text: string;
    }
  | {
      id: string;
      type: 'gallery';
      title?: string;
      mode: 'grid' | 'slideshow' | 'ring';
      items: GalleryItem[];
    }
  | {
      id: string;
      type: 'infobox';
      templateName: string;
      title: string;
      tabs: InfoboxTab[];
      fields: InfoboxField[];
      widthPx?: number;
    }
  | {
      id: string;
      type: 'spoiler';
      title: string;
      warningText: string;
    }
  | {
      id: string;
      type: 'hotspot_map';
      mapId: string;
      title?: string;
    }
  | {
      id: string;
      type: 'stats';
      title?: string;
      items: StatBarItem[];
    }
  | {
      id: string;
      type: 'timeline';
      title?: string;
      entries: TimelineEntry[];
    }
  | {
      id: string;
      type: 'tabs';
      title?: string;
      tabs: SectionTabItem[];
    };

export interface WikiPageBackground {
  mode: 'default' | 'gradient' | 'image';
  color?: string;
  secondaryColor?: string;
  imageUrl?: string;
  overlayOpacity?: number;
  blur?: boolean;
}

export interface WikiRevision {
  id: string;
  createdAt: string;
  note: string;
  title: string;
  subtitle: string;
  summary: string;
  categories: string[];
  background?: WikiPageBackground;
  colorScheme?: WikiPageColorScheme;
  flames?: number;
  blocks: WikiBlock[];
}

export interface WikiPage {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  pageType: WikiPageType;
  categories: string[];
  featuredImage?: string;
  background?: WikiPageBackground;
  colorScheme?: WikiPageColorScheme;
  flames?: number;
  status: 'published' | 'draft';
  blocks: WikiBlock[];
  updatedAt: string;
  revisions: WikiRevision[];
}

export interface WikiCategory {
  slug: string;
  name: string;
  description: string;
  updatedAt: string;
}

export interface HotspotSpot {
  id: string;
  x: number;
  y: number;
  label: string;
  summary: string;
  targetSlug: string;
  kind: string;
}

export interface HotspotMap {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  spots: HotspotSpot[];
  updatedAt: string;
}

export interface LoreRelation {
  id: string;
  sourceSlug: string;
  targetSlug: string;
  label: string;
}

export interface InfoboxTemplate {
  id: string;
  name: string;
  pageType: WikiPageType;
  defaultFields: string[];
}

export type HeaderNavIcon =
  | 'compass'
  | 'users'
  | 'film'
  | 'globe'
  | 'sparkles'
  | 'map'
  | 'network'
  | 'book';

export interface HeaderNavLinkItem {
  id: string;
  label: string;
  targetType: 'view' | 'page' | 'category';
  targetValue: string;
}

export interface HeaderNavDropdown {
  id: string;
  label: string;
  icon: HeaderNavIcon;
  source: 'auto-characters' | 'auto-works' | 'auto-world' | 'custom';
  customItems?: HeaderNavLinkItem[];
}

export type CrystalTone =
  | 'emerald'
  | 'crimson'
  | 'amber'
  | 'jade'
  | 'sapphire'
  | 'amethyst'
  | 'ruby'
  | 'cyan'
  | 'plasma'
  | 'obsidian'
  | 'gold';

export interface CrystalPortalNode {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  tone: CrystalTone;
  icon: HeaderNavIcon | 'clock';
  targetType: 'view' | 'page' | 'category';
  targetValue: string;
}

export interface SiteConfig {
  heroKicker: string;
  heroHeadline: string;
  heroSubheadline: string;
  searchPlaceholder: string;
  gradientPrimary: string;
  gradientSecondary: string;
  heroBackdropUrl?: string;
  introStatement: string;
  spotlightSlug: string;
  crystals: CrystalPortalNode[];
  headerNav: HeaderNavDropdown[];
}

export interface WikiDatabase {
  pages: WikiPage[];
  categories: WikiCategory[];
  hotspotMaps: HotspotMap[];
  relations: LoreRelation[];
  templates: InfoboxTemplate[];
  siteConfig?: SiteConfig;
}
