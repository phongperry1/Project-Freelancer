/**
 * Removes ASCII control characters (0x00-0x1F and 0x7F) from URL inputs
 * before validating schemes or relative paths.
 */
export const stripAsciiControlChars = (value: string): string => {
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      result += value[i];
    }
  }
  return result.trim();
};

/**
 * Validates a relative application path (starting with a single `/`),
 * blocking protocol-relative (`//`), backslash-prefixed (`/\`), and
 * control-character bypass payloads.
 */
export const getSafeRelativeUrl = (rawUrl?: string | null): string | null => {
  if (typeof rawUrl !== 'string') return null;
  const cleaned = stripAsciiControlChars(rawUrl);
  if (
    !cleaned.startsWith('/') ||
    cleaned.startsWith('//') ||
    cleaned.startsWith('/\\')
  ) {
    return null;
  }

  try {
    const parsed = new URL(cleaned, 'http://tku.local');
    if (
      parsed.origin === 'http://tku.local' &&
      parsed.pathname.startsWith('/') &&
      !parsed.pathname.startsWith('//')
    ) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return null;
  } catch {
    return null;
  }
};

/**
 * Validates and normalizes external or optionally relative URLs before rendering
 * in links, downloads, or `window.open` calls, blocking `javascript:`, `data:`,
 * `vbscript:`, and control-character bypass payloads.
 */
export const getSafeExternalUrl = (
  rawUrl?: string | null,
  options?: { allowRelative?: boolean },
): string | null => {
  if (typeof rawUrl !== 'string') return null;
  const cleaned = stripAsciiControlChars(rawUrl);
  if (!cleaned) return null;

  if (options?.allowRelative) {
    const safeRelative = getSafeRelativeUrl(cleaned);
    if (safeRelative) return safeRelative;
  }

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
};
