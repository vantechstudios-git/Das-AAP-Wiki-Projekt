export type WikiPageType = string;

export interface PageTypeDefinition {
  id: string;
  label: string;
  pluralLabel?: string;
  color?: string;
}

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
  isDivider?: boolean;
  isSpoiler?: boolean;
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
  imageUrl?: string;
  imageCaption?: string;
  linkSlug?: string;
  accentColor?: string;
}

export interface WikiTimeline {
  id: string;
  title: string;
  description: string;
  layout?: 'vertical' | 'alternating' | 'compact';
  entries: TimelineEntry[];
  updatedAt: string;
}

export interface SectionTabItem {
  id: string;
  label: string;
  heading?: string;
  body: string;
}

export interface CustomGraphNode {
  id: string;
  label: string;
  color: string;
  linkSlug?: string;
  x?: number;
  y?: number;
  note?: string;
}

export interface CustomGraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
  color?: string;
  dashed?: boolean;
}

export interface WikiPageColorScheme {
  enabled: boolean;
  presetId?: string;
  canvasColor: string;
  surfaceColor: string;
  accentPrimary: string;
  accentSecondary: string;
  panelBorderColor?: string;
  textColor?: string;
  linkColor?: string;
  missingLinkColor?: string;
}

export type ImageFitMode = 'cover' | 'contain';
export type ImageAspectRatio = 'auto' | '1:1' | '4:3' | '16:9' | '3:4' | 'custom';
export type GalleryGridFormat = 'portrait' | 'box' | 'wide' | 'full';
export type TableBlockScale = 'sm' | 'md' | 'lg';
export type TableBlockWidth = 'auto' | 'compact' | 'normal' | 'wide' | 'full';
export type TableCellAlign = 'left' | 'center' | 'right';

export type WikiBlock =
  | {
      id: string;
      type: 'heading';
      level: 1 | 2 | 3 | 4;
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
      fitMode?: ImageFitMode;
      noBackground?: boolean;
      hideCaption?: boolean;
      aspectRatio?: ImageAspectRatio;
      customHeightPx?: number;
    }
  | {
      id: string;
      type: 'callout';
      kind: 'summary' | 'note' | 'lore';
      title: string;
      text: string;
      collapsedByDefault?: boolean;
    }
  | {
      id: string;
      type: 'gallery';
      title?: string;
      mode: 'grid' | 'slideshow' | 'ring';
      gridFormat?: GalleryGridFormat;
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
      imageDisplayMode?: 'crop' | 'fit-frame';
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
      mapMode?: 'global' | 'custom';
      customMap?: HotspotMap;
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
      layout?: 'vertical' | 'alternating' | 'compact';
      entries: TimelineEntry[];
    }
  | {
      id: string;
      type: 'tabs';
      title?: string;
      tabs: SectionTabItem[];
    }
  | {
      id: string;
      type: 'video';
      url: string;
      title?: string;
      caption?: string;
      align?: 'left' | 'right' | 'center' | 'wide';
      widthPx?: number;
      posterUrl?: string;
      loop?: boolean;
      muted?: boolean;
      autoplay?: boolean;
    }
  | {
      id: string;
      type: 'audio';
      url: string;
      title?: string;
      artist?: string;
      caption?: string;
      align?: 'left' | 'right' | 'center' | 'wide';
      widthPx?: number;
      loop?: boolean;
    }
  | {
      id: string;
      type: 'lore_graph';
      title?: string;
      heightPx?: number;
      nodes: CustomGraphNode[];
      edges: CustomGraphEdge[];
    }
  | {
      id: string;
      type: 'table';
      title?: string;
      caption?: string;
      headers: string[];
      rows: string[][];
      hasHeaderRow?: boolean;
      highlightFirstCol?: boolean;
      striped?: boolean;
      bordered?: boolean;
      scale?: TableBlockScale;
      widthMode?: TableBlockWidth;
      widthPercent?: number;
      align?: 'left' | 'center' | 'right';
      colAligns?: TableCellAlign[];
    };

export type BackgroundGradientVariant =
  | 'radial-aura'
  | 'diagonal-split'
  | 'conic-vortex'
  | 'mesh-duo'
  | 'aurora-waves'
  | 'duotone-horizon';

export type BackgroundPatternType =
  | 'none'
  | 'dots'
  | 'grid'
  | 'diagonal-stripes'
  | 'hex';

export interface WikiPageBackground {
  mode: 'default' | 'gradient' | 'image';
  color?: string;
  secondaryColor?: string;
  gradientVariant?: BackgroundGradientVariant;
  pattern?: BackgroundPatternType;
  patternOpacity?: number;
  imageUrl?: string;
  overlayOpacity?: number;
  blur?: boolean;
}

export type WikiTocPosition = 'inline' | 'top' | 'sidebar' | 'hidden';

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
  tocPosition?: WikiTocPosition;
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
  tocPosition?: WikiTocPosition;
  flames?: number;
  flamedBy?: string[];
  status: 'published' | 'draft';
  recommendedSlugs?: string[];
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
  realm?: 'overworld' | 'underworld';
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
  source:
    | 'auto-characters'
    | 'auto-works'
    | 'auto-world'
    | 'auto-locations'
    | 'auto-systems'
    | 'auto-category'
    | 'auto-page-type'
    | 'custom';
  autoCategory?: string;
  autoPageType?: string;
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

export interface SiteSagaItem {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  summary: string;
  tags: string[];
  targetSlug: string;
}

export interface SiteRingWorkItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  image: string;
  badge: string;
  slug: string;
}

export interface SiteChannelItem {
  id: string;
  platform: string;
  handle: string;
  description: string;
  url: string;
  accent: string;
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
  aboutKicker?: string;
  aboutHeadline?: string;
  aboutParagraphs?: string[];
  universeKicker?: string;
  universeHeadline?: string;
  universeParagraphs?: string[];
  universeStats?: { id: string; value: string; label: string }[];
  sagasKicker?: string;
  sagasHeadline?: string;
  sagasSubtitle?: string;
  sagas?: SiteSagaItem[];
  ringKicker?: string;
  ringHeadline?: string;
  ringSubtitle?: string;
  ringWorks?: SiteRingWorkItem[];
  featuredKicker?: string;
  featuredHeadline?: string;
  featuredIntro?: string;
  recommendedMode?: 'interest_random' | 'random' | 'interest';
  recommendedSlugs?: string[];
  quoteText?: string;
  channelsKicker?: string;
  channelsHeadline?: string;
  channelsSubtitle?: string;
  officialChannels?: SiteChannelItem[];
  pageTypes?: PageTypeDefinition[];
  version?: string;
}

export interface WikiDatabase {
  pages: WikiPage[];
  categories: WikiCategory[];
  hotspotMaps: HotspotMap[];
  timelines?: WikiTimeline[];
  relations: LoreRelation[];
  templates: InfoboxTemplate[];
  siteConfig?: SiteConfig;
}

export interface PageEditPresence {
  pageId: string;
  slug: string;
  editorUsername: string;
  editorDisplayName: string;
  startedAt: string;
  isOwnSession?: boolean;
}

export interface CommandCenterPresence {
  editorUsername: string;
  editorDisplayName: string;
  tab: string;
  startedAt: string;
  isOwnSession?: boolean;
}

export type WikiPatchOperation =
  | {
      action: 'save_categories';
      categories: WikiCategory[];
      renamedPairs?: { oldName: string; newName: string }[];
    }
  | { action: 'save_category'; category: WikiCategory }
  | { action: 'save_page_types'; pageTypes: PageTypeDefinition[] }
  | { action: 'save_header_nav'; headerNav: HeaderNavDropdown[] }
  | { action: 'save_frontpage_config'; siteConfig: SiteConfig }
  | { action: 'save_site_config'; siteConfig: SiteConfig }
  | { action: 'save_page'; page: WikiPage; sessionId?: string }
  | { action: 'delete_page'; slug: string }
  | { action: 'duplicate_page'; page: WikiPage }
  | { action: 'toggle_page_status'; slug: string }
  | { action: 'save_map'; map: HotspotMap }
  | { action: 'save_timelines'; timelines: WikiTimeline[] }
  | { action: 'add_relation'; relation: LoreRelation }
  | { action: 'update_relation'; relation: LoreRelation }
  | { action: 'delete_relation'; id: string };

