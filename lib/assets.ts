const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

export function withBasePath(url: string): string {
  if (!url) return url;
  if (!BASE_PATH) return url;
  if (url.startsWith('/') && !url.startsWith('//') && !url.startsWith(`${BASE_PATH}/`)) {
    return `${BASE_PATH}${url}`;
  }
  return url;
}
