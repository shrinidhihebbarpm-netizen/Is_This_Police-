/**
 * Ensures external URLs only use safe https:// schemes before rendering into href attributes.
 */
export function getSafeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Builds a WhatsApp share URL prefilled with the plain-language family summary.
 */
export function buildWhatsAppShareUrl(familySummary: string): string {
  const message = familySummary.trim();
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
