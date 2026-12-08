import { PageTypeDefinition, SiteConfig } from '@/types/wiki';

export const DEFAULT_PAGE_TYPES: PageTypeDefinition[] = [
  { id: 'character', label: 'Charakter', pluralLabel: 'Charaktere', color: '#E62310' },
  { id: 'location', label: 'Schauplatz', pluralLabel: 'Orte', color: '#4AB91E' },
  { id: 'work', label: 'Werk (Film/Buch/Spiel)', pluralLabel: 'Werke', color: '#9C5A24' },
  { id: 'system', label: 'System / Magie', pluralLabel: 'Systeme', color: '#C4170A' },
  { id: 'hub', label: 'Portal', pluralLabel: 'Portale', color: '#F2EDE8' },
];

export function resolvePageTypes(siteConfig?: SiteConfig): PageTypeDefinition[] {
  if (siteConfig?.pageTypes && Array.isArray(siteConfig.pageTypes) && siteConfig.pageTypes.length > 0) {
    return siteConfig.pageTypes;
  }
  return DEFAULT_PAGE_TYPES;
}

export function getPageTypeLabel(
  pageType: string,
  pageTypes?: PageTypeDefinition[]
): string {
  const list = pageTypes && pageTypes.length > 0 ? pageTypes : DEFAULT_PAGE_TYPES;
  const found = list.find((t) => t.id === pageType);
  return found?.label || pageType || 'Artikel';
}

export const DEFAULT_APP_VERSION = 'Sigma 1.0.0';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  version: DEFAULT_APP_VERSION,
  heroKicker: 'AAP Universum',
  heroHeadline: 'Eine Welt. Viele Geschichten. Ein Universum.',
  heroSubheadline:
    'Offizielles Wiki und Produktionsarchiv der Austrian Anime Productions: Navigiere über die Kristalle direkt in Handlung, Werke, Timeline und Charakter-Dossiers.',
  searchPlaceholder: 'Wiki durchsuchen (z. B. Rodriguez, Bad Vöslau, Dimitri)...',
  gradientPrimary: '#240908',
  gradientSecondary: '#0B1F11',
  heroBackdropUrl: '/temp/temp-aap-hero.svg',
  introStatement:
    'Die AAP ist ein Kollektiv aus jungen Autoren, Filmemachern, Spieleentwicklern und weiteren Kreativen, vereint durch eine gemeinsame Welt.',
  spotlightSlug: 'rodriguez-sanchez',
  aboutKicker: 'Das Kollektiv',
  aboutHeadline: 'Was ist die AAP?',
  aboutParagraphs: [
    'AAP steht für Austrian Anime Productions: ein österreichisches Medienkollektiv, bestehend aus jungen Kreativen aus den Bereichen Filmproduktion, Schriftstellerei, Spieleentwicklung und Musik.',
    'Seit 2018 entsteht im Austausch von acht zentralen Visionären und zahlreichen Beteiligten ein zusammenhängendes Lore-Universum mit Filmen, Kurzgeschichten, Büchern und interaktiven Spielen.',
  ],
  universeKicker: 'Lore & Struktur',
  universeHeadline: 'Das AAP-Universum',
  universeParagraphs: [
    'Im Zentrum steht eine Welt, in der Realität, schwarzer Humor, kosmische Kräfte und übernatürliche Magie aufeinanderprallen. Vom 5. Jahrhundert über die Gegenwart im Untergrundreich Bad Vöslau bis weit nach dem 21. Jahrhundert verfolgt das Universum Schicksale, die durch Magiefarben und rätselhafte Relikte verbunden sind.',
    'Der Hauptteil der Handlung spielt im österreichischen Bad Vöslau und seinen gewaltigen unterirdischen Kavernen unter der Herrschaft des mächtigen Reichsverwalters Anderson.',
  ],
  universeStats: [
    { id: 'stat-1', value: '5. Jh. - 21. Jh.+', label: 'Umfasste Epochen' },
    { id: 'stat-2', value: '8+', label: 'Aktive Kanon-Werke' },
    { id: 'stat-3', value: '12', label: 'Kollektiv-Mitglieder' },
    { id: 'stat-4', value: '1', label: 'Geteilte Lore-Welt' },
  ],
  sagasKicker: 'Die Welten',
  sagasHeadline: 'Drei Erzählstränge. Eine Welt.',
  sagasSubtitle:
    'Das AAP-Universum besteht aus mehreren großen Sagas, die jeweils ihren eigenen Schwerpunkt, ihre eigenen Hauptfiguren und ihre eigene Handlung besitzen. Obwohl jede Saga ihre eigene Geschichte erzählt, spielen sie alle in derselben Welt und teilen sich dieselbe Lore, Geschichte und Zeitlinie.',
  sagas: [
    {
      id: 'saga-bad-voslau-main',
      number: '01',
      title: 'Bad Vöslau Saga',
      subtitle: 'Untergrundreich · GP Tower · Politik',
      summary:
        'Der zentrale Kern des AAP-Universums. Erzählt die Geschichte des Untergrundreichs Bad Vöslau und dessen Einfluss auf das Weltgeschehen. Mit Roy Eastman Codec, Heinz Rüdiger, Lu Yeet und Anderson.',
      tags: ['Roy Eastman Codec', 'Heinz Rüdiger', 'Lu Yeet', 'Anderson'],
      targetSlug: 'untergrundreich-bad-voslau',
    },
    {
      id: 'saga-falling-worlds',
      number: '02',
      title: 'Falling Worlds Saga',
      subtitle: 'Mythologie · Sieben Räume · Dämonen',
      summary:
        'Die mythologischen, übernatürlichen und philosophischen Aspekte. Im Mittelpunkt: die Sieben Räume, die Seelenverwalter, Dämonen, Cherubim und Figuren wie Darkwin Dust, Damian und Suzune Kalari.',
      tags: ['Sieben Räume', 'Darkwin Dust', 'Damian', 'Suzune Kalari'],
      targetSlug: 'two-falling-mystical-worlds',
    },
    {
      id: 'saga-jason-black',
      number: '03',
      title: 'Jason Black Saga',
      subtitle: 'Perspektive · Grauer Koffer · Neue Fronten',
      summary:
        'Eng mit der Bad Vöslau Saga verbunden, erzählt die Ereignisse jedoch aus der Perspektive von Jason Black. Erweitert die Welt um neue Figuren, Orte und Ereignisse.',
      tags: ['Jason Black', 'Grauer Koffer', 'Bad Vöslau'],
      targetSlug: 'jason-black',
    },
  ],
  ringKicker: '3D Interaktive Galerie',
  ringHeadline: 'Die Werke',
  ringSubtitle:
    'Ziehe den 3D-Ring zur Seite oder wähle ein Projekt direkt aus, um ins zugehörige Wiki-Dossier einzusteigen.',
  ringWorks: [
    {
      id: 'ring-flexer',
      title: 'Der Flexer',
      subtitle: 'Kino-Projekt der Austrian Anime Productions',
      category: 'Film',
      image: '/temp/temp-der-flexer.svg',
      badge: 'FILM',
      slug: 'der-flexer',
    },
    {
      id: 'ring-jason-black',
      title: 'Jason Black',
      subtitle: 'Relikt-Mysterium rund um den grauen Koffer',
      category: 'Buch / Lore',
      image: '/temp/temp-jason-black.svg',
      badge: 'BUCH',
      slug: 'jason-black',
    },
    {
      id: 'ring-falling-worlds',
      title: 'Two Falling Mystical Worlds',
      subtitle: 'Epische Welten-Kollision und Dimensionslore',
      category: 'Buch / Weltbau',
      image: '/temp/temp-falling-worlds.svg',
      badge: 'SAGA',
      slug: 'two-falling-mystical-worlds',
    },
    {
      id: 'ring-overload',
      title: 'Overload',
      subtitle: 'Eskalation der acht Magiefarben',
      category: 'Projekt',
      image: '/temp/temp-overload.svg',
      badge: 'SYSTEM',
      slug: 'magiefarben',
    },
    {
      id: 'ring-raceways',
      title: 'Raceways',
      subtitle: 'Hochgeschwindigkeits-Duell in den Kavernen',
      category: 'Videospiel',
      image: '/temp/temp-raceways.svg',
      badge: 'GAME',
      slug: 'untergrundreich-bad-voslau',
    },
    {
      id: 'ring-schwitzerreich',
      title: 'Schwitzerreich',
      subtitle: 'Satirischer Seitenarm des AAP-Kosmos',
      category: 'Film / Projekt',
      image: '/temp/temp-schwitzerreich.svg',
      badge: 'PROJEKT',
      slug: 'schwitzerreich',
    },
  ],
  featuredKicker: 'Aktuell im Wiki',
  featuredHeadline: 'Neuste Artikel',
  featuredIntro:
    'Die zuletzt erstellten und aktualisierten Dossiers im AAP-Universum.',
  recommendedMode: 'interest_random',
  recommendedSlugs: [],
  quoteText:
    'Jede Geschichte ist eine Tür. Jeder Schauplatz ein Gedanke. Zusammen ergeben sie unsere Welt.',
  channelsKicker: 'Offizielle Links',
  channelsHeadline: 'Offizielle Profile & Plattformen',
  channelsSubtitle: 'Folge den Projekten und der Community von Austrian Anime Productions.',
  officialChannels: [
    {
      id: 'ch-youtube',
      platform: 'YouTube',
      handle: '@austriananimeproductions',
      description: 'Filme, Trailer, Behind-the-Scenes & Animationsprojekte',
      url: 'https://www.youtube.com/@austriananimeproductions',
      accent: 'text-red-400 border-red-900/40 bg-red-950/20',
    },
    {
      id: 'ch-instagram',
      platform: 'Instagram',
      handle: '@austrian.anime.productions',
      description: 'Artworks, Charakter-Skizzen, Ankündigungen & Team-Updates',
      url: 'https://www.instagram.com/austrian.anime.productions/',
      accent: 'text-amber-300 border-amber-900/40 bg-amber-950/20',
    },
    {
      id: 'ch-fandom',
      platform: 'Fandom Ursprungswiki',
      handle: 'Das AAP Wiki',
      description: 'Historisches Fandom-Archiv und ursprüngliche Lore-Sammlung der AAP',
      url: 'https://aap.fandom.com/de/wiki/Das_AAP_Wiki',
      accent: 'text-emerald-400 border-emerald-900/40 bg-emerald-950/20',
    },
    {
      id: 'ch-github',
      platform: 'GitHub',
      handle: 'Das-AAP-Wiki-Projekt',
      description: 'Quellcode, Assets, Updates & Dokumentation auf GitHub',
      url: 'https://github.com/vantechstudios-git/Das-AAP-Wiki-Projekt',
      accent: 'text-zinc-200 border-zinc-700/60 bg-zinc-900/60',
    },
    {
      id: 'ch-mail',
      platform: 'E-Mail / Kontakt',
      handle: 'vantechstudios@protonmail.com',
      description: 'Direkter Kontakt zu Vantech Studios & Redaktion',
      url: 'mailto:vantechstudios@protonmail.com',
      accent: 'text-sky-300 border-sky-900/40 bg-sky-950/20',
    },
  ],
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
      targetType: 'view',
      targetValue: 'timeline',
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
      subtitle: 'Oberwelt & Unterwelt erkunden',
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
        { id: 'item-timeline', label: 'Timeline & Zeitstrahl', targetType: 'view', targetValue: 'timeline' },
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

const LEGACY_GENERIC_SAGA_IDS = new Set([
  'saga-bad-voslau',
  'saga-flexer',
  'saga-voidmirror',
  'saga-dimitri',
]);

const LEGACY_GENERIC_CHANNEL_URLS = new Set([
  'https://www.youtube.com',
  'https://www.youtube.com/',
  'https://www.instagram.com',
  'https://www.instagram.com/',
  'https://www.wattpad.com',
  'https://www.wattpad.com/',
]);

export function resolveSiteConfig(input?: Partial<SiteConfig>): SiteConfig {
  const hasCustomSagas = Boolean(
    input?.sagas &&
      Array.isArray(input.sagas) &&
      input.sagas.length > 0 &&
      !(
        input.sagas.length === 4 &&
        input.sagas.every((s) => LEGACY_GENERIC_SAGA_IDS.has(s.id))
      )
  );

  const shouldUpgradeSagasHeading =
    !hasCustomSagas &&
    (!input?.sagasHeadline || input.sagasHeadline.trim() === 'Die Sagas');

  const resolvedSagasHeadline = shouldUpgradeSagasHeading
    ? DEFAULT_SITE_CONFIG.sagasHeadline
    : input?.sagasHeadline || DEFAULT_SITE_CONFIG.sagasHeadline;

  const resolvedSagasSubtitle = shouldUpgradeSagasHeading
    ? DEFAULT_SITE_CONFIG.sagasSubtitle
    : input?.sagasSubtitle || DEFAULT_SITE_CONFIG.sagasSubtitle;

  let resolvedChannels = DEFAULT_SITE_CONFIG.officialChannels;
  if (input?.officialChannels && Array.isArray(input.officialChannels) && input.officialChannels.length > 0) {
    const allGenericDefaults = input.officialChannels.every(
      (ch) =>
        ch.id === 'ch-github' ||
        ch.id === 'ch-wattpad' ||
        LEGACY_GENERIC_CHANNEL_URLS.has(ch.url.trim())
    );
    if (!allGenericDefaults) {
      resolvedChannels = input.officialChannels.map((ch) => {
        if (ch.id === 'ch-youtube' && (ch.url === 'https://www.youtube.com' || ch.url === 'https://www.youtube.com/')) {
          return { ...ch, url: 'https://www.youtube.com/@austriananimeproductions' };
        }
        if (ch.id === 'ch-instagram' && (ch.url === 'https://www.instagram.com' || ch.url === 'https://www.instagram.com/')) {
          return { ...ch, url: 'https://www.instagram.com/austrian.anime.productions/' };
        }
        return ch;
      });
    }
  }

  const resolvedFeaturedHeadline =
    !input?.featuredHeadline ||
    input.featuredHeadline.trim() === 'Wichtige Artikel' ||
    input.featuredHeadline.trim() === 'Wichtige Artikel im Wiki'
      ? DEFAULT_SITE_CONFIG.featuredHeadline
      : input.featuredHeadline;

  return {
    ...DEFAULT_SITE_CONFIG,
    ...(input || {}),
    featuredHeadline: resolvedFeaturedHeadline,
    sagasHeadline: resolvedSagasHeadline,
    sagasSubtitle: resolvedSagasSubtitle,
    crystals:
      input?.crystals && Array.isArray(input.crystals) && input.crystals.length > 0
        ? input.crystals
        : DEFAULT_SITE_CONFIG.crystals,
    headerNav:
      input?.headerNav && Array.isArray(input.headerNav) && input.headerNav.length > 0
        ? input.headerNav
        : DEFAULT_SITE_CONFIG.headerNav,
    aboutParagraphs:
      input?.aboutParagraphs && Array.isArray(input.aboutParagraphs) && input.aboutParagraphs.length > 0
        ? input.aboutParagraphs
        : DEFAULT_SITE_CONFIG.aboutParagraphs,
    universeParagraphs:
      input?.universeParagraphs && Array.isArray(input.universeParagraphs) && input.universeParagraphs.length > 0
        ? input.universeParagraphs
        : DEFAULT_SITE_CONFIG.universeParagraphs,
    universeStats:
      input?.universeStats && Array.isArray(input.universeStats) && input.universeStats.length > 0
        ? input.universeStats
        : DEFAULT_SITE_CONFIG.universeStats,
    sagas: hasCustomSagas ? input!.sagas : DEFAULT_SITE_CONFIG.sagas,
    ringWorks:
      input?.ringWorks && Array.isArray(input.ringWorks) && input.ringWorks.length > 0
        ? input.ringWorks
        : DEFAULT_SITE_CONFIG.ringWorks,
    recommendedMode: input?.recommendedMode || DEFAULT_SITE_CONFIG.recommendedMode,
    recommendedSlugs:
      input?.recommendedSlugs && Array.isArray(input.recommendedSlugs)
        ? input.recommendedSlugs
        : DEFAULT_SITE_CONFIG.recommendedSlugs,
    officialChannels: resolvedChannels,
    pageTypes:
      input?.pageTypes && Array.isArray(input.pageTypes) && input.pageTypes.length > 0
        ? input.pageTypes
        : DEFAULT_PAGE_TYPES,
    version: input?.version?.trim() || DEFAULT_APP_VERSION,
  };
}
