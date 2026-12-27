export interface UrlValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

/**
 * Validates and normalizes PlayArena HTTP(S) server / realtime URLs.
 * Allows http:// for private LAN / development deployments and recommends https:// for production.
 */
export function validateServerUrl(raw: string): UrlValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Enter the PlayArena server URL.' };
  }

  const hasExplicitScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed);
  const withScheme = hasExplicitScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        normalized: '',
        error: 'Only http:// and https:// URLs are supported.',
      };
    }
    if (!parsed.hostname) {
      return { valid: false, normalized: '', error: 'URL is missing a hostname.' };
    }
    // Strip trailing slashes and query/hash fragments for clean base API resolution
    const pathname = parsed.pathname.replace(/\/+$/, '');
    return {
      valid: true,
      normalized: `${parsed.protocol}//${parsed.host}${pathname}`,
    };
  } catch {
    return {
      valid: false,
      normalized: '',
      error: 'Enter a valid URL (e.g., https://playarena.example.com or http://192.168.1.10:3000).',
    };
  }
}

export function joinApiUrl(baseUrl: string, path: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}
