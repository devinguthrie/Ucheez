// Dark editorial colour system — UCheez
export const colors = {
  primary:         '#E8860A',                    // amber CTA — Take Photo button
  background:      '#1A1410',                    // root bg — near-black warm brown
  surface:         '#1E1810',                    // section body bg (dark)
  surfaceLight:    '#FFFFFF',                    // light overlays (old `surface`)
  card:            '#261E14',                    // inspiration card bg
  accent:          '#F5C842',                    // golden italic — "grilled cheese"
  text:            '#F5EAD0',                    // warm cream — headline + body
  textPrimary:     '#F5EAD0',                    // alias for backward compat
  textSecondary:   'rgba(245,234,208,0.45)',     // muted label, wordmark
  border:          'rgba(245,200,66,0.10)',       // section dividers, card borders
  borderEmphasis:  'rgba(245,200,66,0.18)',      // empty gallery cell borders
  error:           '#D93025',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  sm: 6,
  md: 12,
  lg: 20,
} as const;

export const fontSizes = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 22,
  xxl: 28,
} as const;
