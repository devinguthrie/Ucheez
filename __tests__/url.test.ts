import { isSafeUrl } from '../src/utils/url';

describe('isSafeUrl', () => {
  it('returns true for a valid https URL', () => {
    expect(isSafeUrl('https://example.com')).toBe(true);
  });

  it('returns true for https with a path', () => {
    expect(isSafeUrl('https://example.com/path?q=123')).toBe(true);
  });

  it('returns false for http://', () => {
    expect(isSafeUrl('http://example.com')).toBe(false);
  });

  it('returns false for javascript: scheme', () => {
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
  });

  it('returns false for file:// scheme', () => {
    expect(isSafeUrl('file:///etc/passwd')).toBe(false);
  });

  it('returns false for data: scheme', () => {
    expect(isSafeUrl('data:text/html,<h1>test</h1>')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isSafeUrl('')).toBe(false);
  });

  it('returns false for whitespace only', () => {
    expect(isSafeUrl('   ')).toBe(false);
  });

  it('handles HTTPS uppercase — treated as valid (case-insensitive)', () => {
    expect(isSafeUrl('HTTPS://example.com')).toBe(true);
  });

  it('handles leading whitespace bypass attempt', () => {
    // " javascript:..." must be rejected even with a leading space
    expect(isSafeUrl('  javascript:alert(1)')).toBe(false);
  });

  it('rejects whitespace-padded https that still resolves to non-https after trim', () => {
    // trimStart leaves "https://..." intact — should still be valid
    expect(isSafeUrl('  https://example.com')).toBe(true);
  });

  it('returns false for null-like non-string value', () => {
    // @ts-expect-error — testing runtime safety
    expect(isSafeUrl(null)).toBe(false);
  });

  it('returns false for undefined', () => {
    // @ts-expect-error — testing runtime safety
    expect(isSafeUrl(undefined)).toBe(false);
  });
});
