import {
  CustomGraphEdge,
  CustomGraphNode,
  GalleryGridFormat,
  GalleryItem,
  ImageAspectRatio,
  ImageFitMode,
  InfoboxField,
  InfoboxTab,
  SectionTabItem,
  StatBarItem,
  TableBlockScale,
  TableBlockWidth,
  TableCellAlign,
  TimelineEntry,
  WikiBlock,
  WikiPage,
  WikiPageColorScheme,
  WikiPageType,
  WikiTocPosition,
} from '@/types/wiki';
import { slugifyTitle } from '@/lib/slug';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Serializes a WikiPage into the clean, human-readable AAP Source Markup format.
 * Zero HTML noise - built specifically for easy manual editing, summaries, maps, color schemes,
 * positioned images, rotation galleries, stat bars, timelines, section tabs, and custom lore graphs.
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
    const schemeParts = [
      page.colorScheme.canvasColor,
      page.colorScheme.surfaceColor,
      page.colorScheme.accentPrimary,
      page.colorScheme.accentSecondary,
      page.colorScheme.panelBorderColor || '#26211B',
      page.colorScheme.textColor || '#F2EDE8',
      page.colorScheme.linkColor || '#5CD62E',
      page.colorScheme.missingLinkColor || '#F0715E',
    ];
    lines.push(`@farbschema: ${schemeParts.join(' | ')}`);
  }
  if (page.tocPosition && page.tocPosition !== 'inline') {
    lines.push(`@inhaltsverzeichnis: ${page.tocPosition}`);
  }
  lines.push('');

  for (const block of page.blocks) {
    switch (block.type) {
      case 'heading': {
        const prefix =
          block.level === 1
            ? '#'
            : block.level === 2
            ? '##'
            : block.level === 3
            ? '###'
            : '####';
        lines.push(`${prefix} ${block.text}`);
        lines.push('');
        break;
      }

      case 'paragraph':
        lines.push(block.text.trim());
        lines.push('');
        break;

      case 'quote':
        lines.push(
          `> ${block.text.trim()}${
            block.attribution ? ` -- ${block.attribution.trim()}` : ''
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
        const cleanText = block.text.replace(/\n+/g, ' \\n ');
        const collapsedSuffix =
          block.collapsedByDefault !== undefined
            ? ` | zugeklappt: ${block.collapsedByDefault ? 'ja' : 'nein'}`
            : '';
        lines.push(`[[${tag}: ${block.title} | ${cleanText}${collapsedSuffix}]]`);
        lines.push('');
        break;
      }

      case 'image': {
        const parts = [block.url];
        parts.push(`position: ${block.align}`);
        if (block.wrapText) parts.push('umfluss: ein');
        if (block.widthPx) parts.push(`breite: ${block.widthPx}`);
        if (block.fitMode) parts.push(`darstellung: ${block.fitMode}`);
        if (block.noBackground) parts.push('ohne-hintergrund: ein');
        if (block.hideCaption) parts.push('bildname-aus: ein');
        if (block.aspectRatio && block.aspectRatio !== 'auto') {
          parts.push(`format: ${block.aspectRatio}`);
        }
        if (block.customHeightPx) parts.push(`hoehe: ${block.customHeightPx}`);
        if (block.alt) parts.push(`alt: ${block.alt}`);
        if (block.caption) parts.push(`beschreibung: ${block.caption}`);
        lines.push(`[[bild: ${parts.join(' | ')}]]`);
        lines.push('');
        break;
      }

      case 'video': {
        const parts = [block.url];
        if (block.title) parts.push(`titel: ${block.title}`);
        if (block.align && block.align !== 'center') parts.push(`position: ${block.align}`);
        if (block.widthPx) parts.push(`breite: ${block.widthPx}`);
        if (block.posterUrl) parts.push(`poster: ${block.posterUrl}`);
        if (block.caption) parts.push(`beschreibung: ${block.caption}`);
        if (block.loop) parts.push('loop: ein');
        if (block.muted) parts.push('muted: ein');
        if (block.autoplay) parts.push('autoplay: ein');
        lines.push(`[[video: ${parts.join(' | ')}]]`);
        lines.push('');
        break;
      }

      case 'audio': {
        const parts = [block.url];
        if (block.title) parts.push(`titel: ${block.title}`);
        if (block.artist) parts.push(`interpret: ${block.artist}`);
        if (block.align && block.align !== 'center') parts.push(`position: ${block.align}`);
        if (block.widthPx) parts.push(`breite: ${block.widthPx}`);
        if (block.caption) parts.push(`beschreibung: ${block.caption}`);
        if (block.loop) parts.push('loop: ein');
        lines.push(`[[audio: ${parts.join(' | ')}]]`);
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
        lines.push(
          `[[infobox: ${block.templateName}${block.widthPx ? ` | breite: ${block.widthPx}` : ''}${
            block.imageDisplayMode ? ` | bildmodus: ${block.imageDisplayMode}` : ''
          }`
        );
        lines.push(`Titel: ${block.title}`);
        for (const tab of block.tabs) {
          lines.push(
            `tab: ${tab.label} = ${tab.imageUrl}${tab.caption ? ` | ${tab.caption}` : ''}`
          );
        }
        for (const fld of block.fields) {
          if (fld.isSpoiler) {
            lines.push(`=== SPOILER: ${fld.key || 'Spoiler-Infos'} ===`);
          } else if (fld.isDivider) {
            lines.push(`--- ${fld.key} ---`);
          } else {
            lines.push(`${fld.key}: ${fld.value.replace(/\n/g, ' \\n ')}`);
          }
        }
        lines.push(']]');
        lines.push('');
        break;

      case 'gallery': {
        const modeLabel = block.mode === 'ring' ? 'rotation' : block.mode;
        const formatFlag =
          block.mode === 'grid' && block.gridFormat && block.gridFormat !== 'portrait'
            ? ` | Format: ${block.gridFormat}`
            : '';
        lines.push(
          `[[galerie: ${modeLabel}${block.title ? ` | Titel: ${block.title}` : ''}${formatFlag}`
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

      case 'timeline': {
        const layoutFlag =
          block.layout && block.layout !== 'vertical'
            ? ` | layout: ${block.layout}`
            : '';
        lines.push(`[[chronik:${block.title ? ` ${block.title}` : ''}${layoutFlag}`);
        for (const entry of block.entries) {
          const cleanDetail = (entry.detail || '').replace(/\n+/g, ' \\n ');
          const segs = [
            entry.era,
            entry.title,
            cleanDetail,
            entry.linkSlug || '',
            entry.accentColor || '',
          ];
          if (entry.imageUrl || entry.imageCaption) {
            segs.push(entry.imageUrl || '');
            if (entry.imageCaption) {
              segs.push(entry.imageCaption);
            }
          }
          lines.push(segs.join(' :: '));
        }
        lines.push(']]');
        lines.push('');
        break;
      }

      case 'tabs':
        lines.push(`[[reiter:${block.title ? ` ${block.title}` : ''}`);
        for (const t of block.tabs) {
          lines.push(
            `${t.label} :: ${t.heading || ''} :: ${t.body.replace(/\n+/g, ' \\n ')}`
          );
        }
        lines.push(']]');
        lines.push('');
        break;

      case 'lore_graph':
        lines.push(
          `[[graph:${block.title ? ` ${block.title}` : ''}${
            block.heightPx ? ` | hoehe: ${block.heightPx}` : ''
          }`
        );
        for (const node of block.nodes) {
          lines.push(
            `knoten: ${node.id} :: ${node.label} :: ${node.color}${
              node.linkSlug ? ` :: ${node.linkSlug}` : ''
            }`
          );
        }
        for (const edge of block.edges) {
          lines.push(
            `verbindung: ${edge.sourceId} -> ${edge.targetId} :: ${edge.label}${
              edge.color ? ` :: ${edge.color}` : ''
            }${edge.dashed ? ' :: dashed' : ''}`
          );
        }
        lines.push(']]');
        lines.push('');
        break;

      case 'table': {
        const flags: string[] = [];
        if (block.title) flags.push(block.title);
        if (block.scale && block.scale !== 'md') flags.push(`scale: ${block.scale}`);
        if (block.widthMode && block.widthMode !== 'full') flags.push(`breite: ${block.widthMode}`);
        if (typeof block.widthPercent === 'number') flags.push(`prozent: ${block.widthPercent}`);
        if (block.align && block.align !== 'center') flags.push(`ausrichtung: ${block.align}`);
        if (block.hasHeaderRow === false) flags.push('kopfzeile: aus');
        if (block.highlightFirstCol) flags.push('spalte1: ein');
        if (block.striped === false) flags.push('zebra: aus');
        if (block.bordered === false) flags.push('rahmen: aus');
        if (block.colAligns && block.colAligns.length > 0) {
          flags.push(`spalten: ${block.colAligns.join(',')}`);
        }
        if (block.caption) flags.push(`untertitel: ${block.caption}`);

        lines.push(`[[tabelle:${flags.length > 0 ? ` ${flags.join(' | ')}` : ''}`);
        if (block.headers.length > 0) {
          lines.push(`kopf: ${block.headers.map((h) => h.replace(/\n+/g, ' ')).join(' :: ')}`);
        }
        for (const row of block.rows) {
          lines.push(`zeile: ${row.map((c) => c.replace(/\n+/g, ' ')).join(' :: ')}`);
        }
        lines.push(']]');
        lines.push('');
        break;
      }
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

const VALID_ASPECT_RATIOS = new Set<ImageAspectRatio>([
  'auto',
  '1:1',
  '4:3',
  '16:9',
  '3:4',
  'custom',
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
    tocPosition?: WikiTocPosition;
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
  tocPosition?: WikiTocPosition;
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
  let tocPosition = fallback.tocPosition;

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
        else if (key === 'typ' && val.trim()) {
          pageType = val.trim();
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
              panelBorderColor: cols[4] || undefined,
              textColor: cols[5] || undefined,
              linkColor: cols[6] || undefined,
              missingLinkColor: cols[7] || undefined,
            };
          } else if (val.toLowerCase() === 'aus' || val.toLowerCase() === 'standard') {
            colorScheme = undefined;
          }
        } else if (key === 'inhaltsverzeichnis' || key === 'toc') {
          const normToc = val.toLowerCase();
          if (normToc === 'top' || normToc === 'oben') tocPosition = 'top';
          else if (normToc === 'sidebar' || normToc === 'seitenleiste') tocPosition = 'sidebar';
          else if (normToc === 'hidden' || normToc === 'aus' || normToc === 'versteckt') tocPosition = 'hidden';
          else if (normToc === 'inline' || normToc === 'text') tocPosition = 'inline';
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

      const headerParts = (blockLines[0] || 'Infobox Charakter').split('|').map((s) => s.trim());
      const templateName = headerParts[0] || 'Infobox Charakter';
      let widthPx: number | undefined;
      const widthPart = headerParts.find((p) => /^breite\s*:/i.test(p));
      if (widthPart) {
        const w = parseInt(widthPart.replace(/^breite\s*:/i, '').trim(), 10);
        if (!Number.isNaN(w) && w >= 220 && w <= 560) widthPx = w;
      }
      let imageDisplayMode: 'crop' | 'fit-frame' | undefined;
      const modePart = headerParts.find((p) => /^bildmodus\s*:/i.test(p));
      if (modePart) {
        const m = modePart.replace(/^bildmodus\s*:/i, '').trim().toLowerCase();
        if (m === 'crop' || m === 'fit-frame') imageDisplayMode = m;
      }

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
        } else if (/^===\s*SPOILER:\s*(.+?)\s*===$/i.test(entry)) {
          const spMatch = entry.match(/^===\s*SPOILER:\s*(.+?)\s*===$/i);
          fields.push({
            id: uid('spoil'),
            key: spMatch ? spMatch[1].trim() : 'Spoiler-Infos',
            value: '',
            isSpoiler: true,
          });
        } else if (/^---\s*(.+?)\s*---$/.test(entry)) {
          const divMatch = entry.match(/^---\s*(.+?)\s*---$/);
          fields.push({
            id: uid('div'),
            key: divMatch ? divMatch[1].trim() : 'Bereich',
            value: '',
            isDivider: true,
          });
        } else {
          const cIdx = entry.indexOf(':');
          if (cIdx > 0) {
            fields.push({
              id: uid('fld'),
              key: entry.slice(0, cIdx).trim(),
              value: entry.slice(cIdx + 1).trim().replace(/\\n/g, '\n'),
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
        widthPx,
        imageDisplayMode,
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
      const formatPart = headerParts.find((p) => /^format\s*:/i.test(p));
      const rawFormat = formatPart
        ? formatPart.replace(/^format\s*:/i, '').trim().toLowerCase()
        : '';
      const gridFormat: GalleryGridFormat | undefined =
        rawFormat === 'box' || rawFormat === 'boxen' || rawFormat === '1:1'
          ? 'box'
          : rawFormat === 'wide' || rawFormat === 'breit' || rawFormat === '16:9'
          ? 'wide'
          : rawFormat === 'full' || rawFormat === 'komplett' || rawFormat === 'auto'
          ? 'full'
          : rawFormat === 'portrait' || rawFormat === 'hochkant' || rawFormat === '3:4'
          ? 'portrait'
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
        ...(gridFormat ? { gridFormat } : {}),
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

    // Multi-line Timeline block: [[chronik: Titel | layout: vertical|alternating|compact \n Jahr :: Titel :: Detail :: link :: #color :: imageUrl :: imageCaption \n ]]
    if (/^\[\[chronik:/i.test(trimmed)) {
      flushParagraph();
      const headerRaw = trimmed
        .replace(/^\[\[chronik:/i, '')
        .replace(/\]\]$/, '')
        .trim();
      const headerSegs = headerRaw.split('|').map((s) => s.trim());
      const tlTitle = headerSegs[0] || '';
      const layoutSeg = headerSegs.find((s) => /^layout\s*:/i.test(s));
      const layout: 'vertical' | 'alternating' | 'compact' =
        layoutSeg && /compact/i.test(layoutSeg)
          ? 'compact'
          : layoutSeg && /alternating/i.test(layoutSeg)
          ? 'alternating'
          : 'vertical';

      const entries: TimelineEntry[] = [];
      if (!trimmed.endsWith(']]')) {
        i += 1;
        while (i < rawLines.length) {
          const inner = rawLines[i].trim();
          if (inner === ']]' || inner.endsWith(']]')) {
            break;
          }
          if (inner.includes('::')) {
            const parts = inner.split('::').map((s) => s.trim());
            const [era, eTitle, detailRaw, slg, acc, imgUrl, imgCap] = parts;
            entries.push({
              id: uid('tl'),
              era: era || 'Ära',
              title: eTitle || 'Ereignis',
              detail: (detailRaw || '').replace(/\s*\\n\s*/g, '\n'),
              linkSlug: slg && !slg.startsWith('#') ? slugifyTitle(slg) : undefined,
              accentColor:
                acc && acc.startsWith('#')
                  ? acc
                  : slg && slg.startsWith('#')
                  ? slg
                  : undefined,
              imageUrl: imgUrl || undefined,
              imageCaption: imgCap || undefined,
            });
          }
          i += 1;
        }
      }
      blocks.push({
        id: uid('timeline'),
        type: 'timeline',
        title: tlTitle || undefined,
        layout,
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
              body: (rest.join(' :: ') || '').replace(/\\n/g, '\n'),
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

    // Multi-line Custom Lore Graph block: [[graph: Titel | hoehe: 420 \n knoten: ... \n verbindung: ... \n ]]
    if (/^\[\[graph:/i.test(trimmed)) {
      flushParagraph();
      const headerRaw = trimmed
        .replace(/^\[\[graph:/i, '')
        .replace(/\]\]$/, '')
        .trim();
      const headerParts = headerRaw.split('|').map((s) => s.trim());
      const graphTitle = headerParts[0] || undefined;
      let heightPx: number | undefined;
      const heightSeg = headerParts.find((p) => /^hoehe\s*:/i.test(p));
      if (heightSeg) {
        const h = parseInt(heightSeg.replace(/^hoehe\s*:/i, '').trim(), 10);
        if (!Number.isNaN(h) && h >= 260 && h <= 800) heightPx = h;
      }

      const nodes: CustomGraphNode[] = [];
      const edges: CustomGraphEdge[] = [];
      if (!trimmed.endsWith(']]')) {
        i += 1;
        while (i < rawLines.length) {
          const inner = rawLines[i].trim();
          if (inner === ']]' || inner.endsWith(']]')) {
            break;
          }
          if (/^knoten\s*:/i.test(inner)) {
            const rest = inner.replace(/^knoten\s*:/i, '').trim();
            const [id, lbl, col, slg] = rest.split('::').map((s) => s.trim());
            if (id && lbl) {
              nodes.push({
                id,
                label: lbl,
                color: col || '#4AB91E',
                linkSlug: slg || undefined,
              });
            }
          } else if (/^verbindung\s*:/i.test(inner)) {
            const rest = inner.replace(/^verbindung\s*:/i, '').trim();
            const arrowIdx = rest.indexOf('->');
            if (arrowIdx > 0) {
              const sourceId = rest.slice(0, arrowIdx).trim();
              const rhs = rest.slice(arrowIdx + 2).trim();
              const segs = rhs.split('::').map((s) => s.trim());
              const targetId = segs[0] || '';
              const label = segs[1] || '';
              const opt1 = segs[2];
              const opt2 = segs[3];
              const dashed = opt1 === 'dashed' || opt2 === 'dashed';
              const color = opt1 && opt1 !== 'dashed' ? opt1 : undefined;
              if (sourceId && targetId) {
                edges.push({
                  id: uid('ge'),
                  sourceId,
                  targetId,
                  label,
                  color,
                  dashed: dashed || undefined,
                });
              }
            }
          }
          i += 1;
        }
      }
      blocks.push({
        id: uid('graph'),
        type: 'lore_graph',
        title: graphTitle,
        heightPx,
        nodes,
        edges,
      });
      i += 1;
      continue;
    }

    // Multi-line Table block: [[tabelle: Titel | scale: sm|md|lg | breite: compact|normal|wide|full | prozent: 80 \n kopf: A :: B \n zeile: 1 :: 2 \n ]]
    if (/^\[\[tabelle:/i.test(trimmed)) {
      flushParagraph();
      const headerRaw = trimmed
        .replace(/^\[\[tabelle:/i, '')
        .replace(/\]\]$/, '')
        .trim();
      const headerParts = headerRaw ? headerRaw.split('|').map((s) => s.trim()) : [];
      let tableTitle: string | undefined;
      let caption: string | undefined;
      let scale: TableBlockScale = 'md';
      let widthMode: TableBlockWidth = 'full';
      let widthPercent: number | undefined;
      let align: 'left' | 'center' | 'right' = 'center';
      let hasHeaderRow = true;
      let highlightFirstCol = false;
      let striped = true;
      let bordered = true;
      let colAligns: TableCellAlign[] | undefined;

      for (let p = 0; p < headerParts.length; p += 1) {
        const seg = headerParts[p];
        if (!seg) continue;
        const cIdx = seg.indexOf(':');
        if (cIdx < 0) {
          if (p === 0) tableTitle = seg;
          continue;
        }
        const k = seg.slice(0, cIdx).trim().toLowerCase();
        const v = seg.slice(cIdx + 1).trim();
        if (k === 'scale' || k === 'skalierung') {
          if (v === 'sm' || v === 'md' || v === 'lg') scale = v;
        } else if (k === 'breite' || k === 'width') {
          if (v === 'auto' || v === 'compact' || v === 'normal' || v === 'wide' || v === 'full') {
            widthMode = v;
          }
        } else if (k === 'prozent' || k === 'percent') {
          const pct = parseInt(v, 10);
          if (!Number.isNaN(pct) && pct >= 35 && pct <= 100) widthPercent = pct;
        } else if (k === 'ausrichtung' || k === 'align') {
          if (v === 'left' || v === 'center' || v === 'right') align = v;
        } else if (k === 'kopfzeile') {
          hasHeaderRow = v !== 'aus' && v !== 'false' && v !== 'nein';
        } else if (k === 'spalte1') {
          highlightFirstCol = v === 'ein' || v === 'true' || v === 'ja';
        } else if (k === 'zebra') {
          striped = v !== 'aus' && v !== 'false' && v !== 'nein';
        } else if (k === 'rahmen') {
          bordered = v !== 'aus' && v !== 'false' && v !== 'nein';
        } else if (k === 'spalten') {
          colAligns = v
            .split(',')
            .map((s) => s.trim())
            .filter((s): s is TableCellAlign => s === 'left' || s === 'center' || s === 'right');
        } else if (k === 'untertitel' || k === 'caption') {
          caption = v;
        } else if (p === 0) {
          tableTitle = seg;
        }
      }

      let headers: string[] = [];
      const rows: string[][] = [];
      if (!trimmed.endsWith(']]')) {
        i += 1;
        while (i < rawLines.length) {
          const inner = rawLines[i].trim();
          if (inner === ']]' || inner.endsWith(']]')) {
            break;
          }
          if (/^kopf\s*:/i.test(inner)) {
            const rest = inner.replace(/^kopf\s*:/i, '').trim();
            headers = rest.split('::').map((s) => s.trim());
          } else if (/^zeile\s*:/i.test(inner)) {
            const rest = inner.replace(/^zeile\s*:/i, '').trim();
            rows.push(rest.split('::').map((s) => s.trim()));
          } else if (inner.includes('::')) {
            const cells = inner.split('::').map((s) => s.trim());
            if (headers.length === 0) {
              headers = cells;
            } else {
              rows.push(cells);
            }
          }
          i += 1;
        }
      }

      const colCount = Math.max(
        1,
        headers.length,
        ...rows.map((r) => r.length)
      );
      if (headers.length === 0) {
        headers = Array.from({ length: colCount }, (_, idx) => `Spalte ${idx + 1}`);
      } else {
        while (headers.length < colCount) headers.push(`Spalte ${headers.length + 1}`);
      }
      const normalizedRows =
        rows.length > 0
          ? rows.map((r) => {
              const copy = [...r];
              while (copy.length < colCount) copy.push('');
              return copy.slice(0, colCount);
            })
          : [Array.from({ length: colCount }, () => '')];

      blocks.push({
        id: uid('tbl'),
        type: 'table',
        title: tableTitle,
        caption,
        headers,
        rows: normalizedRows,
        hasHeaderRow,
        highlightFirstCol: highlightFirstCol || undefined,
        striped,
        bordered,
        scale,
        widthMode,
        widthPercent,
        align,
        colAligns,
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
        let fitMode: ImageFitMode | undefined;
        let noBackground = false;
        let hideCaption = false;
        let aspectRatio: ImageAspectRatio | undefined;
        let customHeightPx: number | undefined;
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
          } else if (k === 'darstellung' || k === 'fit') {
            if (v === 'cover' || v === 'contain') fitMode = v;
          } else if (k === 'ohne-hintergrund' || k === 'nobg') {
            noBackground = v === 'ein' || v === 'true' || v === 'ja';
          } else if (k === 'bildname-aus' || k === 'hidecaption') {
            hideCaption = v === 'ein' || v === 'true' || v === 'ja';
          } else if (k === 'format' || k === 'aspect') {
            if (VALID_ASPECT_RATIOS.has(v as ImageAspectRatio)) {
              aspectRatio = v as ImageAspectRatio;
            }
          } else if (k === 'hoehe' || k === 'height') {
            const hNum = parseInt(v, 10);
            if (!Number.isNaN(hNum) && hNum >= 120 && hNum <= 900) {
              customHeightPx = hNum;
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
          fitMode,
          noBackground: noBackground || undefined,
          hideCaption: hideCaption || undefined,
          aspectRatio,
          customHeightPx,
        });
        i += 1;
        continue;
      }

      if (tag === 'video') {
        flushParagraph();
        const parts = body.split('|').map((s) => s.trim());
        const url = parts[0] || '';
        let titleVal: string | undefined;
        let caption: string | undefined;
        let align: 'left' | 'right' | 'center' | 'wide' = 'center';
        let widthPx: number | undefined;
        let posterUrl: string | undefined;
        let loop = false;
        let muted = false;
        let autoplay = false;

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
          } else if (k === 'breite' || k === 'width') {
            const num = parseInt(v, 10);
            if (!Number.isNaN(num) && num >= 180 && num <= 1200) widthPx = num;
          } else if (k === 'titel' || k === 'title') {
            titleVal = v;
          } else if (k === 'beschreibung' || k === 'caption') {
            caption = v;
          } else if (k === 'poster') {
            posterUrl = v;
          } else if (k === 'loop') {
            loop = v === 'ein' || v === 'true' || v === 'ja';
          } else if (k === 'muted') {
            muted = v === 'ein' || v === 'true' || v === 'ja';
          } else if (k === 'autoplay') {
            autoplay = v === 'ein' || v === 'true' || v === 'ja';
          }
        }

        blocks.push({
          id: uid('vid'),
          type: 'video',
          url,
          title: titleVal,
          caption,
          align,
          widthPx,
          posterUrl,
          loop: loop || undefined,
          muted: muted || undefined,
          autoplay: autoplay || undefined,
        });
        i += 1;
        continue;
      }

      if (tag === 'audio') {
        flushParagraph();
        const parts = body.split('|').map((s) => s.trim());
        const url = parts[0] || '';
        let titleVal: string | undefined;
        let artistVal: string | undefined;
        let caption: string | undefined;
        let align: 'left' | 'right' | 'center' | 'wide' = 'center';
        let widthPx: number | undefined;
        let loop = false;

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
          } else if (k === 'breite' || k === 'width') {
            const num = parseInt(v, 10);
            if (!Number.isNaN(num) && num >= 180 && num <= 1200) widthPx = num;
          } else if (k === 'titel' || k === 'title') {
            titleVal = v;
          } else if (k === 'interpret' || k === 'artist') {
            artistVal = v;
          } else if (k === 'beschreibung' || k === 'caption') {
            caption = v;
          } else if (k === 'loop') {
            loop = v === 'ein' || v === 'true' || v === 'ja';
          }
        }

        blocks.push({
          id: uid('aud'),
          type: 'audio',
          url,
          title: titleVal,
          artist: artistVal,
          caption,
          align,
          widthPx,
          loop: loop || undefined,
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
        const segs = body.split('|').map((s) => s.trim());
        const boxTitle = segs[0];
        let collapsedByDefault: boolean | undefined;
        const textSegs: string[] = [];
        for (let sIdx = 1; sIdx < segs.length; sIdx++) {
          const seg = segs[sIdx];
          if (/^zugeklappt\s*:/i.test(seg)) {
            const val = seg.replace(/^zugeklappt\s*:/i, '').trim().toLowerCase();
            collapsedByDefault = val === 'ja' || val === 'true' || val === 'ein';
          } else {
            textSegs.push(seg);
          }
        }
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
          text: textSegs.join(' | ').replace(/\\n/g, '\n') || '',
          collapsedByDefault:
            collapsedByDefault !== undefined
              ? collapsedByDefault
              : kind === 'summary'
              ? true
              : undefined,
        });
        i += 1;
        continue;
      }
    }

    // Headings # .. ####
    if (trimmed.startsWith('#### ')) {
      flushParagraph();
      blocks.push({
        id: uid('h'),
        type: 'heading',
        level: 4,
        text: trimmed.slice(5).trim(),
      });
      i += 1;
      continue;
    }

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

    if (trimmed.startsWith('# ')) {
      flushParagraph();
      blocks.push({
        id: uid('h'),
        type: 'heading',
        level: 1,
        text: trimmed.slice(2).trim(),
      });
      i += 1;
      continue;
    }

    // Quotes >
    if (trimmed.startsWith('> ')) {
      flushParagraph();
      const rawQuote = trimmed.slice(2).trim();
      const sepMatch = rawQuote.match(/^(.*?)\s+(?:\u2014|--|\|)\s+([^\u2014|]+)$/);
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
    tocPosition,
    blocks,
  };
}
