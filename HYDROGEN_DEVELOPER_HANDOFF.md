# Hydrogen Developer Handoff & Architecture Blueprint
**Projekt:** AAP Wiki (Austrian Anime Productions)  
**Ziel:** Modernes, foundation-freies Fandom-Wiki mit exklusiver Mitglieder-Bearbeitung und öffentlicher Read-Only-Ansicht  
**Live-Deployment:** [https://vantechstudios-git.github.io/Das-AAP-Wiki-Projekt/](https://vantechstudios-git.github.io/Das-AAP-Wiki-Projekt/)  
**GitHub Repository:** [vantechstudios-git/Das-AAP-Wiki-Projekt](https://github.com/vantechstudios-git/Das-AAP-Wiki-Projekt)

---

## 1. Architektur-Leitprinzipien

1. **Öffentlichkeit sieht 100% Read-Only:**
   - Besucher ohne Login sehen die fertigen, typografisch formatierten Artikel.
   - Keine störenden Edit-Knöpfe, keine leeren Formularfelder oder System-Meldungen.
   - Spoiler-Bereiche (z. B. kosmische Natur von *Rodriguez Sanchez*) sind interaktiv per Klick aufdeckbar.
2. **Kollektiv-Mitglieder haben Bearbeitungsrechte:**
   - Nach Login (`member`, `editor`, `admin`) schaltet die UI Bearbeitungs- und Anlege-Optionen frei.
3. **Foundation-frei & Kein HTML-Zwang für Autoren:**
   - Inhalte werden in semantischen Blöcken (`WikiBlock`) gespeichert (Überschriften, Absätze, Zitate, Infoboxen, Tabber, Galerien, Spoiler-Gates, Kavernen-Karten).
   - Autoren müssen kein HTML verstehen.
   - Fandom-Wikitext (wie `{{Infobox_Charakter}}`, `<tabber>`, `[[WikiLinks]]`) wird durch den integrierten Parser automatisch in Blöcke umgewandelt.

---

## 2. Vorbereitete Module & Dateien

| Datei | Zweck | Status |
|---|---|---|
| `types/auth.ts` | Rollenmodell (`guest`, `member`, `editor`, `admin`), Permissions-Matrix & Test-Accounts | **Fertig bereitgestellt** |
| `types/wiki.ts` | Kanonisches Datenmodell für Seiten, Blöcke, Infoboxen, Karten und Beziehungen | **Fertig bereitgestellt** |
| `types/media.ts` | Media-Asset-Registry mit Unterscheidung zwischen echten Assets und markierten Temp-Placeholdern | **Fertig bereitgestellt** |
| `lib/auth-context.tsx` | React AuthProvider & `useWikiAuth()`-Hook mit Session-Persistenz | **Fertig bereitgestellt** |
| `lib/storage/adapter.ts` | Unified Storage Pattern (`StaticStorageAdapter`, `LocalStorageAdapter`, `RemoteApiStorageAdapter`) | **Fertig bereitgestellt** |
| `lib/wikitext-importer.ts` | Vollständiger Fandom-Wikitext-Parser (Infoboxen, Tabber, Spoiler-Gates, WikiLinks, Formatierung) | **Fertig bereitgestellt** |
| `components/MemberLoginModal.tsx` | Obsidian-Dark-Themed Login-Dialog für Kollektiv-Mitglieder | **Fertig bereitgestellt & integriert** |
| `components/WikiShell.tsx` | Shell mit Global Search, Zufalls-Picker, Dropdowns, Theater-Mode und Mitglieder-Status | **Aktiv & klickbar** |
| `components/ArticleReader.tsx` | Klickbarer Reader mit Infobox-Tabbern, Spoiler-Gate, TOC und Backlink-Index | **Aktiv & klickbar** |
| `components/HotspotMapView.tsx` | Interaktive Kavernen-Karte von Bad Vöslau mit klickbaren Zonen-Pins | **Aktiv & klickbar** |
| `components/LoreGraphView.tsx` | Interaktives SVG-Beziehungsnetzwerk mit Typ-Filtern und Knoten-Inspektor | **Aktiv & klickbar** |
| `.github/workflows/pages.yml` | 1-Klick GitHub Actions Workflow für den statischen Export auf GitHub Pages | **Aktiv & getestet** |

---

## 3. Rollen & Berechtigungsmodell (`types/auth.ts`)

```typescript
import { useWikiAuth } from '@/lib/auth-context';

function MeinComponent() {
  const { user, isLoggedIn, role, canEdit, canCreate, loginAsDemo, logout } = useWikiAuth();
  
  // role: 'guest' | 'member' | 'editor' | 'admin'
  // canEdit: boolean (true für member, editor, admin)
  // canCreate: boolean (true für member, editor, admin)
}
```

### Die 8 offiziellen Kollektiv-Accounts (`KOLLEKTIV_ACCOUNTS` in `types/auth.ts`):
1. **`LuYeet`** – Rolle: `admin` (AAP Kollektivleitung & Initiator)
2. **`RoyEastmanCodec`** – Rolle: `editor` (Filmregie & Hauptdrehbuch)
3. **`Royboy`** – Rolle: `member` (Kreativ-Entwicklung & Audioproduktion)
4. **`DimitriGorbatschow`** – Rolle: `member` (Sicherheit & Bad Vöslau Taktik)
5. **`Anderson`** – Rolle: `editor` (Hüter des GP Towers & Archivar)
6. **`RodriguezSanchez`** – Rolle: `editor` (Reichsverwaltung & Beobachter)
7. **`Susoweger`** – Rolle: `member` (Kollektiv-Autor & Lore-Scout)
8. **`HeinzRüdiger`** – Rolle: `member` (Technik & Archiv-Dokumentation)

Das System unterstützt sowohl **1-Klick-Direktanmeldung** über die Ausweiskarten als auch **Username-Eingabe** mit automatischer Erkennung. Jeder Account schaltet Autorenrechte im Wiki frei.

---

## 4. Persistenz-Schicht (`lib/storage/adapter.ts`)

Das System nutzt das Adapter-Pattern, damit der statische GitHub-Pages-Export nicht durch Backend-Abhängigkeiten bricht:

* **`StaticStorageAdapter`**: Liefert die Daten aus `lib/seed-data.ts`. Wird automatisch beim Build (`npm run build:pages`) verwendet.
* **`LocalStorageAdapter`**: Ermöglicht sofortiges Testen von Seitenbearbeitungen und Neuanlagen im Browser, ohne dass ein Server laufen muss.
* **`RemoteApiStorageAdapter`**: Vorgefertigtes Interface für die Anbindung an Firebase Firestore oder PostgreSQL.

---

## 5. Wikitext-Import (`lib/wikitext-importer.ts`)

Der Importer nimmt Fandom-Code direkt entgegen:

```typescript
import { parseWikitextToWikiPage } from '@/lib/wikitext-importer';

const rawFandomCode = `
{{Infobox_Charakter|Name=Rodriguez Sanchez|Bild=<tabber>Haupt=[[Datei:reada.png]]|-|URA=[[Datei:rodriguez.png]]|-|</tabber>|Beruf=Verwalter}}
== Spoilerfrei ==
Rodriguez Sanchez tritt als linke Hand [[Anderson|Andersons]]...
== Spoilerwarnung ==
=== Rodriguez Sanchez im Detail ===
...
`;

const result = parseWikitextToWikiPage(rawFandomCode);
// result.title -> "Rodriguez Sanchez"
// result.blocks -> Array von typisierten WikiBlocks inklusive Infobox, Tabber, Spoiler-Gate
```

---

## 6. Roadmap für morgen (Empfohlene nächste Schritte)

1. **Visuellen Block-Editor anbinden:**
   - Wenn `canEdit === true`: Im Header oder Reader einen „Seite bearbeiten“-Button einblenden.
   - Der Editor manipuliert das `page.blocks`-Array über einfache Aktionen (`addBlock`, `moveBlock`, `removeBlock`).
2. **Fandom-Code Import-Modal bereitstellen:**
   - Textarea im Editor, in die Autoren existierenden Wikitext einfügen können.
   - Klick auf „In Blöcke umwandeln“ ruft `parseWikitextToWikiPage()` auf.
3. **Media-Upload & CDN-Anbindung:**
   - Das Interface in `types/media.ts` ist bereits vorbereitet.
   - Bild-Uploads können lokal gespeichert oder an Firebase Storage / Cloudflare R2 übergeben werden.
4. **Echtes Backend (optional):**
   - Falls Authentifizierung über Passwörter oder Google-Login gewünscht ist: Firebase Auth oder Supabase anbinden und im `WikiAuthProvider` hinterlegen.
