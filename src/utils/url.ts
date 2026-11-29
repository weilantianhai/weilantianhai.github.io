/**
 * Prepend Astro's configured BASE_URL to internal paths safely,
 * leaving external URLs and anchor hashes untouched.
 */
export function withBase(path: string, base: string = import.meta.env.BASE_URL): string {
  if (!path) return base || '/';
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('mailto:') || path.startsWith('#')) {
    return path;
  }

  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path;

  if (!normalizedPath) return normalizedBase;
  return `${normalizedBase}${normalizedPath}`;
}
