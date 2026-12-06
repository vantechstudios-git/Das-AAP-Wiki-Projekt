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
    }
  | {
      id: string;
      type: 'gallery';
      title?: string;
      mode: 'grid' | 'slideshow';
      items: GalleryItem[];
    }
  | {
      id: string;
      type: 'infobox';
      templateName: string;
      title: string;
      tabs: InfoboxTab[];
      fields: InfoboxField[];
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

export interface WikiDatabase {
  pages: WikiPage[];
  categories: WikiCategory[];
  hotspotMaps: HotspotMap[];
  relations: LoreRelation[];
  templates: InfoboxTemplate[];
}
