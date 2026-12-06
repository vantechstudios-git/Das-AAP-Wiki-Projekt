export function slugifyTitle(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function extractWikiLinksFromText(text: string): string[] {
  const slugs: string[] = [];
  const regex = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const rawTarget = match[1].trim();
    if (
      !rawTarget.toLowerCase().startsWith('kategorie:') &&
      !rawTarget.toLowerCase().startsWith('datei:')
    ) {
      const slug = slugifyTitle(rawTarget);
      if (slug && !slugs.includes(slug)) {
        slugs.push(slug);
      }
    }
  }
  return slugs;
}
