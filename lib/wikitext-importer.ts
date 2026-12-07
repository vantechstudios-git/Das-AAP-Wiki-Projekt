import {
  GalleryItem,
  InfoboxField,
  InfoboxTab,
  WikiBlock,
  WikiPageType,
} from '@/types/wiki';
import { slugifyTitle } from '@/lib/slug';

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function resolveSafeInlineColor(input: string): string | null {
  const clean = input.trim().toLowerCase();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(clean)) return clean;
  if (/^(red|green|blue|gold|amber|cyan|purple|pink|orange|lime|emerald|crimson|yellow|gray|grey|silver)$/.test(clean)) {
    const map: Record<string, string> = {
      red: '#C4170A',
      crimson: '#E11D48',
      green: '#4AB91E',
      lime: '#5CD62E',
      emerald: '#10B981',
      blue: '#38BDF8',
      cyan: '#06B6D4',
      gold: '#F59E0B',
      amber: '#D97706',
      yellow: '#FBBF24',
      purple: '#A855F7',
      pink: '#EC4899',
      orange: '#F97316',
      gray: '#9CA3AF',
      grey: '#9CA3AF',
      silver: '#CBD5E1',
    };
    return map[clean] || null;
  }
  return null;
}

function cleanHtmlAndInlineMarkup(
  raw: string,
  options?: { preserveColorSpans?: boolean }
): string {
  let out = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?nowiki>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, '\n');

  if (options?.preserveColorSpans) {
    out = out.replace(
      /<span[^>]*style\s*=\s*["'][^"']*color\s*:\s*([^;"']+)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi,
      (_, colorVal: string, inner: string) => {
        const lowerColor = colorVal.trim().toLowerCase();
        if (lowerColor === 'white' || lowerColor === '#fff' || lowerColor === '#ffffff') {
          return inner;
        }
        const safe = resolveSafeInlineColor(colorVal);
        if (safe) {
          return `{{farbe:${safe}|${inner}}}`;
        }
        return inner;
      }
    );
  }

  out = out
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/'''''([^']+)'''''/g, '**$1**')
    .replace(/'''([^']+)'''/g, '**$1**')
    .replace(/''([^']+)''/g, '*$1*');

  return out;
}

function normalizeInlineSyntax(text: string): string {
  return cleanHtmlAndInlineMarkup(text, { preserveColorSpans: true })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeMultilineFieldValue(text: string): string {
  const cleaned = cleanHtmlAndInlineMarkup(text, { preserveColorSpans: true });
  return cleaned
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/^\n+|\n+$/g, '')
    .trim();
}

function stripFilePrefix(raw: string): string {
  return raw
    .replace(/^\[\[/, '')
    .replace(/\]\]$/, '')
    .replace(/^(?:Datei|File|Bild|Image):/i, '')
    .trim();
}

function mapMediaFilenameToFallback(filenameOrUrl: string): string {
  const cleanRef = stripFilePrefix(filenameOrUrl).split('|')[0]?.trim() || '';
  if (
    cleanRef.startsWith('/temp/') ||
    cleanRef.startsWith('/uploads/') ||
    cleanRef.startsWith('/images/') ||
    /^https?:\/\//i.test(cleanRef)
  ) {
    return cleanRef;
  }

  const lower = cleanRef.toLowerCase();
  if (lower.includes('rodriguezgadw') || lower.includes('reada') || lower.includes('haupt')) {
    return '/temp/temp-rodriguez-haupt.svg';
  }
  if (lower.includes('rodriguez') || lower.includes('ura')) {
    return '/temp/temp-rodriguez-ura.svg';
  }
  if (lower.includes('anderson')) {
    return '/temp/temp-anderson.svg';
  }
  if (lower.includes('flexer')) {
    return '/temp/temp-der-flexer.svg';
  }
  if (lower.includes('jason')) {
    return '/temp/temp-jason-black.svg';
  }
  if (lower.includes('falling')) {
    return '/temp/temp-falling-worlds.svg';
  }
  if (lower.includes('overload')) {
    return '/temp/temp-overload.svg';
  }
  if (lower.includes('raceway')) {
    return '/temp/temp-raceways.svg';
  }
  if (lower.includes('schwitzer')) {
    return '/temp/temp-schwitzerreich.svg';
  }
  if (lower.includes('bad') || lower.includes('voslau') || lower.includes('map') || lower.includes('karte')) {
    return '/temp/temp-bad-voslau-map.svg';
  }
  return '/temp/temp-aap-hero.svg';
}

function splitTopLevelPipes(raw: string): string[] {
  const parts: string[] = [];
  let current = '';
  let bracketDepth = 0;
  let braceDepth = 0;
  let inTabber = false;

  for (let i = 0; i < raw.length; i++) {
    const slice = raw.slice(i).toLowerCase();
    if (slice.startsWith('<tabber>')) inTabber = true;
    if (slice.startsWith('</tabber>')) inTabber = false;

    if (raw[i] === '[' && raw[i + 1] === '[') {
      bracketDepth++;
      current += '[[';
      i++;
      continue;
    }
    if (raw[i] === ']' && raw[i + 1] === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      current += ']]';
      i++;
      continue;
    }
    if (raw[i] === '{' && raw[i + 1] === '{') {
      braceDepth++;
      current += '{{';
      i++;
      continue;
    }
    if (raw[i] === '}' && raw[i + 1] === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      current += '}}';
      i++;
      continue;
    }

    if (raw[i] === '|' && bracketDepth === 0 && braceDepth === 0 && !inTabber) {
      parts.push(current);
      current = '';
    } else {
      current += raw[i];
    }
  }
  if (current) parts.push(current);
  return parts;
}

function parseTabber(rawValue: string): InfoboxTab[] {
  const inner = rawValue
    .replace(/<tabber>/i, '')
    .replace(/<\/tabber>/i, '')
    .trim();
  const segments = inner.split('|-|');
  const tabs: InfoboxTab[] = [];
  for (const seg of segments) {
    const trimmed = seg.trim();
    if (!trimmed) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex < 0) continue;
    const label = trimmed.slice(0, eqIndex).trim();
    const rhs = trimmed.slice(eqIndex + 1).trim();
    if (!rhs) continue;
    const fileMatch = rhs.match(/\[\[(?:Datei|File|Bild|Image):([^\]|]+)/i);
    const filename = stripFilePrefix(fileMatch ? fileMatch[1].trim() : rhs);
    if (!filename) continue;
    tabs.push({
      id: uid('tab'),
      label: label || 'Standard',
      imageUrl: mapMediaFilenameToFallback(filename),
      caption: filename,
    });
  }
  return tabs;
}

function parseInfobox(rawTemplate: string): WikiBlock {
  const stripped = rawTemplate.slice(2, -2).trim();
  const parts = splitTopLevelPipes(stripped);

  const templateName = (parts[0] || 'Infobox').replace(/_/g, ' ').trim();
  let title = 'Infobox';
  const tabs: InfoboxTab[] = [];
  const fields: InfoboxField[] = [];
  let pendingImage = '';
  let pendingCaption = '';

  for (let i = 1; i < parts.length; i++) {
    const param = parts[i].trim();
    if (!param) continue;
    const eqIdx = param.indexOf('=');
    if (eqIdx < 0) continue;
    const key = param.slice(0, eqIdx).trim();
    const val = param.slice(eqIdx + 1).trim();
    if (!key || !val) continue;

    const lowerKey = key.toLowerCase();
    if (lowerKey === 'name' || lowerKey === 'titel' || lowerKey === 'title') {
      title = normalizeInlineSyntax(val).replace(/\*\*/g, '') || title;
    } else if (lowerKey === 'bild' || lowerKey === 'image') {
      if (val.toLowerCase().includes('<tabber>')) {
        tabs.push(...parseTabber(val));
      } else {
        pendingImage = val;
      }
    } else if (lowerKey === 'bildunterschrift' || lowerKey === 'caption') {
      pendingCaption = normalizeInlineSyntax(val);
    } else {
      fields.push({
        id: uid('field'),
        key,
        value: normalizeMultilineFieldValue(val),
      });
    }
  }

  if (pendingImage && tabs.length === 0) {
    const cleanFilename = stripFilePrefix(pendingImage);
    tabs.push({
      id: uid('tab'),
      label: 'Standard',
      imageUrl: mapMediaFilenameToFallback(cleanFilename),
      caption: pendingCaption || cleanFilename,
    });
  }

  return {
    id: uid('infobox'),
    type: 'infobox',
    templateName,
    title,
    tabs,
    fields,
  };
}

function findMatchingClosingDiv(source: string, openTagEndIdx: number): number {
  let depth = 1;
  let pos = openTagEndIdx;
  const tagRegex = /<\/?div\b[^>]*>/gi;
  tagRegex.lastIndex = pos;

  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(source)) !== null) {
    const token = match[0].toLowerCase();
    if (token.startsWith('</div')) {
      depth--;
      if (depth === 0) {
        return match.index + match[0].length;
      }
    } else if (!token.endsWith('/>')) {
      depth++;
    }
  }
  return -1;
}

function parseCollapsibleSummaryDiv(rawDivHtml: string): WikiBlock | null {
  const openTagMatch = rawDivHtml.match(/^<div\b([^>]*)>/i);
  const attrs = openTagMatch ? openTagMatch[1] : '';
  const expandTextMatch = attrs.match(/data-expandtext\s*=\s*["']([^"']+)["']/i);
  const isCollapsed = /mw-collapsed/i.test(attrs) || !/mw-collapsible/i.test(attrs);

  let rawTitle = expandTextMatch
    ? expandTextMatch[1].replace(/\s*(?:anzeigen|einblenden|show)\s*$/i, '').trim()
    : 'Zusammenfassung';

  // Strip outer <div ...> and trailing </div>
  const innerHtml = rawDivHtml
    .replace(/^<div\b[^>]*>/i, '')
    .replace(/<\/div>\s*$/i, '')
    .trim();

  // Convert nested wiki headings inside summary boxes into RichBoxContent markdown (#..####)
  let converted = innerHtml
    .replace(/^====\s*(.+?)\s*====$/gm, (_, h: string) => `#### ${h.replace(/'''/g, '').trim()}`)
    .replace(/^===\s*(.+?)\s*===$/gm, (_, h: string) => `### ${h.replace(/'''/g, '').trim()}`)
    .replace(/^==\s*(.+?)\s*==$/gm, (_, h: string) => `## ${h.replace(/'''/g, '').trim()}`)
    .replace(/^\*+\s+(.+)$/gm, '- $1');

  converted = cleanHtmlAndInlineMarkup(converted, { preserveColorSpans: true })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!converted) return null;

  // Extract explicit leading "**Zusammenfassung:**" or "Zusammenfassung:" prefix
  const leadSummaryMatch = converted.match(/^\*\*(Zusammenfassung|Summary)\s*:\*\*\s*/i);
  if (leadSummaryMatch) {
    rawTitle = leadSummaryMatch[1];
    converted = converted.slice(leadSummaryMatch[0].length).trim();
  } else {
    const plainLead = converted.match(/^(Zusammenfassung|Summary)\s*:\s*/i);
    if (plainLead) {
      rawTitle = plainLead[1];
      converted = converted.slice(plainLead[0].length).trim();
    }
  }

  return {
    id: uid('callout'),
    type: 'callout',
    kind: 'summary',
    title: rawTitle || 'Zusammenfassung',
    text: converted,
    collapsedByDefault: isCollapsed || true,
  };
}

function parseInlineFileDirective(line: string): WikiBlock | null {
  const fileMatch = line.match(/^\[\[(?:Datei|File|Bild|Image):([\s\S]+)\]\]$/i);
  if (!fileMatch) return null;

  const segments = splitTopLevelPipes(fileMatch[1]);
  const filename = (segments[0] || '').trim();
  if (!filename) return null;

  let align: 'left' | 'right' | 'center' | 'wide' = 'center';
  let widthPx: number | undefined;
  let noBackground = false;
  const captionParts: string[] = [];

  for (let i = 1; i < segments.length; i++) {
    const seg = segments[i].trim();
    if (!seg) continue;
    const lower = seg.toLowerCase();

    if (lower === 'links' || lower === 'left') {
      align = 'left';
      continue;
    }
    if (lower === 'rechts' || lower === 'right') {
      align = 'right';
      continue;
    }
    if (lower === 'zentriert' || lower === 'center') {
      align = 'center';
      continue;
    }
    if (lower === 'mini' || lower === 'thumb' || lower === 'thumbnail' || lower === 'rand' || lower === 'border') {
      continue;
    }
    if (lower === 'ohne' || lower === 'none' || lower === 'frameless' || lower === 'rahmenlos') {
      noBackground = true;
      continue;
    }
    const pxMatch = lower.match(/^(\d+)(?:x\d+)?px$/);
    if (pxMatch) {
      const parsedW = parseInt(pxMatch[1], 10);
      if (!Number.isNaN(parsedW)) {
        widthPx = Math.max(120, Math.min(900, parsedW));
      }
      continue;
    }
    if (/^(?:upright|hochkant|alt=)/i.test(lower)) {
      if (lower.startsWith('alt=')) {
        captionParts.push(normalizeInlineSyntax(seg.slice(4)));
      }
      continue;
    }

    captionParts.push(normalizeInlineSyntax(seg));
  }

  const captionText = captionParts.join(' | ').trim() || stripFilePrefix(filename);
  const url = mapMediaFilenameToFallback(filename);

  return {
    id: uid('img'),
    type: 'image',
    url,
    alt: captionText || filename,
    caption: captionText || undefined,
    align,
    widthPx,
    wrapText: align === 'left' || align === 'right',
    fitMode: 'contain',
    noBackground: noBackground || undefined,
  };
}

export interface ImportedWikitextResult {
  title?: string;
  subtitle?: string;
  summary?: string;
  pageType: WikiPageType;
  categories: string[];
  blocks: WikiBlock[];
}

export function importFandomWikitext(raw: string): ImportedWikitextResult {
  const blocks: WikiBlock[] = [];
  const categories: string[] = [];
  let inferredTitle: string | undefined;
  let inferredSubtitle: string | undefined;
  let inferredSummary: string | undefined;

  // Normalize line endings, strip comments & MediaWiki magic words, extract categories
  let cleaned = raw
    .replace(/\r\n/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/__(?:TOC|NOTOC|FORCETOC|NOEDITSECTION)__/gi, '');

  cleaned = cleaned.replace(/\[\[(?:Kategorie|Category):([^\]]+)\]\]/gi, (_, cat: string) => {
    const c = cat.split('|')[0].trim();
    if (c && !c.includes('{{') && !categories.includes(c)) {
      categories.push(c);
    }
    return '';
  });

  // Extract explicit {{Zusammenfassung|...}} or {{Summary|...}}
  cleaned = cleaned.replace(/\{\{(?:Zusammenfassung|Summary)\s*\|\s*([^}]+)\}\}/gi, (_, sum: string) => {
    if (!inferredSummary) {
      inferredSummary = normalizeInlineSyntax(sum);
    }
    return '';
  });

  // Extract explicit {{Untertitel|...}} or {{Subtitle|...}}
  cleaned = cleaned.replace(/\{\{(?:Untertitel|Subtitle)\s*\|\s*([^}]+)\}\}/gi, (_, sub: string) => {
    if (!inferredSubtitle) {
      inferredSubtitle = normalizeInlineSyntax(sub).replace(/\n+/g, ' ');
    }
    return '';
  });

  // Extract top-level blocks: {{Infobox/Zitat/Notiz}}, <gallery>, <div class="mw-collapsible...">
  const tokens: {
    type: 'infobox' | 'gallery' | 'quote' | 'callout' | 'collapsible_summary' | 'text';
    content: string;
  }[] = [];
  let cursor = 0;

  while (cursor < cleaned.length) {
    const nextTemplate = cleaned.indexOf('{{', cursor);
    const nextGallery = cleaned.toLowerCase().indexOf('<gallery', cursor);

    // Find next <div ... mw-collapsible ...>
    const tail = cleaned.slice(cursor);
    const collapsibleMatch = tail.match(/<div\b[^>]*class\s*=\s*["'][^"']*mw-collapsible[^"']*["'][^>]*>/i);
    const nextCollapsible =
      collapsibleMatch && collapsibleMatch.index !== undefined
        ? cursor + collapsibleMatch.index
        : -1;

    const candidates: { kind: 'template' | 'gallery' | 'collapsible'; idx: number }[] = [];
    if (nextTemplate !== -1) candidates.push({ kind: 'template', idx: nextTemplate });
    if (nextGallery !== -1) candidates.push({ kind: 'gallery', idx: nextGallery });
    if (nextCollapsible !== -1) candidates.push({ kind: 'collapsible', idx: nextCollapsible });

    if (candidates.length === 0) {
      tokens.push({ type: 'text', content: cleaned.slice(cursor) });
      break;
    }

    candidates.sort((a, b) => a.idx - b.idx);
    const earliest = candidates[0];

    if (earliest.idx > cursor) {
      tokens.push({ type: 'text', content: cleaned.slice(cursor, earliest.idx) });
    }

    if (earliest.kind === 'template') {
      let depth = 0;
      let end = earliest.idx;
      while (end < cleaned.length) {
        if (cleaned[end] === '{' && cleaned[end + 1] === '{') {
          depth++;
          end += 2;
        } else if (cleaned[end] === '}' && cleaned[end + 1] === '}') {
          depth--;
          end += 2;
          if (depth === 0) break;
        } else {
          end++;
        }
      }
      const tpl = cleaned.slice(earliest.idx, end);
      const lower = tpl.toLowerCase();
      if (lower.includes('infobox')) {
        tokens.push({ type: 'infobox', content: tpl });
      } else if (lower.startsWith('{{zitat') || lower.startsWith('{{quote')) {
        tokens.push({ type: 'quote', content: tpl });
      } else if (
        lower.startsWith('{{hinweis') ||
        lower.startsWith('{{notiz') ||
        lower.startsWith('{{callout')
      ) {
        tokens.push({ type: 'callout', content: tpl });
      } else if (lower.includes('einführung')) {
        // Skip marker template
      } else {
        tokens.push({ type: 'text', content: tpl });
      }
      cursor = end;
      continue;
    }

    if (earliest.kind === 'gallery') {
      const closeTag = cleaned.toLowerCase().indexOf('</gallery>', earliest.idx);
      if (closeTag === -1) {
        tokens.push({ type: 'text', content: cleaned.slice(earliest.idx) });
        break;
      }
      tokens.push({
        type: 'gallery',
        content: cleaned.slice(earliest.idx, closeTag + '</gallery>'.length),
      });
      cursor = closeTag + '</gallery>'.length;
      continue;
    }

    // earliest.kind === 'collapsible'
    const tagEnd = cleaned.indexOf('>', earliest.idx);
    if (tagEnd === -1) {
      tokens.push({ type: 'text', content: cleaned.slice(earliest.idx) });
      break;
    }
    const closeEnd = findMatchingClosingDiv(cleaned, tagEnd + 1);
    if (closeEnd === -1) {
      tokens.push({ type: 'text', content: cleaned.slice(earliest.idx) });
      break;
    }
    tokens.push({
      type: 'collapsible_summary',
      content: cleaned.slice(earliest.idx, closeEnd),
    });
    cursor = closeEnd;
  }

  for (const token of tokens) {
    if (token.type === 'infobox') {
      const box = parseInfobox(token.content);
      if (!inferredTitle && box.type === 'infobox' && box.title !== 'Infobox') {
        inferredTitle = box.title;
      }
      if (box.type === 'infobox' && !inferredSubtitle) {
        const aliasFld = box.fields.find((f) =>
          /alias|spitzname|auch\s*bekannt\s*als|bezeichnung|titel/i.test(f.key)
        );
        if (aliasFld && aliasFld.value) {
          inferredSubtitle = aliasFld.value
            .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
            .replace(/\[\[|\]\]/g, '')
            .replace(/\s*\n+\s*/g, ' ')
            .trim();
        }
      }
      blocks.push(box);
      continue;
    }

    if (token.type === 'collapsible_summary') {
      const calloutBlock = parseCollapsibleSummaryDiv(token.content);
      if (calloutBlock && calloutBlock.type === 'callout') {
        if (!inferredSummary && calloutBlock.text) {
          inferredSummary = calloutBlock.text
            .replace(/\*\*|\*/g, '')
            .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
            .replace(/\[\[|\]\]/g, '')
            .replace(/\n+/g, ' ')
            .slice(0, 260)
            .trim();
        }
        blocks.push(calloutBlock);
      }
      continue;
    }

    if (token.type === 'quote') {
      const stripped = token.content.slice(2, -2).trim();
      const parts = splitTopLevelPipes(stripped).slice(1).map((s) => s.trim());
      const quoteText = parts[0] || '';
      const attribution = parts[1] || undefined;
      if (quoteText) {
        blocks.push({
          id: uid('quote'),
          type: 'quote',
          text: normalizeInlineSyntax(quoteText),
          attribution: attribution ? normalizeInlineSyntax(attribution) : undefined,
        });
      }
      continue;
    }

    if (token.type === 'callout') {
      const stripped = token.content.slice(2, -2).trim();
      const parts = splitTopLevelPipes(stripped).slice(1).map((s) => s.trim());
      const calloutTitle = parts.length > 1 ? parts[0] : 'Kanon-Hinweis';
      const calloutText = parts.length > 1 ? parts[1] : parts[0] || '';
      if (calloutText) {
        blocks.push({
          id: uid('callout'),
          type: 'callout',
          kind: 'note',
          title: normalizeInlineSyntax(calloutTitle).replace(/\*\*/g, ''),
          text: normalizeInlineSyntax(calloutText),
        });
      }
      continue;
    }

    if (token.type === 'gallery') {
      const isSlideshow = /type\s*=\s*["']?slideshow/i.test(token.content);
      const isRing = /type\s*=\s*["']?rotation|type\s*=\s*["']?ring/i.test(token.content);
      const inner = token.content
        .replace(/<gallery[^>]*>/i, '')
        .replace(/<\/gallery>/i, '')
        .trim();
      const lines = inner.split('\n').map((l) => l.trim()).filter(Boolean);
      const items: GalleryItem[] = lines.map((line) => {
        const cleanLine = line.replace(/<\/?nowiki>/gi, '');
        const pipeIdx = cleanLine.indexOf('|');
        const filePart = stripFilePrefix(pipeIdx >= 0 ? cleanLine.slice(0, pipeIdx) : cleanLine);
        const labelPart = pipeIdx >= 0 ? cleanLine.slice(pipeIdx + 1).trim() : filePart;
        const linkMatch = labelPart.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
        return {
          id: uid('gal'),
          url: mapMediaFilenameToFallback(filePart),
          label: linkMatch
            ? (linkMatch[2] || linkMatch[1]).trim()
            : normalizeInlineSyntax(labelPart) || filePart,
          linkSlug: linkMatch ? slugifyTitle(linkMatch[1]) : undefined,
          caption: filePart,
        };
      });
      if (items.length > 0) {
        blocks.push({
          id: uid('gallery'),
          type: 'gallery',
          mode: isRing ? 'ring' : isSlideshow ? 'slideshow' : 'grid',
          items,
        });
      }
      continue;
    }

    // Process plain text lines
    const lines = token.content.split('\n');
    let listBuffer: string[] = [];
    let listOrdered = false;
    let seenFirstHeading = false;

    const flushList = () => {
      if (listBuffer.length > 0) {
        blocks.push({
          id: uid('list'),
          type: 'list',
          ordered: listOrdered,
          items: listBuffer.map(normalizeInlineSyntax).filter(Boolean),
        });
        listBuffer = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (
        !line ||
        line === '-' ||
        line === '----' ||
        line.startsWith('<mainpage') ||
        /^<\/?(?:div|center)\b/i.test(line)
      ) {
        flushList();
        continue;
      }

      // Spoiler heading detection
      if (/^={2,3}\s*Spoilerwarnung\s*={2,3}$/i.test(line)) {
        flushList();
        seenFirstHeading = true;
        blocks.push({
          id: uid('spoiler'),
          type: 'spoiler',
          title: 'Spoilerwarnung: Weiterführende Lore aufdecken',
          warningText:
            'Der folgende Abschnitt enthält tiefgehende Enthüllungen zu Handlung und wahrer Natur.',
        });
        continue;
      }

      const h4Match = line.match(/^====\s*(.+?)\s*====$/);
      if (h4Match) {
        flushList();
        seenFirstHeading = true;
        blocks.push({
          id: uid('h4'),
          type: 'heading',
          level: 4,
          text: normalizeInlineSyntax(h4Match[1]).replace(/\*\*|\*/g, '').replace(/^-\s+/, ''),
        });
        continue;
      }

      const h3Match = line.match(/^===\s*(.+?)\s*===$/);
      if (h3Match) {
        flushList();
        seenFirstHeading = true;
        blocks.push({
          id: uid('h3'),
          type: 'heading',
          level: 3,
          text: normalizeInlineSyntax(h3Match[1]).replace(/\*\*|\*/g, ''),
        });
        continue;
      }

      const h2Match = line.match(/^==\s*(.+?)\s*==$/);
      if (h2Match) {
        flushList();
        seenFirstHeading = true;
        blocks.push({
          id: uid('h2'),
          type: 'heading',
          level: 2,
          text: normalizeInlineSyntax(h2Match[1]).replace(/\*\*|\*/g, ''),
        });
        continue;
      }

      const h1Match = line.match(/^=\s*(.+?)\s*=$/);
      if (h1Match) {
        flushList();
        seenFirstHeading = true;
        blocks.push({
          id: uid('h1'),
          type: 'heading',
          level: 1,
          text: normalizeInlineSyntax(h1Match[1]).replace(/\*\*|\*/g, ''),
        });
        continue;
      }

      // File block [[Datei:...]]
      if (/^\[\[(?:Datei|File|Bild|Image):/i.test(line)) {
        const imgBlock = parseInlineFileDirective(line);
        if (imgBlock) {
          flushList();
          blocks.push(imgBlock);
          continue;
        }
      }

      // Unordered bullet list (* ...)
      if (line.startsWith('*')) {
        const entry = line.replace(/^\*+\s*/, '').trim();
        if (!entry) continue;
        if (listBuffer.length > 0 && listOrdered) flushList();
        listOrdered = false;
        listBuffer.push(entry);
        continue;
      }

      // Ordered list (# ...)
      if (line.startsWith('#')) {
        const entry = line.replace(/^#+\s*/, '').trim();
        if (!entry) continue;
        if (listBuffer.length > 0 && !listOrdered) flushList();
        listOrdered = true;
        listBuffer.push(entry);
        continue;
      }

      flushList();

      // Quote detection (starts with " or „)
      if ((line.startsWith('"') && line.endsWith('"')) || (line.startsWith('„') && line.endsWith('“'))) {
        blocks.push({
          id: uid('quote'),
          type: 'quote',
          text: normalizeInlineSyntax(line.slice(1, -1)),
        });
        continue;
      }

      const cleanParagraph = normalizeInlineSyntax(line);
      if (!cleanParagraph) continue;

      if (!seenFirstHeading && !inferredSummary && cleanParagraph.length > 25) {
        inferredSummary = cleanParagraph
          .replace(/\*\*|\*/g, '')
          .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
          .replace(/\[\[|\]\]/g, '')
          .slice(0, 280);
      }

      blocks.push({
        id: uid('p'),
        type: 'paragraph',
        text: cleanParagraph,
      });
    }

    flushList();
  }

  const pageType: WikiPageType = categories.some((c) => c.toLowerCase().includes('charakter'))
    ? 'character'
    : categories.some((c) => c.toLowerCase().includes('ort'))
    ? 'location'
    : categories.some(
        (c) =>
          c.toLowerCase().includes('film') ||
          c.toLowerCase().includes('buch') ||
          c.toLowerCase().includes('spiel')
      )
    ? 'work'
    : 'character';

  return {
    title: inferredTitle,
    subtitle: inferredSubtitle,
    summary: inferredSummary,
    pageType,
    categories,
    blocks,
  };
}

export const parseWikitextToWikiPage = importFandomWikitext;
