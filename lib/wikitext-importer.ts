import { InfoboxField, InfoboxTab, WikiBlock, WikiPageType } from '@/types/wiki';
import { slugifyTitle } from '@/lib/slug';

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeInlineSyntax(text: string): string {
  return text
    .replace(/'''''([^']+)'''''/g, '**$1**')
    .replace(/'''([^']+)'''/g, '**$1**')
    .replace(/''([^']+)''/g, '*$1*')
    .trim();
}

function mapMediaFilenameToFallback(filename: string): string {
  const lower = filename.toLowerCase();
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
    const fileMatch = rhs.match(/\[\[(?:Datei|File):([^\]|]+)/i);
    const filename = fileMatch ? fileMatch[1].trim() : rhs;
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
  // Split parameters at top level (ignoring | inside [[...]] or <tabber>...</tabber>)
  const parts: string[] = [];
  let current = '';
  let bracketDepth = 0;
  let inTabber = false;

  for (let i = 0; i < stripped.length; i++) {
    const slice = stripped.slice(i);
    if (slice.toLowerCase().startsWith('<tabber>')) inTabber = true;
    if (slice.toLowerCase().startsWith('</tabber>')) inTabber = false;
    if (stripped[i] === '[' && stripped[i + 1] === '[') {
      bracketDepth++;
    } else if (stripped[i] === ']' && stripped[i + 1] === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
    }

    if (stripped[i] === '|' && bracketDepth === 0 && !inTabber) {
      parts.push(current);
      current = '';
    } else {
      current += stripped[i];
    }
  }
  if (current) parts.push(current);

  const templateName = (parts[0] || 'Infobox').replace(/_/g, ' ').trim();
  let title = 'Infobox';
  const tabs: InfoboxTab[] = [];
  const fields: InfoboxField[] = [];
  let pendingImage = '';
  let pendingCaption = '';

  for (let i = 1; i < parts.length; i++) {
    const param = parts[i].trim();
    const eqIdx = param.indexOf('=');
    if (eqIdx < 0) continue;
    const key = param.slice(0, eqIdx).trim();
    const val = param.slice(eqIdx + 1).trim();
    if (!key || !val) continue;

    if (key.toLowerCase() === 'name' || key.toLowerCase() === 'titel') {
      title = val;
    } else if (key.toLowerCase() === 'bild' || key.toLowerCase() === 'image') {
      if (val.toLowerCase().includes('<tabber>')) {
        tabs.push(...parseTabber(val));
      } else {
        pendingImage = val;
      }
    } else if (key.toLowerCase() === 'bildunterschrift' || key.toLowerCase() === 'caption') {
      pendingCaption = val;
    } else {
      fields.push({
        id: uid('field'),
        key,
        value: normalizeInlineSyntax(val),
      });
    }
  }

  if (pendingImage && tabs.length === 0) {
    tabs.push({
      id: uid('tab'),
      label: 'Standard',
      imageUrl: mapMediaFilenameToFallback(pendingImage),
      caption: pendingCaption || pendingImage,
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

  // Normalize line endings and extract categories first
  let cleaned = raw.replace(/\r\n/g, '\n');
  cleaned = cleaned.replace(/\[\[Kategorie:([^\]]+)\]\]/gi, (_, cat: string) => {
    const c = cat.trim();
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
      inferredSubtitle = normalizeInlineSyntax(sub);
    }
    return '';
  });

  // Extract multiline {{Infobox...}}, {{Zitat...}}, {{Notiz...}}, and <gallery> blocks
  const tokens: { type: 'infobox' | 'gallery' | 'quote' | 'callout' | 'text'; content: string }[] = [];
  let cursor = 0;

  while (cursor < cleaned.length) {
    const nextInfobox = cleaned.indexOf('{{', cursor);
    const nextGallery = cleaned.toLowerCase().indexOf('<gallery', cursor);

    const hasInfobox = nextInfobox !== -1;
    const hasGallery = nextGallery !== -1;

    if (!hasInfobox && !hasGallery) {
      tokens.push({ type: 'text', content: cleaned.slice(cursor) });
      break;
    }

    const useInfobox = hasInfobox && (!hasGallery || nextInfobox < nextGallery);

    if (useInfobox) {
      if (nextInfobox > cursor) {
        tokens.push({ type: 'text', content: cleaned.slice(cursor, nextInfobox) });
      }
      let depth = 0;
      let end = nextInfobox;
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
      const tpl = cleaned.slice(nextInfobox, end);
      const lower = tpl.toLowerCase();
      if (lower.includes('infobox')) {
        tokens.push({ type: 'infobox', content: tpl });
      } else if (lower.startsWith('{{zitat') || lower.startsWith('{{quote')) {
        tokens.push({ type: 'quote', content: tpl });
      } else if (lower.startsWith('{{hinweis') || lower.startsWith('{{notiz') || lower.startsWith('{{callout')) {
        tokens.push({ type: 'callout', content: tpl });
      } else if (lower.includes('einführung')) {
        // Skip template marker tag
      } else {
        tokens.push({ type: 'text', content: tpl });
      }
      cursor = end;
    } else {
      if (nextGallery > cursor) {
        tokens.push({ type: 'text', content: cleaned.slice(cursor, nextGallery) });
      }
      const closeTag = cleaned.toLowerCase().indexOf('</gallery>', nextGallery);
      if (closeTag === -1) {
        tokens.push({ type: 'text', content: cleaned.slice(nextGallery) });
        break;
      }
      tokens.push({
        type: 'gallery',
        content: cleaned.slice(nextGallery, closeTag + '</gallery>'.length),
      });
      cursor = closeTag + '</gallery>'.length;
    }
  }

  for (const token of tokens) {
    if (token.type === 'infobox') {
      const box = parseInfobox(token.content);
      if (!inferredTitle && box.type === 'infobox' && box.title !== 'Infobox') {
        inferredTitle = box.title;
      }
      if (box.type === 'infobox') {
        // Infer subtitle from alias/known as field if not already set
        if (!inferredSubtitle) {
          const aliasFld = box.fields.find(
            (f) =>
              /alias|spitzname|auch\s*bekannt\s*als|bezeichnung|titel/i.test(f.key)
          );
          if (aliasFld && aliasFld.value) {
            inferredSubtitle = aliasFld.value.replace(/\[\[|\]\]/g, '');
          }
        }
      }
      blocks.push(box);
      continue;
    }

    if (token.type === 'quote') {
      const stripped = token.content.slice(2, -2).trim();
      const parts = stripped.split('|').slice(1).map((s) => s.trim());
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
      const parts = stripped.split('|').slice(1).map((s) => s.trim());
      const calloutTitle = parts.length > 1 ? parts[0] : 'Kanon-Hinweis';
      const calloutText = parts.length > 1 ? parts[1] : parts[0] || '';
      if (calloutText) {
        blocks.push({
          id: uid('callout'),
          type: 'callout',
          kind: 'note',
          title: calloutTitle,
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
      const items = lines.map((line) => {
        const pipeIdx = line.indexOf('|');
        const filePart = (pipeIdx >= 0 ? line.slice(0, pipeIdx) : line)
          .replace(/^Datei:/i, '')
          .replace(/^File:/i, '')
          .trim();
        const labelPart = pipeIdx >= 0 ? line.slice(pipeIdx + 1).trim() : filePart;
        const linkMatch = labelPart.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
        return {
          id: uid('gal'),
          url: mapMediaFilenameToFallback(filePart),
          label: linkMatch ? (linkMatch[2] || linkMatch[1]).trim() : normalizeInlineSyntax(labelPart),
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
    let seenFirstHeading = false;

    const flushList = () => {
      if (listBuffer.length > 0) {
        blocks.push({
          id: uid('list'),
          type: 'list',
          ordered: false,
          items: listBuffer.map(normalizeInlineSyntax),
        });
        listBuffer = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line === '-' || line.startsWith('<mainpage')) {
        flushList();
        continue;
      }

      // Spoiler heading detection
      if (/^==\s*Spoilerwarnung\s*==$/i.test(line)) {
        flushList();
        seenFirstHeading = true;
        blocks.push({
          id: uid('spoiler'),
          type: 'spoiler',
          title: 'Spoilerwarnung — Weiterführende Lore aufdecken',
          warningText:
            'Der folgende Abschnitt enthält tiefgehende Enthüllungen zu Handlung und wahrer Natur.',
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
          text: normalizeInlineSyntax(h3Match[1]).replace(/\*\*/g, ''),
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
          text: normalizeInlineSyntax(h2Match[1]).replace(/\*\*/g, ''),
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
          level: 2,
          text: normalizeInlineSyntax(h1Match[1]).replace(/\*\*/g, ''),
        });
        continue;
      }

      // File block [[Datei:...]]
      const fileMatch = line.match(/^\[\[(?:Datei|File):([^\]|]+)(?:\|([^\]]+))?\]\]$/i);
      if (fileMatch) {
        flushList();
        const filename = fileMatch[1].trim();
        const opts = (fileMatch[2] || '').toLowerCase();
        const align = opts.includes('links') || opts.includes('left')
          ? 'left'
          : opts.includes('rechts') || opts.includes('right')
          ? 'right'
          : 'center';
        blocks.push({
          id: uid('img'),
          type: 'image',
          url: mapMediaFilenameToFallback(filename),
          alt: filename,
          caption: filename,
          align,
        });
        continue;
      }

      // Bullet list
      if (line.startsWith('*')) {
        listBuffer.push(line.replace(/^\*+\s*/, ''));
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

      // Extract leading summary if before any heading and not set yet
      if (!seenFirstHeading && !inferredSummary && cleanParagraph.length > 25) {
        inferredSummary = cleanParagraph.replace(/\*\*/g, '').slice(0, 280);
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
    : categories.some((c) => c.toLowerCase().includes('film') || c.toLowerCase().includes('buch') || c.toLowerCase().includes('spiel'))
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
