import { SiteConfig } from '@/types/wiki';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  heroKicker: 'AAP Universum',
  heroHeadline: 'Eine Welt. Viele Geschichten. Ein Universum.',
  heroSubheadline:
    'Offizielles Wiki und Produktionsarchiv der Austrian Anime Productions — navigiere über die Kristalle direkt in Handlung, Werke, Timeline und Charakter-Dossiers.',
  searchPlaceholder: 'Wiki durchsuchen (z. B. Rodriguez, Bad Vöslau, Dimitri)…',
  gradientPrimary: '#240908',
  gradientSecondary: '#0B1F11',
  heroBackdropUrl: '/temp/temp-aap-hero.svg',
  introStatement:
    'Die AAP ist ein Kollektiv aus jungen Autoren, Filmemachern, Spieleentwicklern und weiteren Kreativen — vereint durch eine gemeinsame Welt.',
  spotlightSlug: 'rodriguez-sanchez',
  crystals: [
    {
      id: 'crystal-handlung',
      title: 'Handlung & Sagas',
      subtitle: 'Bad Vöslau, GP Tower & Hauptstory',
      badge: 'Kanon',
      tone: 'emerald',
      icon: 'book',
      targetType: 'page',
      targetValue: 'untergrundreich-bad-voslau',
    },
    {
      id: 'crystal-werke',
      title: 'Werke & Projekte',
      subtitle: 'Filme, Bücher & Videospiele',
      badge: 'Medien',
      tone: 'crimson',
      icon: 'film',
      targetType: 'page',
      targetValue: 'der-flexer',
    },
    {
      id: 'crystal-timeline',
      title: 'Timeline & Epochen',
      subtitle: '5. Jh. bis über das 21. Jh. hinaus',
      badge: 'Chronik',
      tone: 'amber',
      icon: 'clock',
      targetType: 'page',
      targetValue: 'two-falling-mystical-worlds',
    },
    {
      id: 'crystal-charaktere',
      title: 'Charaktere',
      subtitle: 'Figuren, Fraktionen & Dossiers',
      badge: 'Figuren',
      tone: 'jade',
      icon: 'users',
      targetType: 'category',
      targetValue: 'Hauptcharaktere',
    },
    {
      id: 'crystal-weltkarte',
      title: 'Weltkarte',
      subtitle: 'Schauplätze & Zonen von Bad Vöslau',
      badge: 'Interaktiv',
      tone: 'crimson',
      icon: 'map',
      targetType: 'view',
      targetValue: 'map',
    },
    {
      id: 'crystal-loregraph',
      title: 'Lore-Graph',
      subtitle: 'Verbindungen & Kräfteverhältnisse',
      badge: 'Netzwerk',
      tone: 'emerald',
      icon: 'network',
      targetType: 'view',
      targetValue: 'graph',
    },
  ],
  headerNav: [
    {
      id: 'nav-erkunden',
      label: 'Erkunden',
      icon: 'compass',
      source: 'custom',
      customItems: [
        { id: 'item-home', label: 'Startseite & Kristalle', targetType: 'view', targetValue: 'home' },
        { id: 'item-articles', label: 'Alle Wiki-Artikel', targetType: 'view', targetValue: 'articles' },
        { id: 'item-categories', label: 'Kategorien-Verzeichnis', targetType: 'view', targetValue: 'categories' },
        { id: 'item-map', label: 'Interaktive Weltkarte', targetType: 'view', targetValue: 'map' },
        { id: 'item-graph', label: 'Lore-Graph', targetType: 'view', targetValue: 'graph' },
      ],
    },
    {
      id: 'nav-charaktere',
      label: 'Charaktere',
      icon: 'users',
      source: 'auto-characters',
    },
    {
      id: 'nav-werke',
      label: 'Filme / Bücher / Games',
      icon: 'film',
      source: 'auto-works',
    },
    {
      id: 'nav-welt',
      label: 'Welt & Systeme',
      icon: 'globe',
      source: 'auto-world',
    },
  ],
};

export function resolveSiteConfig(input?: Partial<SiteConfig>): SiteConfig {
  return {
    ...DEFAULT_SITE_CONFIG,
    ...(input || {}),
    crystals:
      input?.crystals && Array.isArray(input.crystals) && input.crystals.length > 0
        ? input.crystals
        : DEFAULT_SITE_CONFIG.crystals,
    headerNav:
      input?.headerNav && Array.isArray(input.headerNav) && input.headerNav.length > 0
        ? input.headerNav
        : DEFAULT_SITE_CONFIG.headerNav,
  };
}
