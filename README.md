# AAP Wiki — Klickbare GitHub-Testview (Austrian Anime Productions)

Die offizielle, interaktive Test-Übersicht des **AAP-Wikis (Austrian Anime Productions)** für GitHub Pages — vereint die AAP-Landing-Page-Ästhetik (Obsidian-Dark-Theme, Rot-Braun-Grün-Spektrum, Caslon-Serif-Typografie und 3D-Werk-Galerie) mit einer modernen, foundation-freien Fandom-Wiki-Architektur.

---

## Live-Testing über GitHub Pages (1-Klick Setup)

Dieses Repository ist so konfiguriert, dass es bei jedem Push automatisch eine **vollständig anklickbare Testview** auf GitHub Pages bereitstellt:

1. Gehe in deinem GitHub-Repository auf **Settings → Pages**.
2. Wähle unter **Build and deployment → Source** den Eintrag **GitHub Actions** aus.
3. Sobald der Workflow `.github/workflows/pages.yml` durchgelaufen ist, ist deine klickbare Testview unter `https://<dein-nutzername>.github.io/<repo-name>/` öffentlich erreichbar.

---

## Was lässt sich in der Testview interaktiv ausprobieren?

- **3D-Ring-Galerie („Die Werke“):** Ziehe die Film-, Buch- und Spiele-Cover per Maus/Touch im 3D-Karussell und klicke auf ein Werk, um direkt in den zugehörigen Wiki-Artikel zu springen.
- **Leitartikel *Rodriguez Sanchez*:**
  - Multi-Infoboxen mit umschaltbarem **Tabber** (`GadW (Ingame)`, `Haupt`, `URA`)
  - **Interaktives Spoiler-Gate:** Klicke auf „Spoiler-Bereich aufdecken“, um die geheimen Gezeitenzauber und kosmischen Hintergründe freizuschalten
  - Verknüpfte Wiki-Links zu *Anderson*, *Bad Vöslau*, *Ewige Bibliothek*, *Jason Black* und *Magiefarben*
  - **Custom Page Background:** Düsterer Blutrot-/Smaragd-Farbverlauf hinter dem Artikelblatt
- **Interaktive Weltkarte (*Untergrundreich Bad Vöslau*):**
  - Klicke auf die nummerierten Hotspot-Pins der Kavernen (GP Tower, Ewige Bibliothek, Raceways Arena, Kristallkavernen, Obere Bastion)
  - Lies die Zonendetails und springe mit einem Klick in den Artikel
- **Lore Overview Graph:**
  - Interaktives Beziehungsnetzwerk aus kanonischen Relationen und automatischen Wiki-Links
  - Filtere nach *Charaktere*, *Orte*, *Werke* oder *Systeme*
  - Klicke auf Knoten, um Verbindungen hervorzuheben und Details anzuzeigen
- **Kategorien-Portal:**
  - Alle 7 AAP-Hauptkategorien (*Hauptcharaktere*, *Eigen*, *Orte*, *Filme*, *Spiele*, *Bücher*, *Magiesysteme*) durchstöbern
- **Fandom-Header & Navigation:**
  - Globale Suchleiste mit Sofort-Trefferliste
  - Dropdown-Reiter (`Erkunden`, `Charaktere`, `Filme / Bücher / Games`, `Welt & Systeme`)
  - „Zufällig“-Button zum Entdecken von Artikeln
  - Schnelltasten für Breitbild-/Theater-Modus, Inhaltsverzeichnis und Link-Kopieren
  - Impressum & Datenschutz nach österreichischem Recht (Lukas Forstner / Vantech Studios)

---

## Lokal testen

```bash
# Abhängigkeiten installieren
npm install

# Entwicklungsserver starten (Port 3000)
npm run dev
```

### Statischen Pages-Build lokal prüfen

```bash
npm run build:pages
```

Der fertige statische Build liegt anschließend im Ordner `out/` und kann mit jedem statischen Webserver (z. B. `npx serve out`) betrachtet werden.
