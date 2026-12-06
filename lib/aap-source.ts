import {
  GalleryItem,
  InfoboxField,
  InfoboxTab,
  SectionTabItem,
  StatBarItem,
  TimelineEntry,
  WikiBlock,
  WikiPage,
  WikiPageColorScheme,
  WikiPageType,
} from '@/types/wiki';
import { slugifyTitle } from '@/lib/slug';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Serializes a WikiPage into the clean, human-readable AAP Source Markup format.
 * Zero HTML noise — built specifically for easy manual editing, summaries, maps, color schemes,
 * positioned images, rotation galleries, stat bars, timelines, and section tabs.
 */
export function serializePageToAapSource(page: WikiPage): string {
  const lines: string[] = [];

  lines.push(`@titel: ${page.title || ''}`);
  if (page.subtitle) lines.push(`@untertitel: ${page.subtitle}`);
  lines.push(`@typ: ${page.pageType}`);
  lines.push(`@status: ${page.status}`);
  if (page.categories.length > 0) {
    lines.push(`@kategorien: ${page.categories.join(', ')}`);
  }
  if (page.summary) lines.push(`@zusammenfassung: ${page.summary}`);
  if (page.featuredImage) lines.push(`@titelbild: ${page.featuredImage}`);
  if (page.colorScheme?.enabled) {
    lines.push(
      `@farbschema: ${page.colorScheme.canvasColor} | ${page.colorScheme.surfaceColor} | ${page.colorScheme.accentPrimary} | ${page.colorScheme.accentSecondary}`
    );
  }
  lines.push('');

  for (const block of page.blocks) {
    switch (block.type) {
      case 'heading':
        lines.push(`${block.level === 2 ? '##' : '###'} ${block.text}`);
        lines.push('');
        break;

      case 'paragraph':
        lines.push(block.text.trim());
        lines.push('');
        break;

      case 'quote':
        lines.push(
          `> ${block.text.trim()}${
            block.attribution ? ` — ${block.attribution.trim()}` : ''
          }`
        );
        lines.push('');
        break;

      case 'list':
        block.items.forEach((item, idx) => {
          lines.push(block.ordered ? `${idx + 1}. ${item}` : `- ${item}`);
        });
        lines.push('');
        break;

      case 'callout': {
        const tag =
          block.kind === 'summary'
            ? 'zusammenfassung'
            : block.kind === 'lore'
            ? 'lore'
            : 'hinweis';
        lines.push(`[[${tag}: ${block.title} | ${block.text}]]`);
        lines.push('');
        break;
      }

      case 'image': {
        const parts = [block.url];
        parts.push(`position: ${block.align}`);
        if (block.wrapText) parts.push('umfluss: ein');
        if (block.widthPx) parts.push(`breite: ${block.widthPx}`);
        if (block.alt) parts.push(`alt: ${block.alt}`);
        if (block.caption) parts.push(`beschreibung: ${block.caption}`);
        lines.push(`[[bild: ${parts.join(' | ')}]]`);
        lines.push('');
        break;
      }

      case 'hotspot_map':
        lines.push(
          `[[karte: ${block.mapId}${block.title ? ` | Titel: ${block.title}` : ''}]]`
        );
        lines.push('');
        break;

      case 'spoiler':
        lines.push(`[[spoiler: ${block.title} | ${block.warningText}]]`);
        lines.push('');
        break;

      case 'infobox':
        lines.push(`[[infobox: ${block.templateName}`);
        lines.push(`Titel: ${block.title}`);
        for (const tab of block.tabs) {
          lines.push(
            `tab: ${tab.label} = ${tab.imageUrl}${tab.caption ? ` | ${tab.caption}` : ''}`
          );
        }
        for (const fld of block.fields) {
          lines.push(`${fld.key}: ${fld.value}`);
        }
        lines.push(']]');
        lines.push('');
        break;

      case 'gallery': {
        const modeLabel = block.mode === 'ring' ? 'rotation' : block.mode;
        lines.push(
          `[[galerie: ${modeLabel}${block.title ? ` | Titel: ${block.title}` : ''}`
        );
        for (const item of block.items) {
          lines.push(
            `${item.url} :: ${item.label}${item.linkSlug ? ` :: ${item.linkSlug}` : ''}`
          );
        }
        lines.push(']]');
        lines.push('');
        break;
      }

      case 'stats':
        lines.push(`[[werte:${block.title ? ` ${block.title}` : ''}`);
        for (const item of block.items) {
          lines.push(
            `${item.label}: ${item.value}/${item.max ?? 100}${item.note ? ` | ${item.note}` : ''}`
          );
        }
        lines.push(']]');
        lines.push('');
        break;

      case 'timeline':
        lines.push(`[[chronik:${block.title ? ` ${block.title}` : ''}`);
        for (const entry of block.entries) {
          lines.push(
            `${entry.era} :: ${entry.title} :: ${entry.detail}${
              entry.linkSlug ? ` :: ${entry.linkSlug}` : ''
            }`
          );
        }
        lines.push(']]');
        lines.push('');
        break;

      case 'tabs':
        lines.push(`[[reiter:${block.title ? ` ${block.title}` : ''}`);
        for (const t of block.tabs) {
          lines.push(
            `${t.label} :: ${t.heading || ''} :: ${t.body.replace(/\n+/g, ' ')}`
          );
        }
        lines.push(']]');
        lines.push('');
        break;
    }
  }

  return lines.join('\n').trimEnd() + '\n';
}

const VALID_TYPES = new Set<WikiPageType>([
  'character',
  'work',
  'location',
  'system',
  'hub',
]);

/**
 * Parses simplified AAP Source Markup back into structured metadata and WikiBlocks.
 */
export function parseAapSourceToPage(
  source: string,
  fallback: {
    title: string;
    subtitle: string;
    summary: string;
    pageType: WikiPageType;
    status: 'published' | 'draft';
    categories: string[];
    featuredImage?: string;
    colorScheme?: WikiPageColorScheme;
  }
): {
  title: string;
  subtitle: string;
  summary: string;
  pageType: WikiPageType;
  status: 'published' | 'draft';
  categories: string[];
  featuredImage?: string;
  colorScheme?: WikiPageColorScheme;
  blocks: WikiBlock[];
} {
  let title = fallback.title;
  let subtitle = fallback.subtitle;
  let summary = fallback.summary;
  let pageType = fallback.pageType;
  let status = fallback.status;
  let categories = [...fallback.categories];
  let featuredImage = fallback.featuredImage;
  let colorScheme = fallback.colorScheme;

  const blocks: WikiBlock[] = [];
  const rawLines = source.replace(/\r\n/g, '\n').split('\n');

  let i = 0;
  let paragraphBuf: string[] = [];

  const flushParagraph = () => {
    const joined = paragraphBuf.join('\n').trim();
    if (joined) {
      blocks.push({
        id: uid('p'),
        type: 'paragraph',
        text: joined,
      });
    }
    paragraphBuf = [];
  };

  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    // Frontmatter metadata directives
    if (trimmed.startsWith('@')) {
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx > 1) {
        const key = trimmed.slice(1, colonIdx).trim().toLowerCase();
        const val = trimmed.slice(colonIdx + 1).trim();
        if (key === 'titel') title = val;
        else if (key === 'untertitel') subtitle = val;
        else if (key === 'zusammenfassung') summary = val;
        else if (key === 'titelbild') featuredImage = val || undefined;
        else if (key === 'typ' && VALID_TYPES.has(val as WikiPageType)) {
          pageType = val as WikiPageType;
        } else if (key === 'status' && (val === 'published' || val === 'draft')) {
          status = val;
        } else if (key === 'kategorien') {
          categories = val
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean);
        } else if (key === 'farbschema') {
          const cols = val.split('|').map((s) => s.trim());
          if (cols.length >= 4 && cols[0] && cols[1] && cols[2] && cols[3]) {
            colorScheme = {
              enabled: true,
              presetId: 'custom',
              canvasColor: cols[0],
              surfaceColor: cols[1],
              accentPrimary: cols[2],
              accentSecondary: cols[3],
            };
          } else if (val.toLowerCase() === 'aus' || val.toLowerCase() === 'standard') {
            colorScheme = undefined;
          }
        }
        i += 1;
        continue;
      }
    }

    if (!trimmed) {
      flushParagraph();
      i += 1;
      continue;
    }

    // Multi-line Infobox block: [[infobox: ... \n ... \n ]]
    if (/^\[\[infobox:/i.test(trimmed)) {
      flushParagraph();
      const blockLines: string[] = [trimmed.replace(/^\[\[infobox:/i, '').trim()];
      if (!trimmed.endsWith(']]')) {
        i += 1;
        while (i < rawLines.length) {
          const inner = rawLines[i].trim();
          if (inner === ']]' || inner.endsWith(']]')) {
            const beforeEnd = inner.replace(/\]\]$/, '').trim();
            if (beforeEnd) blockLines.push(beforeEnd);
            break;
          }
          if (inner) blockLines.push(inner);
          i += 1;
        }
      } else {
        blockLines[0] = blockLines[0].replace(/\]\]$/, '').trim();
      }

      const templateName = blockLines[0] || 'Infobox Charakter';
      let boxTitle = title || 'Infobox';
      const tabs: InfoboxTab[] = [];
      const fields: InfoboxField[] = [];

      for (let j = 1; j < blockLines.length; j += 1) {
        const entry = blockLines[j];
        if (/^titel\s*:/i.test(entry)) {
          boxTitle = entry.replace(/^titel\s*:/i, '').trim() || boxTitle;
        } else if (/^tab\s*:/i.test(entry)) {
          const rest = entry.replace(/^tab\s*:/i, '').trim();
          const eqIdx = rest.indexOf('=');
          if (eqIdx > 0) {
            const tabLabel = rest.slice(0, eqIdx).trim();
            const rhs = rest.slice(eqIdx + 1).trim();
            const [imgUrl, cap] = rhs.split('|').map((s) => s.trim());
            tabs.push({
              id: uid('tab'),
              label: tabLabel || 'Standard',
              imageUrl: imgUrl || '/temp/temp-aap-hero.svg',
              caption: cap || undefined,
            });
          }
        } else {
          const cIdx = entry.indexOf(':');
          if (cIdx > 0) {
            fields.push({
              id: uid('fld'),
              key: entry.slice(0, cIdx).trim(),
              value: entry.slice(cIdx + 1).trim(),
            });
          }
        }
      }

      blocks.push({
        id: uid('box'),
        type: 'infobox',
        templateName,
        title: boxTitle,
        tabs,
        fields,
      });
      i += 1;
      continue;
    }

    // Multi-line Gallery block: [[galerie: ... \n ... \n ]]
    if (/^\[\[galerie:/i.test(trimmed)) {
      flushParagraph();
      const firstLine = trimmed
        .replace(/^\[\[galerie:/i, '')
        .replace(/\]\]$/, '')
        .trim();
      const headerParts = firstLine.split('|').map((s) => s.trim());
      const rawMode = headerParts[0]?.toLowerCase() || 'grid';
      const mode: 'grid' | 'slideshow' | 'ring' =
        rawMode === 'slideshow'
          ? 'slideshow'
          : rawMode === 'rotation' || rawMode === 'ring'
          ? 'ring'
          : 'grid';
      const titlePart = headerParts.find((p) => /^titel\s*:/i.test(p));
      const galTitle = titlePart
        ? titlePart.replace(/^titel\s*:/i, '').trim()
        : undefined;

      const items: GalleryItem[] = [];
      if (!trimmed.endsWith(']]')) {
        i += 1;
        while (i < rawLines.length) {
          const inner = rawLines[i].trim();
          if (inner === ']]' || inner.endsWith(']]')) {
            const clean = inner.replace(/\]\]$/, '').trim();
            if (clean && clean.includes('::')) {
              const [u, lbl, slg] = clean.split('::').map((s) => s.trim());
              items.push({
                id: uid('gal'),
                url: u || '/temp/temp-aap-hero.svg',
                label: lbl || 'Eintrag',
                linkSlug: slg ? slugifyTitle(slg) : undefined,
              });
            }
            break;
          }
          if (inner && inner.includes('::')) {
            const [u, lbl, slg] = inner.split('::').map((s) => s.trim());
            items.push({
              id: uid('gal'),
              url: u || '/temp/temp-aap-hero.svg',
              label: lbl || 'Eintrag',
              linkSlug: slg ? slugifyTitle(slg) : undefined,
            });
          }
          i += 1;
        }
      }

      blocks.push({
        id: uid('gal'),
        type: 'gallery',
        title: galTitle,
        mode,
        items,
      });
      i += 1;
      continue;
    }

    // Multi-line Stats block: [[werte: Titel \n Label: 85/100 | Notiz \n ]]
    if (/^\[\[werte:/i.test(trimmed)) {
      flushParagraph();
      const statsTitle = trimmed
        .replace(/^\[\[werte:/i, '')
        .replace(/\]\]$/, '')
        .trim();
      const items: StatBarItem[] = [];
      if (!trimmed.endsWith(']]')) {
        i += 1;
        while (i < rawLines.length) {
          const inner = rawLines[i].trim();
          if (inner === ']]' || inner.endsWith(']]')) {
            break;
          }
          const cIdx = inner.indexOf(':');
          if (cIdx > 0) {
            const lbl = inner.slice(0, cIdx).trim();
            const rhs = inner.slice(cIdx + 1).trim();
            const [scorePart, notePart] = rhs.split('|').map((s) => s.trim());
            const [valStr, maxStr] = scorePart.split('/').map((s) => s.trim());
            const valNum = Math.max(0, Number(valStr) || 0);
            const maxNum = maxStr ? Math.max(1, Number(maxStr) || 100) : 100;
            items.push({
              id: uid('st'),
              label: lbl,
              value: valNum,
              max: maxNum,
              note: notePart || undefined,
            });
          }
          i += 1;
        }
      }
      blocks.push({
        id: uid('stats'),
        type: 'stats',
        title: statsTitle || undefined,
        items,
      });
      i += 1;
      continue;
    }

    // Multi-line Timeline block: [[chronik: Titel \n Jahr :: Titel :: Detail :: link \n ]]
    if (/^\[\[chronik:/i.test(trimmed)) {
      flushParagraph();
      const tlTitle = trimmed
        .replace(/^\[\[chronik:/i, '')
        .replace(/\]\]$/, '')
        .trim();
      const entries: TimelineEntry[] = [];
      if (!trimmed.endsWith(']]')) {
        i += 1;
        while (i < rawLines.length) {
          const inner = rawLines[i].trim();
          if (inner === ']]' || inner.endsWith(']]')) {
            break;
          }
          if (inner.includes('::')) {
            const [era, eTitle, detail, slg] = inner.split('::').map((s) => s.trim());
            entries.push({
              id: uid('tl'),
              era: era || 'Ära',
              title: eTitle || 'Ereignis',
              detail: detail || '',
              linkSlug: slg ? slugifyTitle(slg) : undefined,
            });
          }
          i += 1;
        }
      }
      blocks.push({
        id: uid('timeline'),
        type: 'timeline',
        title: tlTitle || undefined,
        entries,
      });
      i += 1;
      continue;
    }

    // Multi-line Section Tabs block: [[reiter: Titel \n Tab :: Überschrift :: Text \n ]]
    if (/^\[\[reiter:/i.test(trimmed)) {
      flushParagraph();
      const tabsTitle = trimmed
        .replace(/^\[\[reiter:/i, '')
        .replace(/\]\]$/, '')
        .trim();
      const tabsList: SectionTabItem[] = [];
      if (!trimmed.endsWith(']]')) {
        i += 1;
        while (i < rawLines.length) {
          const inner = rawLines[i].trim();
          if (inner === ']]' || inner.endsWith(']]')) {
            break;
          }
          if (inner.includes('::')) {
            const [lbl, hd, ...rest] = inner.split('::').map((s) => s.trim());
            tabsList.push({
              id: uid('rt'),
              label: lbl || 'Reiter',
              heading: hd || undefined,
              body: rest.join(' :: ') || '',
            });
          }
          i += 1;
        }
      }
      blocks.push({
        id: uid('tabs'),
        type: 'tabs',
        title: tabsTitle || undefined,
        tabs: tabsList,
      });
      i += 1;
      continue;
    }

    // Single-line directives [[bild: ...]], [[karte: ...]], [[spoiler: ...]], [[zusammenfassung: ...]]
    const singleDirective = trimmed.match(/^\[\[([a-zäöüß-]+)\s*:\s*(.+)\]\]$/i);
    if (singleDirective) {
      const tag = singleDirective[1].toLowerCase();
      const body = singleDirective[2].trim();

      if (tag === 'bild' || tag === 'image') {
        flushParagraph();
        const parts = body.split('|').map((s) => s.trim());
        const url = parts[0] || '/temp/temp-aap-hero.svg';
        let align: 'left' | 'right' | 'center' | 'wide' = 'center';
        let widthPx: number | undefined;
        let wrapText = false;
        let alt = title || 'Abbildung';
        let caption: string | undefined;

        for (let p = 1; p < parts.length; p += 1) {
          const seg = parts[p];
          const cIdx = seg.indexOf(':');
          if (cIdx < 0) continue;
          const k = seg.slice(0, cIdx).trim().toLowerCase();
          const v = seg.slice(cIdx + 1).trim();
          if (k === 'position' || k === 'align') {
            if (v === 'left' || v === 'right' || v === 'center' || v === 'wide') {
              align = v;
            }
          } else if (k === 'umfluss' || k === 'wrap') {
            wrapText = v === 'ein' || v === 'true' || v === 'ja';
          } else if (k === 'breite' || k === 'width') {
            const num = parseInt(v, 10);
            if (!Number.isNaN(num) && num >= 140 && num <= 900) {
              widthPx = num;
            }
          } else if (k === 'alt') {
            alt = v;
          } else if (k === 'beschreibung' || k === 'caption') {
            caption = v;
          }
        }

        blocks.push({
          id: uid('img'),
          type: 'image',
          url,
          alt,
          caption,
          align,
          widthPx,
          wrapText: wrapText || undefined,
        });
        i += 1;
        continue;
      }

      if (tag === 'karte' || tag === 'map') {
        flushParagraph();
        const parts = body.split('|').map((s) => s.trim());
        const mapId = parts[0] || 'bad-voslau-map';
        const titleSeg = parts.find((p) => /^titel\s*:/i.test(p));
        const mapTitle = titleSeg
          ? titleSeg.replace(/^titel\s*:/i, '').trim()
          : undefined;
        blocks.push({
          id: uid('map'),
          type: 'hotspot_map',
          mapId,
          title: mapTitle,
        });
        i += 1;
        continue;
      }

      if (tag === 'spoiler') {
        flushParagraph();
        const [spTitle, ...rest] = body.split('|').map((s) => s.trim());
        blocks.push({
          id: uid('sp'),
          type: 'spoiler',
          title: spTitle || 'Spoilerwarnung',
          warningText:
            rest.join(' | ') ||
            'Ab diesem Abschnitt folgen tiefere Handlungsdetails.',
        });
        i += 1;
        continue;
      }

      if (tag === 'zusammenfassung' || tag === 'hinweis' || tag === 'lore') {
        flushParagraph();
        const [boxTitle, ...rest] = body.split('|').map((s) => s.trim());
        const kind =
          tag === 'zusammenfassung'
            ? 'summary'
            : tag === 'lore'
            ? 'lore'
            : 'note';
        blocks.push({
          id: uid('call'),
          type: 'callout',
          kind,
          title:
            boxTitle ||
            (kind === 'summary'
              ? 'Zusammenfassung'
              : kind === 'lore'
              ? 'Lore-Kontext'
              : 'Hinweis'),
          text: rest.join(' | ') || '',
        });
        i += 1;
        continue;
      }
    }

    // Headings ## or ###
    if (trimmed.startsWith('### ')) {
      flushParagraph();
      blocks.push({
        id: uid('h'),
        type: 'heading',
        level: 3,
        text: trimmed.slice(4).trim(),
      });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      flushParagraph();
      blocks.push({
        id: uid('h'),
        type: 'heading',
        level: 2,
        text: trimmed.slice(3).trim(),
      });
      i += 1;
      continue;
    }

    // Quotes >
    if (trimmed.startsWith('> ')) {
      flushParagraph();
      const rawQuote = trimmed.slice(2).trim();
      const sepMatch = rawQuote.match(/^(.*?)\s+(?:—|--|\|)\s+([^—|]+)$/);
      blocks.push({
        id: uid('q'),
        type: 'quote',
        text: sepMatch ? sepMatch[1].trim() : rawQuote,
        attribution: sepMatch ? sepMatch[2].trim() : undefined,
      });
      i += 1;
      continue;
    }

    // Bullet / numbered lists
    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      flushParagraph();
      const ordered = /^\d+\.\s+/.test(trimmed);
      const items: string[] = [];
      while (i < rawLines.length) {
        const cur = rawLines[i].trim();
        if (ordered && /^\d+\.\s+/.test(cur)) {
          items.push(cur.replace(/^\d+\.\s+/, '').trim());
        } else if (!ordered && /^[-*]\s+/.test(cur)) {
          items.push(cur.replace(/^[-*]\s+/, '').trim());
        } else {
          break;
        }
        i += 1;
      }
      blocks.push({
        id: uid('list'),
        type: 'list',
        ordered,
        items,
      });
      continue;
    }

    paragraphBuf.push(line);
    i += 1;
  }

  flushParagraph();

  return {
    title,
    subtitle,
    summary,
    pageType,
    status,
    categories,
    featuredImage,
    colorScheme,
    blocks,
  };
}
