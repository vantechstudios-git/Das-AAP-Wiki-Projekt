import { WikiDatabase } from '@/types/wiki';

const NOW = '2026-12-05T16:00:00.000Z';

export const SEED_WIKI_DATA: WikiDatabase = {
  templates: [
    {
      id: 'tpl-char',
      name: 'Infobox Charakter',
      pageType: 'character',
      defaultFields: [
        'Alias',
        'Verwandte',
        'Zugehörigkeit',
        'Beruf',
        'Geburtstag',
        'Geburtsort',
        'Spezies',
        'Geschlecht',
        'Augenfarbe',
        'Körpergröße',
        'Körpergewicht',
      ],
    },
    {
      id: 'tpl-work',
      name: 'Infobox Werk',
      pageType: 'work',
      defaultFields: ['Medium', 'Erscheinungsjahr', 'Schöpfer', 'Universum', 'Status'],
    },
    {
      id: 'tpl-loc',
      name: 'Infobox Ort',
      pageType: 'location',
      defaultFields: ['Region', 'Zugehörigkeit', 'Bedeutende Stätten', 'Erstauftritt'],
    },
    {
      id: 'tpl-sys',
      name: 'Infobox System',
      pageType: 'system',
      defaultFields: ['Kategorie', 'Ursprung', 'Bekannte Nutzer', 'Klassifikation'],
    },
  ],
  categories: [
    {
      slug: 'hauptcharaktere',
      name: 'Hauptcharaktere',
      description:
        'Zentrale Figuren des AAP-Universums, die maßgeblich die Zeitlinien und Haupthandlungen zwischen Bad Vöslau, dem GP Tower und kosmischen Ebenen prägen.',
      updatedAt: NOW,
    },
    {
      slug: 'eigen',
      name: 'Eigen',
      description:
        'Eigenständige Originalcharaktere und Entitäten aus den Kanon-Werken der Austrian Anime Productions.',
      updatedAt: NOW,
    },
    {
      slug: 'orte',
      name: 'Orte',
      description:
        'Schauplätze, unterirdische Metropolen, Dimensionen und Bauwerke innerhalb des AAP-Universums.',
      updatedAt: NOW,
    },
    {
      slug: 'filme',
      name: 'Filme',
      description:
        'Offizielle Filmproduktionen und kanonische Bewegtbild-Klassiker der AAP.',
      updatedAt: NOW,
    },
    {
      slug: 'spiele',
      name: 'Spiele',
      description:
        'Interaktive Videospiel-Veröffentlichungen aus dem Weltreich- und Raceway-Kosmos.',
      updatedAt: NOW,
    },
    {
      slug: 'buecher',
      name: 'Bücher',
      description:
        'Offizielle Romane, Webnovels und kanonische Sidestories des AAP-Universums.',
      updatedAt: NOW,
    },
    {
      slug: 'magiesysteme',
      name: 'Magiesysteme',
      description:
        'Regelwerke übernatürlicher Kräfte, Magiefarben, Grimoire-Klassen und kosmische Anomalien.',
      updatedAt: NOW,
    },
  ],
  hotspotMaps: [
    {
      id: 'bad-voslau-map',
      title: 'Übersichtskarte: Untergrundreich Bad Vöslau',
      description:
        'Klicke auf die markierten Bauwerke und Zonen, um Kurzinfos zu sehen oder direkt in den zugehörigen Wiki-Artikel zu springen.',
      imageUrl: '/temp/temp-bad-voslau-map.svg',
      updatedAt: NOW,
      spots: [
        {
          id: 'spot-bib',
          x: 27,
          y: 38,
          label: 'Ewige Bibliothek',
          summary:
            'Uraltes Kuppelarchiv mit verborgenem Zugang in Bad Vöslau. Verwaltet Wissen über unzählige Zeitlinien und Dimensionen.',
          targetSlug: 'ewige-bibliothek',
          kind: 'Dimension & Archiv',
        },
        {
          id: 'spot-tower',
          x: 50,
          y: 42,
          label: 'GP Tower',
          summary:
            'Zentraler Verwaltungsturm des Untergrundreichs und Hauptarbeitsplatz von Rodriguez Sanchez als linke Hand Andersons.',
          targetSlug: 'anderson',
          kind: 'Regierungssitz',
        },
        {
          id: 'spot-arena',
          x: 27,
          y: 74,
          label: 'Untergrund Raceways Arena',
          summary:
            'Schauplatz der Hochgeschwindigkeits-Wettkämpfe tief unter den Hauptkavernen.',
          targetSlug: 'untergrundreich-bad-voslau',
          kind: 'Arena',
        },
        {
          id: 'spot-crystal',
          x: 68,
          y: 52,
          label: 'Mana- & Kristallkavernen',
          summary:
            'Rohstoffadern für elementare und rekonstruierte Magiefarben tief im Gestein.',
          targetSlug: 'magiefarben',
          kind: 'Magiequelle',
        },
        {
          id: 'spot-citadel',
          x: 82,
          y: 23,
          label: 'Obere Bastion',
          summary:
            'Verteidigungsanlage der Elite-Einheiten zum Schutz des Untergrundreichs.',
          targetSlug: 'untergrundreich-bad-voslau',
          kind: 'Festung',
        },
      ],
    },
  ],
  relations: [
    {
      id: 'rel-1',
      sourceSlug: 'rodriguez-sanchez',
      targetSlug: 'anderson',
      label: 'Linke Hand & Verwalter',
    },
    {
      id: 'rel-2',
      sourceSlug: 'rodriguez-sanchez',
      targetSlug: 'ewige-bibliothek',
      label: 'Dimensions-Schöpfer',
    },
    {
      id: 'rel-3',
      sourceSlug: 'rodriguez-sanchez',
      targetSlug: 'untergrundreich-bad-voslau',
      label: 'wirkt im Verborgenen in',
    },
    {
      id: 'rel-4',
      sourceSlug: 'rodriguez-sanchez',
      targetSlug: 'gschichten-aus-dem-weltreich',
      label: 'Erstauftritt in',
    },
    {
      id: 'rel-5',
      sourceSlug: 'rodriguez-sanchez',
      targetSlug: 'magiefarben',
      label: 'beherrscht alle',
    },
    {
      id: 'rel-6',
      sourceSlug: 'rodriguez-sanchez',
      targetSlug: 'jason-black',
      label: 'untersucht göttliches Relikt (Koffer)',
    },
  ],
  pages: [
    {
      id: 'page-rodriguez',
      slug: 'rodriguez-sanchez',
      title: 'Rodriguez Sanchez',
      subtitle: 'Linke Hand Andersons · Der Beobachter des AAP-Universums',
      summary:
        'Auf den ersten Blick ein unscheinbarer, allgegenwärtiger Verwalter im GP Tower – unter der Oberfläche jedoch eine urzeitliche Entität jenseits klassischer Kategorien.',
      pageType: 'character',
      categories: ['Hauptcharaktere', 'Eigen'],
      featuredImage: '/temp/temp-rodriguez-haupt.svg',
      background: {
        mode: 'gradient',
        color: '#250D0B',
        secondaryColor: '#0E1A0D',
      },
      status: 'published',
      updatedAt: NOW,
      revisions: [
        {
          id: 'rev-rod-1',
          createdAt: NOW,
          note: 'Erstübernahme aus dem AAP-Kanon inkl. Spoiler-Gate und Tabber-Infobox',
          title: 'Rodriguez Sanchez',
          subtitle: 'Linke Hand Andersons · Der Beobachter des AAP-Universums',
          summary:
            'Auf den ersten Blick ein unscheinbarer, allgegenwärtiger Verwalter im GP Tower – unter der Oberfläche jedoch eine urzeitliche Entität jenseits klassischer Kategorien.',
          categories: ['Hauptcharaktere', 'Eigen'],
          blocks: [],
        },
      ],
      blocks: [
        {
          id: 'rod-h2-sf',
          type: 'heading',
          level: 2,
          text: 'Spoilerfrei',
        },
        {
          id: 'rod-box-sf',
          type: 'infobox',
          templateName: 'Infobox Charakter',
          title: 'Rodriguez Sanchez',
          tabs: [
            {
              id: 'tab-gadw',
              label: 'GadW (Ingame)',
              imageUrl: '/temp/temp-rodriguez-haupt.svg',
              caption: 'Rodriguez im GP Tower (GadW)',
            },
          ],
          fields: [
            {
              id: 'f-alias',
              key: 'Alias',
              value: 'Rodriquez Westman Cadoc / Die linke Hand Andersons',
            },
            { id: 'f-rel', key: 'Verwandte', value: 'Niemand' },
            {
              id: 'f-org',
              key: 'Zugehörigkeit',
              value: '[[Untergrundreich Bad Vöslau]]',
            },
            {
              id: 'f-job',
              key: 'Beruf',
              value:
                'Verwalter, Zoowärter, Bibliothekar, Sekretär, Bauarbeiter, Bediensteter, Barmann, Architekt, Entwickler, Dokumentär, viele weitere ...',
            },
            { id: 'f-bday', key: 'Geburtstag', value: 'Im Archiv GP Cities: 1950' },
            { id: 'f-bplace', key: 'Geburtsort', value: 'GP City' },
            { id: 'f-spec', key: 'Spezies', value: 'Mensch' },
            { id: 'f-gen', key: 'Geschlecht', value: 'Männlich' },
            { id: 'f-eye', key: 'Augenfarbe', value: 'Braun' },
            { id: 'f-height', key: 'Körpergröße', value: '185cm' },
            { id: 'f-weight', key: 'Körpergewicht', value: '85kg' },
          ],
        },
        {
          id: 'rod-p1',
          type: 'paragraph',
          text: "Rodriguez Sanchez tritt als linke Hand [[Anderson|Andersons]] das erste Mal in [[G'schichten aus dem Weltreich|GadW]] ans Tageslicht, wobei er bis auf einige Secrets sehr durchschnittlich erscheint.",
        },
        {
          id: 'rod-h3-allg1',
          type: 'heading',
          level: 3,
          text: 'Allgemein',
        },
        {
          id: 'rod-p2',
          type: 'paragraph',
          text: 'Allumfassend tritt Rodriguez immer dann in Erscheinung, wenn Anderson nach Tee verlangt. Und zwar überall. Sonst beschäftigt sich die linke Hand Andersons mit Reichsverwaltung im Stile Andersons und anderen organisatorischen Tätigkeiten.',
        },
        {
          id: 'rod-h3-aus1',
          type: 'heading',
          level: 3,
          text: 'Aussehen',
        },
        {
          id: 'rod-p3',
          type: 'paragraph',
          text: 'Dunkelblonde Haare, braune Augen, ein gezierter Schnauzer sowie ein brauner Büroanzug – all diese Dinge machen einen Rodriguez im GP Tower aus, sodass ihn noch nie jemand in anderer Kleidung oder mit anderer Frisur gesehen hat.',
        },
        {
          id: 'rod-h3-pers1',
          type: 'heading',
          level: 3,
          text: 'Persönlichkeit',
        },
        {
          id: 'rod-p4',
          type: 'paragraph',
          text: 'Gäste sowie Angestellte des [[Untergrundreich Bad Vöslau|GP Towers]] beschreiben Rodriguez als überaus gelassen und besonnen, wobei er auf praktisch jede Situation angemessen reagiert und sogar [[Elite-Soldaten|ES]] [[Kommandant Nix]] in Rage beruhigen kann. Unter anderem genau diese Beobachtung gilt in den Reihen, die es öfter mit Nix zu tun haben, als äußerst beeindruckend.',
        },
        {
          id: 'rod-spoiler-gate',
          type: 'spoiler',
          title: 'Spoilerwarnung: Wahre Natur & Kosmische Historie',
          warningText:
            'Ab hier folgen tiefgehende Enthüllungen über Rodriguez Sanchez im Detail, seine Geburtsfähigkeiten und Gezeitenmagie.',
        },
        {
          id: 'rod-h2-detail',
          type: 'heading',
          level: 2,
          text: 'Rodriguez Sanchez im Detail',
        },
        {
          id: 'rod-box-detail',
          type: 'infobox',
          templateName: 'Infobox Charakter (Detail)',
          title: 'Rodriguez Sanchez',
          tabs: [
            {
              id: 'tab-haupt',
              label: 'Haupt',
              imageUrl: '/temp/temp-rodriguez-haupt.svg',
              caption: 'Manifestation als Verwalter im GP Tower',
            },
            {
              id: 'tab-ura',
              label: 'URA',
              imageUrl: '/temp/temp-rodriguez-ura.svg',
              caption: 'Wahre Erscheinungsform (Ägyptische Gestalt)',
            },
          ],
          fields: [
            {
              id: 'd-alias',
              key: 'Alias',
              value: 'Der Beobachter / Das Schicksal / Die Gezeiten',
            },
            {
              id: 'd-rel',
              key: 'Verwandte',
              value: 'Niemand oder alles, je nach Definition',
            },
            {
              id: 'd-org',
              key: 'Zugehörigkeit',
              value: 'Niemandem und jedem, je nach Definition',
            },
            { id: 'd-job', key: 'Beruf', value: 'Rodriguez' },
            { id: 'd-bday', key: 'Geburtstag', value: 'Vor ca. 14 Milliarden Jahren' },
            { id: 'd-bplace', key: 'Geburtsort', value: 'Urknall' },
            {
              id: 'd-spec',
              key: 'Spezies',
              value: 'Nicht kategorisierbar (Formwandel)',
            },
            {
              id: 'd-gen',
              key: 'Geschlecht',
              value: 'Nicht kategorisierbar (Formwandel)',
            },
            {
              id: 'd-eye',
              key: 'Augenfarbe',
              value: 'Nicht kategorisierbar (Formwandel)',
            },
            {
              id: 'd-height',
              key: 'Körpergröße',
              value: 'Nicht kategorisierbar (Formwandel)',
            },
            {
              id: 'd-weight',
              key: 'Körpergewicht',
              value: 'Nicht kategorisierbar (Formwandel)',
            },
            {
              id: 'd-app',
              key: 'Erscheinung',
              value: 'Überall im AAP Universe',
            },
            {
              id: 'd-death',
              key: 'Sterbedatum',
              value: 'Jederzeit und nie',
            },
            {
              id: 'd-dplace',
              key: 'Sterbeort',
              value: 'Überall und nirgendwo',
            },
          ],
        },
        {
          id: 'rod-p5',
          type: 'paragraph',
          text: 'Um das Wesen, welches sich selbst Rodriguez getauft hat, vollständig begreifen zu können, fehlt es jedem Lebewesen an Resistenz und Verstand. Er selbst beschreibt es wie folgt:',
        },
        {
          id: 'rod-q1',
          type: 'quote',
          text: 'Stelle es dir so vor, ich existiere ewige Male in ewig vielen Galaxien, Universen und Multiversen. Jeder dieser Rodriguez denkt für sich selbst, doch denkt er gleichzeitig auch geeint. Ich bin sie alle gleichzeitig, doch bin ich auch nur ich. Ich sehe durch alle ihre Augen, spüre alle ihre Sinne und erlebe alle ihre Erfahrungen. Jedes lebendige Wesen würde unter dieser Masse an Informationen korrumpieren, doch mein Verstand scheint keine Grenzen zu kennen.',
          attribution: 'Rodriguez Sanchez',
        },
        {
          id: 'rod-h3-allg2',
          type: 'heading',
          level: 3,
          text: 'Allgemein (Detail)',
        },
        {
          id: 'rod-p6',
          type: 'paragraph',
          text: 'Rodriguez selbst rät allen Wesen, die er trifft oder beobachtet, klar davon ab, ihn als eine Gottheit anzusehen oder zu benennen, denn er selbst hält nur einige wenige Dinge für wahrhaft göttlich. Der Urknall ist für Rodriguez der Ursprung von allem und vom Urknall selbst. An der Menschheit schien er in seinen Beobachtungen seit ihrer Entstehung wohl besonders interessiert zu sein. Das Einzige, was ihn tatsächlich beeindruckt, ist zu sehen, welche Zeitlinie im Endeffekt eintritt.',
        },
        {
          id: 'rod-q2',
          type: 'quote',
          text: 'Nur einige wenige Dinge sind wahrhaftig als göttlich zu bezeichnen. Objekte sowie Ereignisse ohne Erklärung oder Reproduktion. Der Urknall, welcher sowohl mich als dieses Universum erschuf, ist göttlichen Ursprungs, da es zwar ewig viele Theorien, doch keine Wahrheit über ihn gibt. Die Objekte wiederum bezeichne ich als göttliche Relikte, denn nur physische Kreationen, die ich nicht reproduzieren kann, erhalten diese Bezeichnung. Darunter auch [[JASON BLACK - A Untergrundreich Sidestory|Jason Blacks]] Koffer.',
          attribution: 'Rodriguez über das Göttliche',
        },
        {
          id: 'rod-h3-aus2',
          type: 'heading',
          level: 3,
          text: 'Aussehen (Wahre Form)',
        },
        {
          id: 'rod-p7',
          type: 'paragraph',
          text: 'Egal ob Materie, Lebensform, Rasse, Geschlecht, Größe oder Gewicht: Rodriguez’ einzigartige übernatürliche Fähigkeit Voidmirror gestattet es ihm, alles, was er gesehen hat, zu analysieren und genauestens zu reproduzieren. Mittlerweile hat er allem voran jedoch die Gestalt eines ägyptischen Mannes mit schwarzen Haaren, dunklerer Haut und variierenden Augenfarben angenommen. Seine Form als linke Hand Andersons ist dabei genauso unbedeutend wie jede andere auch, obwohl ein Zugang zur [[Ewige Bibliothek|ewigen Bibliothek]] in Bad Vöslau liegt.',
        },
        {
          id: 'rod-h3-pers2',
          type: 'heading',
          level: 3,
          text: 'Persönlichkeit & Motiv',
        },
        {
          id: 'rod-p8',
          type: 'paragraph',
          text: "Rodriguez' Wesen entzieht sich jeder klassischen Kategorisierung. Er ist weder gut noch böse, weder Richter noch Henker, er ist **Sammler**. Sein einziges wahrhaftiges Motiv ist **Interesse**, und dieses Interesse ist zugleich sein gnädigstes wie sein grausamstes Werkzeug. Doch was sich als **langweilig** erweist, was monoton und vorhersehbar ohne jede Entwicklung verharrt, das entfernt er – nicht aus Zorn, sondern aus **Geschmack**.",
        },
        {
          id: 'rod-p9',
          type: 'paragraph',
          text: 'In seinen Geschmack fällt dabei auch die Menschheit des [[AAP-Universe]], da diese bereits mehrfach eine Zeitlinie oder Ereignisse vorweisen konnte, die Rodriguez nicht vorhergesehen hatte. Um dieses Phänomen weiterzustudieren, bewahrte Rodriguez die Erde bereits vor tausenden kosmischen Schäden und ließ etwa einen Neutronenstern verschwinden.',
        },
        {
          id: 'rod-h3-skills',
          type: 'heading',
          level: 3,
          text: 'Geburtsfähigkeiten',
        },
        {
          id: 'rod-p10',
          type: 'paragraph',
          text: '**Voidmirror** gestattet es ihm, alles Gesehene zu analysieren, Erinnerungen exakt zu replizieren und alle Fähigkeiten des Wesens in sein ewiges Arsenal aufzunehmen.\n\n**Rodrification** gestattet es ihm, sich mit einer Ausdehnungsrate von **1 Rodriguez per Rodriguez jede 100 Mikrosekunden** aufzuspalten, bis physikalische Gesetze aushebeln.\n\n**Voidmind** bildet sein grenzenloses Bewusstseinsnetzwerk, in dem jeder einzelne Rodriguez autonom und gleichzeitig geeint denkt.',
        },
        {
          id: 'rod-img-inline',
          type: 'image',
          url: '/temp/temp-rodriguez-ura.svg',
          alt: 'Rodriguez Sanchez in seiner kosmischen Erscheinung',
          caption: 'Manifestation der Voidmind- und Gezeiten-Ebene',
          align: 'center',
        },
        {
          id: 'rod-h3-voidmirror-list',
          type: 'heading',
          level: 3,
          text: 'Erwähnenswerte durch Voidmirror erhaltene Fähigkeiten',
        },
        {
          id: 'rod-list-1',
          type: 'list',
          ordered: false,
          items: [
            '**Überintelligenz** - Selbst Zauberbücher der Universen kann Rodriguez schreiben, ohne diese jemals gesehen zu haben.',
            '**Physical Shift** - Rodriguez ist dazu imstande, durch alle Objekte beliebig einfach hindurchzugleiten.',
            '**Alle Magiefarben** - Rodriguez beherrscht alle erdenklich möglichen [[Magiefarben|Magiesysteme und Farben]] vollständig.',
            '**Manablast** - Rodriguez hat das Mana in seine Bestandteile zerlegt und rekonstruiert, sodass er es in physischer Form auf Magier abfeuern kann.',
            '**Absolute Teleportation** - Rodriguez kann sich an jede bereits gesichtete Location teleportieren oder sich nicht gesehene ausdenken.',
            '**Absolute Resistance** - Macht seine Bestandteile durch eine übernatürliche Fähigkeit vollkommen unzerstörbar.',
            '**Absolute Power** - Physische Stärke kann durch Voidmirror und Rodrification beliebig gesteigert werden.',
            '**Spellmirror** - Kopiert einen aktivierenden Zauber jeder Klasse und greift den Originalzauber eine Millisekunde vor Zündung im instabilen Kern an.',
          ],
        },
        {
          id: 'rod-h3-tides',
          type: 'heading',
          level: 3,
          text: 'Wahre Macht: Gezeitenzauber',
        },
        {
          id: 'rod-p11',
          type: 'paragraph',
          text: "Neben Rodrification liegt Rodriguez' wahre Kampfkraft in seinen wenig eingesetzten Gezeitenzaubern – einer eigenen Spitzenklasse der Magie, die weder auf anderen Zaubern noch auf regulärem Mana basiert:",
        },
        {
          id: 'rod-list-2',
          type: 'list',
          ordered: false,
          items: [
            '**End of Existance** - Pechschwarzer oder unsichtbarer Strahl aus zwei Fingern, der die Existenz eines Wesens jenseits seiner Seele augenblicklich beendet.',
            '**Desintegration** - Löscht durch ein einziges Fingerschnippen beliebig viele Objekte spurlos aus.',
            '**Control of Time and Matter** - Arealzauber, der auf beliebigem Radius die Zeit zum Stillstand bringt.',
            '**Control of Law** - Universalzauber, der mit genügend präsenten Rodriguez die Gesetze eines Universums umschreibt.',
            '**Dimensional Creation** - Verstärkung von Voidmirror zur Erschaffung neuer Dimensionen wie der [[Ewige Bibliothek]].',
          ],
        },
      ],
    },
    {
      id: 'page-bad-voslau',
      slug: 'untergrundreich-bad-voslau',
      title: 'Untergrundreich Bad Vöslau',
      subtitle: 'Kaverne, Metropole und Zentrum der Weltreich-Verwaltung',
      summary:
        'Tief unter Niederösterreich verborgenes Reich rund um den GP Tower, die Ewige Bibliothek und die Untergrund Raceways Arena.',
      pageType: 'location',
      categories: ['Orte'],
      featuredImage: '/temp/temp-aap-hero.svg',
      background: {
        mode: 'gradient',
        color: '#1F0C0A',
        secondaryColor: '#0C1A10',
      },
      status: 'published',
      updatedAt: NOW,
      revisions: [],
      blocks: [
        {
          id: 'bv-box',
          type: 'infobox',
          templateName: 'Infobox Ort',
          title: 'Untergrundreich Bad Vöslau',
          tabs: [
            {
              id: 'bv-tab1',
              label: 'Panorama',
              imageUrl: '/temp/temp-aap-hero.svg',
              caption: 'Blick auf die Hauptkaverne und Brücken',
            },
          ],
          fields: [
            { id: 'bv-f1', key: 'Region', value: 'Niederösterreich (Subterran)' },
            { id: 'bv-f2', key: 'Zugehörigkeit', value: 'Weltreich unter [[Anderson]]' },
            {
              id: 'bv-f3',
              key: 'Bedeutende Stätten',
              value: 'GP Tower, [[Ewige Bibliothek]], Raceways Arena',
            },
            {
              id: 'bv-f4',
              key: 'Erstauftritt',
              value: "[[G'schichten aus dem Weltreich]]",
            },
          ],
        },
        {
          id: 'bv-h2-1',
          type: 'heading',
          level: 2,
          text: 'Struktur & Aufbau',
        },
        {
          id: 'bv-p1',
          type: 'paragraph',
          text: 'Das Untergrundreich Bad Vöslau bildet das politische, arkane und kulturelle Herz des Weltreichs. Vom zentralen GP Tower aus lenkt [[Anderson]] gemeinsam mit seiner linken Hand [[Rodriguez Sanchez]] die Verwaltung sämtlicher Sektoren.',
        },
        {
          id: 'bv-map-block',
          type: 'hotspot_map',
          mapId: 'bad-voslau-map',
          title: 'Interaktive Querschnittskarte',
        },
        {
          id: 'bv-h2-2',
          type: 'heading',
          level: 2,
          text: 'Schlüsselbereiche',
        },
        {
          id: 'bv-list',
          type: 'list',
          ordered: false,
          items: [
            '**GP Tower** - Verwaltungssitz und Treffpunkt hochrangiger Gäste sowie der Elite-Soldaten.',
            '**Zugang zur [[Ewige Bibliothek|Ewigen Bibliothek]]** - Verborgen in den ältesten Gewölben unterhalb der Stadt.',
            '**Kristall- & Manakavernen** - Liefern Rohstoffe zur Forschung an [[Magiefarben]].',
          ],
        },
      ],
    },
    {
      id: 'page-anderson',
      slug: 'anderson',
      title: 'Anderson',
      subtitle: 'Herrscher des Untergrundreichs & Dienstherr von Rodriguez',
      summary:
        'Souverän über das Untergrundreich Bad Vöslau und eine der wenigen Persönlichkeiten, deren Tee-Bestellungen Rodriguez Sanchez unmittelbar erscheinen lassen.',
      pageType: 'character',
      categories: ['Hauptcharaktere'],
      featuredImage: '/temp/temp-anderson.svg',
      status: 'published',
      updatedAt: NOW,
      revisions: [],
      blocks: [
        {
          id: 'and-box',
          type: 'infobox',
          templateName: 'Infobox Charakter',
          title: 'Anderson',
          tabs: [
            {
              id: 'and-tab1',
              label: 'Standard',
              imageUrl: '/temp/temp-anderson.svg',
              caption: 'Temp-Platzhalter für Anderson',
            },
          ],
          fields: [
            {
              id: 'and-1',
              key: 'Zugehörigkeit',
              value: '[[Untergrundreich Bad Vöslau]]',
            },
            { id: 'and-2', key: 'Sitz', value: 'GP Tower' },
            {
              id: 'and-3',
              key: 'Linke Hand',
              value: '[[Rodriguez Sanchez]]',
            },
          ],
        },
        {
          id: 'and-h2',
          type: 'heading',
          level: 2,
          text: 'Rolle im Weltreich',
        },
        {
          id: 'and-p1',
          type: 'paragraph',
          text: 'Anderson lenkt die Geschicke des [[Untergrundreich Bad Vöslau|Untergrundreichs]] vom GP Tower aus. In [[G\'schichten aus dem Weltreich|GadW]] steht ihm [[Rodriguez Sanchez]] als unermüdlicher Verwalter und Teemeister zur Seite.',
        },
      ],
    },
    {
      id: 'page-bib',
      slug: 'ewige-bibliothek',
      title: 'Ewige Bibliothek',
      subtitle: 'Durch Dimensional Creation erschaffenes Archiv der Universen',
      summary:
        'Eine von Rodriguez Sanchez erschaffene Zwischendimension, deren versteckter Zugang direkt in Bad Vöslau liegt.',
      pageType: 'location',
      categories: ['Orte'],
      featuredImage: '/temp/temp-aap-hero.svg',
      status: 'published',
      updatedAt: NOW,
      revisions: [],
      blocks: [
        {
          id: 'bib-h2',
          type: 'heading',
          level: 2,
          text: 'Ursprung & Funktion',
        },
        {
          id: 'bib-p1',
          type: 'paragraph',
          text: 'Die Ewige Bibliothek entstand durch den Gezeitenzauber **Dimensional Creation** von [[Rodriguez Sanchez]]. Ein unscheinbarer Zugang befindet sich unmittelbar im [[Untergrundreich Bad Vöslau]]. Hier sammelt Rodriguez Zeitlinien, Zauberbücher aller Universen und Aufzeichnungen über die Menschheit.',
        },
      ],
    },
    {
      id: 'page-flexer',
      slug: 'der-flexer',
      title: 'Der Flexer',
      subtitle: 'AAP Filmklassiker (2021)',
      summary:
        'Der erste große Filmklassiker der Austrian Anime Productions aus dem Jahr 2021 und Ausgangspunkt vieler ikonischer Running-Gags und Kämpfe.',
      pageType: 'work',
      categories: ['Filme'],
      featuredImage: '/temp/temp-der-flexer.svg',
      status: 'published',
      updatedAt: NOW,
      revisions: [],
      blocks: [
        {
          id: 'flx-box',
          type: 'infobox',
          templateName: 'Infobox Werk',
          title: 'Der Flexer',
          tabs: [
            {
              id: 'flx-tab',
              label: 'Filmplakat',
              imageUrl: '/temp/temp-der-flexer.svg',
              caption: 'Offizielles Key-Artwork (2021)',
            },
          ],
          fields: [
            { id: 'flx-1', key: 'Medium', value: 'Film' },
            { id: 'flx-2', key: 'Erscheinungsjahr', value: '2021' },
            { id: 'flx-3', key: 'Produktion', value: 'AAP / Gamefreak Pierre' },
          ],
        },
        {
          id: 'flx-h2',
          type: 'heading',
          level: 2,
          text: 'Bedeutung für das AAP-Universum',
        },
        {
          id: 'flx-p1',
          type: 'paragraph',
          text: 'Mit *Der Flexer* legte die AAP im Jahr 2021 den Grundstein für das zusammenhängende Produktions- und Storytelling-Universum, das später in [[G\'schichten aus dem Weltreich]] und weiteren Werken ausgebaut wurde.',
        },
      ],
    },
    {
      id: 'page-jason-black',
      slug: 'jason-black',
      title: 'JASON BLACK - A Untergrundreich Sidestory',
      subtitle: 'Offizielle Buchveröffentlichung (2025)',
      summary:
        'Kanonische Sidestory von Lorai Webnovels rund um Jason Black und dessen geheimnisvollen Koffer – eines der wenigen von Rodriguez anerkannten göttlichen Relikte.',
      pageType: 'work',
      categories: ['Bücher'],
      featuredImage: '/temp/temp-jason-black.svg',
      status: 'published',
      updatedAt: NOW,
      revisions: [],
      blocks: [
        {
          id: 'jb-box',
          type: 'infobox',
          templateName: 'Infobox Werk',
          title: 'JASON BLACK',
          tabs: [
            {
              id: 'jb-tab',
              label: 'Buchcover',
              imageUrl: '/temp/temp-jason-black.svg',
              caption: 'Veröffentlichung 2025',
            },
          ],
          fields: [
            { id: 'jb-1', key: 'Medium', value: 'Buch / Webnovel' },
            { id: 'jb-2', key: 'Erscheinungsjahr', value: '2025' },
            { id: 'jb-3', key: 'Autor', value: 'Lorai Webnovels' },
            {
              id: 'jb-4',
              key: 'Schlüsselobjekt',
              value: 'Jason Blacks Koffer (Göttliches Relikt)',
            },
          ],
        },
        {
          id: 'jb-h2',
          type: 'heading',
          level: 2,
          text: 'Der Koffer als Göttliches Relikt',
        },
        {
          id: 'jb-p1',
          type: 'paragraph',
          text: 'Selbst [[Rodriguez Sanchez]], der nahezu jedes Objekt des Multiversums per Voidmirror exakt nachbilden kann, stuft Jason Blacks Koffer als nicht reproduzierbares **göttliches Relikt** ein.',
        },
      ],
    },
    {
      id: 'page-magie',
      slug: 'magiefarben',
      title: 'Magiefarben',
      subtitle: 'Elementares und arkanes Klassifikationssystem',
      summary:
        'Das umfassende Magiesystem des AAP-Universums, unterteilt in spezialisierte Farbspektren, Mana-Komponenten und Grimoire-Zauber.',
      pageType: 'system',
      categories: ['Magiesysteme'],
      status: 'published',
      updatedAt: NOW,
      revisions: [],
      blocks: [
        {
          id: 'mag-h2',
          type: 'heading',
          level: 2,
          text: 'Systematik der Magie',
        },
        {
          id: 'mag-p1',
          type: 'paragraph',
          text: 'Die Magiefarben definieren Affinität, Struktur und Kosteneffekte einzelner Zauberschulen. Während gewöhnliche Anwender auf ein bis wenige Spektren beschränkt sind, beherrscht [[Rodriguez Sanchez]] sämtliche Farben und kann sogar Mana in seine Einzelbestandteile zerlegen.',
        },
      ],
    },
    {
      id: 'page-gadw',
      slug: 'gschichten-aus-dem-weltreich',
      title: "G'schichten aus dem Weltreich",
      subtitle: 'Videospiel & Restored Edition (2024–2026)',
      summary:
        'Zentrales Videospiel-Projekt im Untergrundreich Bad Vöslau, in dem zahlreiche Hauptcharaktere ihren ersten Auftritt feiern.',
      pageType: 'work',
      categories: ['Spiele'],
      status: 'published',
      updatedAt: NOW,
      revisions: [],
      blocks: [
        {
          id: 'gadw-h2',
          type: 'heading',
          level: 2,
          text: 'Überblick',
        },
        {
          id: 'gadw-p1',
          type: 'paragraph',
          text: "In *G'schichten aus dem Weltreich - Restored Edition* erkundet man das [[Untergrundreich Bad Vöslau]], begegnet [[Anderson]] und erlebt das Debüt von [[Rodriguez Sanchez]] als scheinbar gewöhnlichem Verwalter.",
        },
      ],
    },
  ],
  timelines: [
    {
      id: 'tl-canon-main',
      title: 'Kanon-Zeitstrahl des AAP-Universums',
      description:
        'Chronologische Übersicht von den frühen kosmischen Beobachtungen bis zu den Ereignissen rund um Bad Vöslau, Falling Worlds und Jason Black.',
      layout: 'vertical',
      updatedAt: NOW,
      entries: [
        {
          id: 'tl-entry-urknall',
          era: 'Anbeginn / Kosmische Ära',
          title: 'Beobachtung des Urknalls & Entstehung der Zeitlinien',
          detail:
            '[[Rodriguez Sanchez]] beobachtet seit Anbeginn die Entstehung von Realitäten und hält das Phänomen unerwarteter menschlicher Zeitlinien fest.',
          imageUrl: '/temp/temp-rodriguez-haupt.svg',
          imageCaption: 'Rodriguez Sanchez – Kosmischer Beobachter',
          linkSlug: 'rodriguez-sanchez',
          accentColor: '#C4170A',
        },
        {
          id: 'tl-entry-bibliothek',
          era: '5. Jahrhundert n. Chr.',
          title: 'Gründung der Ewigen Bibliothek & Bad Vöslau Untergrund',
          detail:
            'Durch den Gezeitenzauber **Dimensional Creation** entsteht die [[Ewige Bibliothek]] mit verborgenem Zugang im [[Untergrundreich Bad Vöslau]].',
          imageUrl: '/temp/temp-bad-voslau-map.svg',
          imageCaption: 'Untergrundreich Bad Vöslau & Archiv-Kuppel',
          linkSlug: 'ewige-bibliothek',
          accentColor: '#4AB91E',
        },
        {
          id: 'tl-entry-flexer',
          era: '2021 · Bad Vöslau Saga',
          title: 'Der Flexer – Aufbruch der Produktionsgeschichte',
          detail:
            'Mit *Der Flexer* beginnt das zusammenhängende AAP-Storytelling zwischen Kurpark, Straßen von Bad Vöslau und späteren Crossover-Ereignissen.',
          imageUrl: '/temp/temp-der-flexer.svg',
          imageCaption: 'Der Flexer (2021)',
          linkSlug: 'der-flexer',
          accentColor: '#D97706',
        },
        {
          id: 'tl-entry-gadw',
          era: '2024–2026 · Hauptspiel',
          title: "G'schichten aus dem Weltreich",
          detail:
            'Zentrale Erzählung im [[Untergrundreich Bad Vöslau]], in der [[Anderson]] und [[Rodriguez Sanchez]] aufeinandertreffen.',
          imageUrl: '/temp/temp-anderson.svg',
          imageCaption: 'Schlüsselfiguren im Untergrundreich',
          linkSlug: 'gschichten-aus-dem-weltreich',
          accentColor: '#4AB91E',
        },
        {
          id: 'tl-entry-jason-black',
          era: '2025 · Sidestory',
          title: 'JASON BLACK - A Untergrundreich Sidestory',
          detail:
            'Erweiterung des Kanons aus der Perspektive von Jason Black und dem Geheimnis seines göttlichen Relikt-Koffers.',
          imageUrl: '/temp/temp-jason-black.svg',
          imageCaption: 'JASON BLACK Buchveröffentlichung',
          linkSlug: 'jason-black',
          accentColor: '#9333EA',
        },
        {
          id: 'tl-entry-falling-worlds',
          era: '21. Jh. & darüber hinaus',
          title: 'Two Falling Mystical Worlds',
          detail:
            'Langzeit-Ereignisse rund um kollidierende mystische Welten und die weitreichenden Konsequenzen für den AAP-Kanon.',
          imageUrl: '/temp/temp-falling-worlds.svg',
          imageCaption: 'Falling Worlds Saga',
          linkSlug: 'two-falling-mystical-worlds',
          accentColor: '#06B6D4',
        },
      ],
    },
  ],
};
