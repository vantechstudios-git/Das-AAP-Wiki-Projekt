# AAP Wiki — Austrian Anime Productions

Das offizielle Wiki-, Lore- und Produktionsarchiv der **Austrian Anime Productions (AAP)** — vereint die AAP-Landing-Page-Ästhetik (Obsidian-Dark-Theme, Rot-Braun-Grün-Spektrum, kursive Serif-Typografie und 3D-Werk-Galerie) mit einem modernen, foundation-freien Fandom-Wiki-Framework.

---

## Features

- **Kein HTML erforderlich (Visueller Block-Editor):** Artikel bestehen aus modularen Blöcken (`Infobox`, `Überschrift`, `Textabsatz`, `Zitat`, `Liste`, `Einzelbild`, `Galerie/Slideshow`, `Spoiler-Trenner`, `Hotspot-Karte`).
- **Moderne Fandom-UI-Architektur:**
  - Fixierte Global-Leiste mit Live-Suche und direkter Artikelerstellung
  - Community-Banner mit Dropdown-Navigation (`Erkunden`, `Charaktere`, `Filme / Bücher / Games`, `Welt & Systeme`) und Seitenzähler
  - Schwebendes Artikelblatt mit linker Schnellaktionsleiste (Breitbild-/Theater-Modus, TOC-Sprung, Bearbeiten, Link kopieren) und einklappbarem Inhaltsverzeichnis
- **Multi-Infoboxen & Tabber:** Getrennte Infoboxen pro Abschnitt (z. B. *Spoilerfrei* vs. *Im Detail*) inkl. umschaltbarer Bild-Tabs (`Haupt | URA`).
- **Interaktives Spoiler-Gate:** Artikel lassen sich sauber in einen spoilerfreien Bereich und einen geschützten Detail-Bereich unterteilen.
- **Custom Page Backgrounds:** Pro Seite direkt im Editor einstellbarer Hintergrund (Standard-Obsidian, Farbverlauf mit Presets/Color-Picker oder eigenes Hintergrundbild mit Abdunkelung und Weichzeichner).
- **Wikitext-Importer:** Bestehender Fandom-Quelltext (`{{Infobox_Charakter|...}}`, `<tabber>`, `== Überschriften ==`, `[[Links]]`, `[[Kategorie:...]]`) lässt sich automatisch in strukturierte Blöcke umwandeln.
- **Interaktive Hotspot-Karte & Lore-Graph:** Anklickbare Schauplätze auf Karten (inkl. Klick-zum-Platzieren-Editor) sowie ein interaktiver Beziehungsgraph aus automatischen Wiki-Links und kuratierten Relationen.
- **Mediathek & Versionierung:** Bild-Upload mit `[ TEMP IMAGE ]`-Platzhaltern zur klaren Unterscheidung von echten Artworks sowie automatische Revisionshistorie mit Ein-Klick-Wiederherstellung.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, Server & Client Components)
- **UI & Styling:** React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons
- **Datenhaltung (aktueller Stand):** Server-seitige JSON-Persistenz (`data/wiki-db.json`) und lokaler Medien-Upload (`public/uploads/`)

---

## Lokal starten

```bash
# 1. Abhängigkeiten installieren
npm install

# 2. Entwicklungsserver starten (Port 3000)
npm run dev
```

Die Anwendung läuft anschließend unter `http://localhost:3000`.

### Verfügbare Skripte

| Befehl | Beschreibung |
| --- | --- |
| `npm run dev` | Startet den Next.js-Dev-Server |
| `npm run build` | Erstellt den Production-Build (`standalone`) |
| `npm run start` | Startet den Production-Server |
| `npm run lint` | Prüft den Code mit ESLint |
| `npx tsc --noEmit` | Prüft alle TypeScript-Typen |

---

## Live-Testing über GitHub

### 1. GitHub Pages — Öffentliche Übersicht (Nur-Lese-Vorschau ohne Speichern)
Im Repository ist unter `.github/workflows/pages.yml` ein fertiges GitHub-Pages-Deployment eingerichtet:
- Exportiert alle bestehenden Beispiel-Artikel (*Rodriguez Sanchez*, *Untergrundreich Bad Vöslau*, *Anderson*, *Ewige Bibliothek*, *Der Flexer*, *Jason Black*, *G'schichten aus dem Weltreich*, *Magiefarben*), die 3D-Werk-Galerie, Kategorien, interaktive Hotspot-Karte, Lore-Graph, Spoiler-Gate, Tabber und Custom Backgrounds als reine statische Vorschau (`output: 'export'`).
- Bearbeiten, Erstellen und Speichern sind in diesem Modus deaktiviert (**Nur-Lese-Vorschau**).
- Aktivierung auf GitHub: **Settings → Pages → Source: GitHub Actions**. Lokal lässt sich der Export mit `npm run build:pages` testen (Ausgabe in `out/`).

### 2. GitHub Codespaces (1-Klick Live-Test mit vollem Speichern & Upload)
Im Repository liegt unter `.devcontainer/devcontainer.json` eine fertige Codespaces-Konfiguration:
1. Auf GitHub im Repository auf **Code → Codespaces → Create codespace on main** klicken.
2. GitHub installiert automatisch alle Pakete und startet den Server auf **Port 3000**.
3. Über die Port-Weiterleitung lässt sich die komplette Live-App inkl. Block-Editor, Upload und JSON-Speicherung direkt im Team testen.

### 3. GitHub Actions CI & Server-Smoke-Test
Unter `.github/workflows/ci.yml` läuft bei jedem `push` und `pull_request` automatisch:
- `npx tsc --noEmit` (TypeScript-Prüfung)
- `npm run lint` (ESLint-Prüfung)
- `npm run build` (Production-Build)
- Live-Server-Start (`standalone`) mit automatischem HTTP-Smoke-Test auf `/` und `/api/wiki`

### 4. Preview-Deployments (Vercel / Railway / Render)
- **Vercel:** GitHub-Repo mit Vercel verbinden → jeder Push erzeugt sofort eine öffentliche Live-Preview-URL (Schreibzugriffe auf lokale JSON-Dateien sind auf Serverless-Plattformen flüchtig).
- **Railway / Render (mit Persistent Volume):** Ideal für dauerhaftes Live-Testing inkl. gespeicherter Artikel und Uploads, indem `data/` und `public/uploads/` als Volume gemountet werden.

---

## Projektstruktur

```text
app/
  api/wiki/route.ts      # REST-Endpunkt für Artikel, Kategorien, Karten, Relationen & Versionen
  api/media/route.ts     # Medienbibliothek & Bild-Upload
  layout.tsx             # Globales Layout, Metadaten & Schriften
  page.tsx               # Server-Einstiegspunkt (lädt Initialdaten)
components/
  WikiShell.tsx          # Global-Bar, Fandom-Banner, Hintergrund-Layer & Navigation
  FrontPageView.tsx      # AAP Hero, 3D-Ring-Galerie, Sagas & Wichtige Artikel
  ArticleReader.tsx      # Artikelansicht, Quick-Rail, TOC, Spoiler-Gate & Versionen
  BlockEditor.tsx        # Visueller Block-Editor, Wikitext-Importer & Custom Background
  InfoboxCard.tsx        # Infobox-Renderer mit Tabber-Umschaltung
  HotspotMapView.tsx     # Interaktive Weltkarte mit Pin-Editor
  LoreGraphView.tsx      # Beziehungsgraph
  CategoriesView.tsx     # Kategorien-Übersicht & -Verwaltung
  MediaPickerModal.tsx   # Mediathek & Upload-Dialog
lib/
  seed-data.ts           # Startinhalte (Rodriguez Sanchez, Bad Vöslau, Werke, Sagas)
  slug.ts                # Isomorphe Slug- & Wiki-Link-Helfer
  wikitext-importer.ts   # Parser für Fandom-Wikitext
  wiki-store.ts          # Atomare JSON-Persistenz
public/temp/             # Eindeutig markierte [ TEMP IMAGE ] Platzhalter-Grafiken
```

---

## Geplante nächste Ausbaustufen (Roadmap)

- [ ] **Mitglieder-Accounts & Rollen (RBAC):** Öffentliches Nur-Lese-Wiki für Gäste, geschütztes Editieren/Moderieren für angemeldete AAP-Mitglieder
- [ ] **Cloud-Datenbank & Object Storage:** Umstellung von `data/wiki-db.json` und lokalem Upload auf Postgres/Firestore + Cloud-Bucket
- [ ] **Direkte Artikel-Routen (`/wiki/[slug]`):** Teilbare Permalinks, OpenGraph-Metadaten pro Artikel und SEO
- [ ] **Community & Redaktion:** Globale „Letzte Änderungen“-Chronik, Vorlagen-Manager, Diskussionsbereich und DE/EN-Sprachumschaltung
