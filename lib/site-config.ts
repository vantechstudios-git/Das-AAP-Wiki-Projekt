import { SiteConfig } from '@/types/wiki';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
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
  sagasHeadline: 'Die Sagas',
  sagasSubtitle: 'Vier Kern-Säulen verbinden Geschichte, Schauplätze, Figuren und Medien.',
  sagas: [
    {
      id: 'saga-bad-voslau',
      number: '01',
      title: 'Untergrundreich Bad Vöslau',
      subtitle: 'GP Tower, Ewige Bibliothek & Kavernen',
      summary:
        'Eine gewaltige Zivilisation tief unter der Kurstadt. Hier regiert der mächtige und teeliebende Reichsverwalter Anderson über Fraktionen, Arenen und uralte Archive.',
      tags: ['Anderson', 'GP Tower', 'Kavernen'],
      targetSlug: 'untergrundreich-bad-voslau',
    },
    {
      id: 'saga-flexer',
      number: '02',
      title: 'Der Flexer & Die Kriminellen',
      subtitle: 'Straßenkampf, Chaos & Legenden',
      summary:
        'Von den chaotischen Aktionen rund um Der Flexer bis zu politischen Intrigen und den Schattenoperationen der Horny Heinz Cooperation.',
      tags: ['Der Flexer', 'Film', 'Lu Yeet'],
      targetSlug: 'der-flexer',
    },
    {
      id: 'saga-voidmirror',
      number: '03',
      title: 'Kosmische Beobachter & Magiefarben',
      subtitle: 'Rodriguez Sanchez, URA & Gezeitenzauber',
      summary:
        'Zwischen alltäglichem Wahnsinn und kosmischen Wesen wie dem Voidmirror wirken acht magische Farben mit eigenen Regeln auf Zeit und Materie.',
      tags: ['Rodriguez Sanchez', 'Voidmirror', 'Magiefarben'],
      targetSlug: 'rodriguez-sanchez',
    },
    {
      id: 'saga-dimitri',
      number: '04',
      title: 'Fronten & Konflikte',
      subtitle: 'Dimitri Gorbatschow, Jason Black & Falling Worlds',
      summary:
        'Spionage, verschlossene Koffer voller Relikte und fallende Welten, in denen ganze Dimensionen auf dem Spiel stehen.',
      tags: ['Dimitri Gorbatschow', 'Jason Black', 'Falling Worlds'],
      targetSlug: 'dimitri-gorbatschow',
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
  featuredKicker: 'Einstiegspunkte',
  featuredHeadline: 'Wichtige Artikel',
  featuredIntro:
    'Diese kanonischen Dossiers öffnen sofort zentrale Figuren, Systeme und Schauplätze des AAP-Universums.',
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
      url: 'https://www.youtube.com',
      accent: 'text-red-400 border-red-900/40 bg-red-950/20',
    },
    {
      id: 'ch-instagram',
      platform: 'Instagram',
      handle: '@austrian.anime.productions',
      description: 'Artworks, Charakter-Skizzen, Ankündigungen & Team-Updates',
      url: 'https://www.instagram.com',
      accent: 'text-amber-300 border-amber-900/40 bg-amber-950/20',
    },
    {
      id: 'ch-wattpad',
      platform: 'Wattpad & Romane',
      handle: 'AAP Bibliothek',
      description: 'Offizielle Kurzgeschichten, Kanon-Bücher & Lore-Kapitel',
      url: 'https://www.wattpad.com',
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
    sagas:
      input?.sagas && Array.isArray(input.sagas) && input.sagas.length > 0
        ? input.sagas
        : DEFAULT_SITE_CONFIG.sagas,
    ringWorks:
      input?.ringWorks && Array.isArray(input.ringWorks) && input.ringWorks.length > 0
        ? input.ringWorks
        : DEFAULT_SITE_CONFIG.ringWorks,
    officialChannels:
      input?.officialChannels && Array.isArray(input.officialChannels) && input.officialChannels.length > 0
        ? input.officialChannels
        : DEFAULT_SITE_CONFIG.officialChannels,
  };
}
