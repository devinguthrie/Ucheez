/**
 * Security guard for all Linking.openURL calls.
 * Only https:// scheme is allowed — rejects file://, javascript:, data:, http://, etc.
 */
export function isSafeUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  // Case-insensitive prefix check; trim whitespace that could bypass a naive startsWith
  return url.trimStart().toLowerCase().startsWith('https://');
}
