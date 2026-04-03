/**
 * Inline SVG path data for each ingredient.
 *
 * Each value is a JSX-ready SVG <path> d-string drawn on a 40×40 viewBox.
 * The FALLBACK is used for any ingredient name not found in the map.
 *
 * To add icons for new ingredients, add a key matching the ingredient name
 * exactly as it appears in ingredients.ts.
 */

export type SvgIconData = {
  /** SVG path d-strings, each as {d, fill} */
  paths: Array<{ d: string; fill: string }>;
};

// ---------------------------------------------------------------------------
// Helper colour constants (warm palette matching UCheez theme)
// ---------------------------------------------------------------------------
const CRUST = '#C8860A';
const CRUST_DARK = '#8B5E00';
const CHEESE_Y = '#F5C842';
const CHEESE_DARK = '#D4A017';
const MEAT_PINK = '#E07060';
const MEAT_DARK = '#A04030';
const GREEN = '#5A8A3C';
const GREEN_DARK = '#3A6020';
const CREAM = '#F5EAD0';
const RED = '#C0392B';
const WHITE = '#F8F4EE';
const AMBER = '#E8860A';
const GOLD = '#D4A017';
const PURPLE = '#7B5EA7';
const PURPLE_DARK = '#5A3E8A';

// ---------------------------------------------------------------------------
// Bread icons
// ---------------------------------------------------------------------------
const sourdoughPaths: SvgIconData['paths'] = [
  { d: 'M6 26 Q6 14 20 12 Q34 14 34 26 L32 32 H8 Z', fill: CRUST },
  { d: 'M8 28 Q8 17 20 15 Q32 17 32 28 L30 32 H10 Z', fill: '#E8A020' },
  { d: 'M14 20 Q16 18 18 20 Q16 22 14 20Z', fill: CRUST_DARK },
  { d: 'M22 19 Q24 17 26 19 Q24 21 22 19Z', fill: CRUST_DARK },
];
const briochePaths: SvgIconData['paths'] = [
  { d: 'M12 28 Q8 20 12 16 Q16 12 20 11 Q24 12 28 16 Q32 20 28 28 Z', fill: CRUST },
  { d: 'M20 11 Q22 8 24 10 Q22 14 20 11Z', fill: CRUST },
  { d: 'M14 28 Q10 21 14 17 Q17 14 20 13 Q23 14 26 17 Q30 21 26 28 Z', fill: '#EDAF30' },
];
const ryePaths: SvgIconData['paths'] = [
  { d: 'M5 28 L5 22 Q5 14 20 13 Q35 14 35 22 L35 28 Q35 33 20 33 Q5 33 5 28Z', fill: '#6B4226' },
  { d: 'M7 28 L7 22 Q7 16 20 15 Q33 16 33 22 L33 28 Q33 31 20 31 Q7 31 7 28Z', fill: '#8B5A3A' },
  { d: 'M10 22 L30 22', fill: 'none' },
  { d: 'M11 22 Q12 20 13 22 Q12 24 11 22Z M17 21 Q18 19 19 21 Q18 23 17 21Z M23 22 Q24 20 25 22 Q24 24 23 22Z', fill: '#5A3520' },
];
const whitePaths: SvgIconData['paths'] = [
  { d: 'M5 28 L5 20 Q5 13 20 12 Q35 13 35 20 L35 28 Q35 34 20 34 Q5 34 5 28Z', fill: '#E8C878' },
  { d: 'M7 27 L7 20 Q7 15 20 14 Q33 15 33 20 L33 27 Q33 32 20 32 Q7 32 7 27Z', fill: WHITE },
];
const wholeWheatPaths: SvgIconData['paths'] = [
  { d: 'M5 28 L5 20 Q5 13 20 12 Q35 13 35 20 L35 28 Q35 34 20 34 Q5 34 5 28Z', fill: '#8B6040' },
  { d: 'M7 27 L7 20 Q7 15 20 14 Q33 15 33 20 L33 27 Q33 32 20 32 Q7 32 7 27Z', fill: '#B07850' },
  { d: 'M12 20 Q13 18 14 20 Q13 22 12 20Z M19 19 Q20 17 21 19 Q20 21 19 19Z M26 20 Q27 18 28 20 Q27 22 26 20Z', fill: '#6B4226' },
];
const ciabattaPaths: SvgIconData['paths'] = [
  { d: 'M4 26 Q4 15 20 13 Q36 15 36 26 L34 32 H6 Z', fill: CRUST },
  { d: 'M7 26 Q7 17 20 16 Q33 17 33 26 L31 31 H9 Z', fill: '#EDB840' },
  { d: 'M12 22 Q14 20 16 22Z M20 21 Q22 19 24 21Z M27 22 Q29 20 31 22Z', fill: CRUST_DARK },
];
const pumpernickelPaths: SvgIconData['paths'] = [
  { d: 'M5 29 L5 19 Q5 12 20 11 Q35 12 35 19 L35 29 Q35 35 20 35 Q5 35 5 29Z', fill: '#3D2010' },
  { d: 'M7 28 L7 19 Q7 13 20 13 Q33 13 33 19 L33 28 Q33 33 20 33 Q7 33 7 28Z', fill: '#5A3020' },
  { d: 'M11 21 Q12 19 13 21 Q12 23 11 21Z M17 20 Q18 18 19 20 Q18 22 17 20Z M23 21 Q24 19 25 21 Q24 23 23 21Z M29 20 Q30 18 31 20 Q30 22 29 20Z', fill: '#3D2010' },
];
const englishMuffinPaths: SvgIconData['paths'] = [
  { d: 'M6 24 Q6 14 20 13 Q34 14 34 24 Q34 32 20 32 Q6 32 6 24Z', fill: CRUST },
  { d: 'M8 24 Q8 16 20 15 Q32 16 32 24 Q32 30 20 30 Q8 30 8 24Z', fill: '#F0C060' },
  { d: 'M11 23 Q13 21 15 23 Q13 25 11 23Z M18 22 Q20 20 22 22 Q20 24 18 22Z M25 23 Q27 21 29 23 Q27 25 25 23Z', fill: CRUST },
  { d: 'M6 24 Q6 26 20 27 Q34 26 34 24', fill: 'none' },
];

// ---------------------------------------------------------------------------
// Cheese icons
// ---------------------------------------------------------------------------
const americanPaths: SvgIconData['paths'] = [
  { d: 'M6 14 L34 14 L34 30 L6 30 Z', fill: CHEESE_Y },
  { d: 'M6 14 L34 14 L34 18 L6 18 Z', fill: CHEESE_DARK },
];
const gruyerePaths: SvgIconData['paths'] = [
  { d: 'M6 14 L34 14 L34 30 L6 30 Z', fill: '#D4A850' },
  { d: 'M12 20 Q14 18 16 20 Q14 22 12 20Z', fill: '#AA8030' },
  { d: 'M22 23 Q24 21 26 23 Q24 25 22 23Z', fill: '#AA8030' },
  { d: 'M17 16 Q19 14 21 16 Q19 18 17 16Z', fill: '#AA8030' },
];
const cheddarPaths: SvgIconData['paths'] = [
  { d: 'M6 14 L34 14 L34 30 L6 30 Z', fill: '#E8900A' },
  { d: 'M6 25 L34 25 L34 30 L6 30 Z', fill: '#C07000' },
];
const briePaths: SvgIconData['paths'] = [
  { d: 'M10 30 Q10 12 20 11 Q30 12 30 30 Z', fill: WHITE },
  { d: 'M10 30 Q10 26 20 25 Q30 26 30 30 Z', fill: '#D4C8B0' },
  { d: 'M11 22 Q11 14 20 13 Q29 14 29 22', fill: 'none' },
  { d: 'M12 14 Q14 12 16 14Z M22 13 Q24 11 26 13Z', fill: '#C0B498' },
];
const provolonePaths: SvgIconData['paths'] = [
  { d: 'M6 30 Q6 16 20 14 Q34 16 34 30 Z', fill: '#F0D878' },
  { d: 'M8 30 Q8 17 20 16 Q32 17 32 30 Z', fill: '#F8ECA0' },
  { d: 'M8 26 Q8 18 20 17 Q32 18 32 26', fill: 'none' },
];
const fontinaPaths: SvgIconData['paths'] = [
  { d: 'M6 14 L34 14 L34 30 L6 30 Z', fill: '#F0E060' },
  { d: 'M14 21 Q16 19 18 21 Q16 23 14 21Z', fill: CHEESE_DARK },
  { d: 'M24 18 Q26 16 28 18 Q26 20 24 18Z', fill: CHEESE_DARK },
];
const goudaPaths: SvgIconData['paths'] = [
  { d: 'M8 30 Q6 20 12 14 Q16 10 20 10 Q24 10 28 14 Q34 20 32 30 Z', fill: '#E8B030' },
  { d: 'M10 30 Q8 21 14 16 Q17 12 20 12 Q23 12 26 16 Q32 21 30 30 Z', fill: '#F0C850' },
  { d: 'M8 30 Q10 28 32 28 Q34 30 8 30Z', fill: '#C89010' },
];
const muensterPaths: SvgIconData['paths'] = [
  { d: 'M6 14 L34 14 L34 30 L6 30 Z', fill: '#F4DC80' },
  { d: 'M6 14 L34 14 L34 17 L6 17 Z', fill: AMBER },
  { d: 'M6 27 L34 27 L34 30 L6 30 Z', fill: AMBER },
];
const havartiPaths: SvgIconData['paths'] = [
  { d: 'M6 14 L34 14 L34 30 L6 30 Z', fill: '#F8E898' },
  { d: 'M11 18 Q13 16 15 18 Q13 20 11 18Z', fill: '#D4C060' },
  { d: 'M19 22 Q21 20 23 22 Q21 24 19 22Z', fill: '#D4C060' },
  { d: 'M26 17 Q28 15 30 17 Q28 19 26 17Z', fill: '#D4C060' },
];

// ---------------------------------------------------------------------------
// Meat icons
// ---------------------------------------------------------------------------
const baconPaths: SvgIconData['paths'] = [
  { d: 'M6 18 Q12 14 18 18 Q24 22 30 18 Q34 16 36 18 L36 24 Q30 22 24 26 Q18 30 12 26 Q8 24 6 24 Z', fill: MEAT_PINK },
  { d: 'M6 20 Q12 16 18 20 Q24 24 30 20 Q34 18 36 20 L36 22 Q30 20 24 24 Q18 28 12 24 Q8 22 6 22 Z', fill: MEAT_DARK },
];
const hamPaths: SvgIconData['paths'] = [
  { d: 'M6 14 L34 14 L34 30 L6 30 Z', fill: MEAT_PINK },
  { d: 'M6 14 L34 14 L34 16 L6 16 Z', fill: MEAT_DARK },
  { d: 'M16 20 Q18 18 22 20 Q18 24 16 20Z', fill: '#F0A090' },
];
const turkeyPaths: SvgIconData['paths'] = [
  { d: 'M6 14 L34 14 L34 30 L6 30 Z', fill: '#E8C8A8' },
  { d: 'M6 14 L34 14 L34 16 L6 16 Z', fill: '#C8A888' },
  { d: 'M12 22 Q16 19 20 22 Q16 25 12 22Z', fill: '#D8B898' },
  { d: 'M22 20 Q26 17 30 20 Q26 23 22 20Z', fill: '#D8B898' },
];
const prosciuttoPaths: SvgIconData['paths'] = [
  { d: 'M6 16 Q10 12 20 14 Q30 12 34 16 L34 28 Q30 32 20 30 Q10 32 6 28 Z', fill: '#D06868' },
  { d: 'M8 22 Q12 19 20 21 Q28 19 32 22 L32 26 Q28 29 20 27 Q12 29 8 26 Z', fill: '#E89090' },
  { d: 'M10 20 Q14 17 18 20Z M22 19 Q26 16 30 19Z', fill: '#B05050' },
];
const salamiPaths: SvgIconData['paths'] = [
  { d: 'M8 24 Q8 12 20 11 Q32 12 32 24 Q32 34 20 34 Q8 34 8 24Z', fill: '#A03040' },
  { d: 'M10 24 Q10 14 20 13 Q30 14 30 24 Q30 32 20 32 Q10 32 10 24Z', fill: '#C05060' },
  { d: 'M14 24 Q16 22 18 24 Q16 26 14 24Z', fill: '#E07080' },
  { d: 'M22 20 Q24 18 26 20 Q24 22 22 20Z', fill: '#E07080' },
  { d: 'M16 17 Q18 15 20 17 Q18 19 16 17Z', fill: '#E07080' },
];
const roastBeefPaths: SvgIconData['paths'] = [
  { d: 'M6 14 L34 14 L34 30 L6 30 Z', fill: '#8B4030' },
  { d: 'M6 14 L34 14 L34 17 L6 17 Z', fill: '#6B2818' },
  { d: 'M8 22 Q14 20 20 22 Q26 20 32 22 L32 24 Q26 26 20 24 Q14 26 8 24 Z', fill: '#A05040' },
];
const pulledPorkPaths: SvgIconData['paths'] = [
  { d: 'M6 16 Q10 12 20 13 Q30 12 34 16 L34 28 Q30 32 20 31 Q10 32 6 28 Z', fill: '#C06848' },
  { d: 'M8 20 Q12 17 20 18 Q28 17 32 20 L32 26 Q28 29 20 28 Q12 29 8 26 Z', fill: '#D88060' },
  { d: 'M10 22 Q14 20 18 22Q14 24 10 22Z M22 21 Q26 19 30 21 Q26 23 22 21Z', fill: '#B05030' },
];
const nonePaths: SvgIconData['paths'] = [
  { d: 'M20 8 Q32 8 32 20 Q32 32 20 32 Q8 32 8 20 Q8 8 20 8Z', fill: 'rgba(245,234,208,0.12)' },
  { d: 'M14 14 L26 26 M26 14 L14 26', fill: 'none' },
  // Use a simple X via two rectangles rotated
  { d: 'M13 18 L27 22', fill: 'rgba(245,234,208,0.35)' },
];

// ---------------------------------------------------------------------------
// Extra icons
// ---------------------------------------------------------------------------
const caramelizedOnionPaths: SvgIconData['paths'] = [
  { d: 'M8 28 Q6 20 12 15 Q16 11 20 12 Q24 11 28 15 Q34 20 32 28 Z', fill: '#C07830' },
  { d: 'M10 28 Q8 21 14 17 Q17 13 20 14 Q23 13 26 17 Q32 21 30 28 Z', fill: '#E09840' },
  { d: 'M12 24 Q14 19 20 18 Q26 19 28 24Z', fill: '#D08830' },
];
const tomatoPaths: SvgIconData['paths'] = [
  { d: 'M8 22 Q8 12 20 11 Q32 12 32 22 Q32 32 20 32 Q8 32 8 22Z', fill: RED },
  { d: 'M10 22 Q10 14 20 13 Q30 14 30 22 Q30 30 20 30 Q10 30 10 22Z', fill: '#E04030' },
  { d: 'M20 11 Q21 8 22 9 Q21 12 20 11Z', fill: GREEN },
  { d: 'M19 11 Q18 8 17 9 Q18 12 19 11Z', fill: GREEN },
  { d: 'M14 18 Q16 16 18 18 Q16 20 14 18Z', fill: '#F06050' },
];
const avocadoPaths: SvgIconData['paths'] = [
  { d: 'M12 28 Q10 18 16 12 Q19 9 20 9 Q21 9 24 12 Q30 18 28 28 Z', fill: GREEN_DARK },
  { d: 'M13 28 Q11 19 17 13 Q19 11 20 11 Q21 11 23 13 Q29 19 27 28 Z', fill: GREEN },
  { d: 'M16 26 Q14 20 18 16 Q19 14 20 14 Q21 14 22 16 Q26 20 24 26 Z', fill: '#C8A860' },
  { d: 'M18 24 Q19 20 20 20 Q21 20 22 24 Q21 26 20 26 Q19 26 18 24Z', fill: '#6B4226' },
];
const jalapenoPaths: SvgIconData['paths'] = [
  { d: 'M20 8 Q24 8 26 12 Q28 18 26 26 Q24 32 20 32 Q16 32 14 26 Q12 18 14 12 Q16 8 20 8Z', fill: GREEN },
  { d: 'M20 9 Q23 9 25 13 Q27 19 25 26 Q23 31 20 31 Q17 31 15 26 Q13 19 15 13 Q17 9 20 9Z', fill: '#6ABB3C' },
  { d: 'M20 8 Q22 6 22 8 Q21 10 20 8Z', fill: GREEN_DARK },
];
const honeyPaths: SvgIconData['paths'] = [
  { d: 'M14 12 L26 12 L30 22 L20 32 L10 22 Z', fill: AMBER },
  { d: 'M15 13 L25 13 L29 22 L20 31 L11 22 Z', fill: CHEESE_Y },
  { d: 'M16 20 Q18 17 22 19 Q18 23 16 20Z', fill: AMBER },
];
const dijonPaths: SvgIconData['paths'] = [
  { d: 'M10 14 L30 14 L32 20 L30 30 L10 30 L8 20 Z', fill: '#D4B000' },
  { d: 'M12 16 L28 16 L30 21 L28 28 L12 28 L10 21 Z', fill: '#F0D040' },
  { d: 'M16 22 Q18 20 22 22 Q18 24 16 22Z', fill: '#C09800' },
];
const pestoPaths: SvgIconData['paths'] = [
  { d: 'M8 22 Q8 12 20 11 Q32 12 32 22 Q32 32 20 32 Q8 32 8 22Z', fill: GREEN_DARK },
  { d: 'M10 22 Q10 14 20 13 Q30 14 30 22 Q30 30 20 30 Q10 30 10 22Z', fill: GREEN },
  { d: 'M14 20 Q16 17 20 18 Q16 22 14 20Z', fill: GREEN_DARK },
  { d: 'M22 18 Q24 15 28 17 Q24 21 22 18Z', fill: GREEN_DARK },
  { d: 'M18 24 Q20 21 22 24 Q20 26 18 24Z', fill: GREEN_DARK },
];
const figJamPaths: SvgIconData['paths'] = [
  { d: 'M8 22 Q8 12 20 11 Q32 12 32 22 Q32 32 20 32 Q8 32 8 22Z', fill: PURPLE_DARK },
  { d: 'M10 22 Q10 14 20 13 Q30 14 30 22 Q30 30 20 30 Q10 30 10 22Z', fill: PURPLE },
  { d: 'M16 20 Q18 17 20 19 Q18 22 16 20Z', fill: PURPLE_DARK },
  { d: 'M22 19 Q24 16 26 18 Q24 21 22 19Z', fill: PURPLE_DARK },
  { d: 'M17 24 Q19 21 21 23 Q19 26 17 24Z', fill: PURPLE_DARK },
];
const arugulaPaths: SvgIconData['paths'] = [
  { d: 'M20 30 Q18 24 14 20 Q10 16 12 12 Q14 10 16 12 Q17 14 20 18 Q23 14 24 12 Q26 10 28 12 Q30 16 26 20 Q22 24 20 30Z', fill: GREEN },
  { d: 'M20 30 Q19 24 16 20 Q13 17 14 14 Q15 12 17 14 Q18 16 20 20 Q22 16 23 14 Q25 12 26 14 Q27 17 24 20 Q21 24 20 30Z', fill: '#7ACC4C' },
];
const picklesPaths: SvgIconData['paths'] = [
  { d: 'M12 28 Q10 18 14 12 Q16 9 20 9 Q24 9 26 12 Q30 18 28 28 Z', fill: GREEN_DARK },
  { d: 'M13 27 Q11 18 15 13 Q17 10 20 10 Q23 10 25 13 Q29 18 27 27 Z', fill: GREEN },
  { d: 'M14 20 Q18 18 26 20 M15 24 Q18 22 25 24', fill: 'none' },
  { d: 'M14 20 L26 20 M15 24 L25 24', fill: GREEN_DARK },
  { d: 'M13 20 Q14 19 15 20 Q14 21 13 20Z M15 24 Q16 23 17 24 Q16 25 15 24Z M22 20 Q23 19 24 20 Q23 21 22 20Z M20 24 Q21 23 22 24 Q21 25 20 24Z', fill: GREEN_DARK },
];

// ---------------------------------------------------------------------------
// Fallback icon (question mark in a circle)
// ---------------------------------------------------------------------------
export const FALLBACK_ICON: SvgIconData = {
  paths: [
    { d: 'M8 20 Q8 8 20 8 Q32 8 32 20 Q32 32 20 32 Q8 32 8 20Z', fill: 'rgba(245,234,208,0.15)' },
    { d: 'M17 15 Q20 12 23 15 Q25 18 20 21 L20 23', fill: 'rgba(245,234,208,0.5)' },
    { d: 'M19 27 Q20 26 21 27 Q20 28 19 27Z', fill: 'rgba(245,234,208,0.5)' },
  ],
};

// ---------------------------------------------------------------------------
// Icon lookup map — keys must exactly match ingredient names in ingredients.ts
// ---------------------------------------------------------------------------
export const INGREDIENT_ICONS: Record<string, SvgIconData> = {
  // Bread
  Sourdough:      { paths: sourdoughPaths },
  Brioche:        { paths: briochePaths },
  Rye:            { paths: ryePaths },
  White:          { paths: whitePaths },
  'Whole Wheat':  { paths: wholeWheatPaths },
  Ciabatta:       { paths: ciabattaPaths },
  Pumpernickel:   { paths: pumpernickelPaths },
  'English Muffin': { paths: englishMuffinPaths },
  // Cheese
  American:       { paths: americanPaths },
  'Gruyère':      { paths: gruyerePaths },
  Cheddar:        { paths: cheddarPaths },
  Brie:           { paths: briePaths },
  Provolone:      { paths: provolonePaths },
  Fontina:        { paths: fontinaPaths },
  Gouda:          { paths: goudaPaths },
  Muenster:       { paths: muensterPaths },
  Havarti:        { paths: havartiPaths },
  // Meat
  Bacon:          { paths: baconPaths },
  Ham:            { paths: hamPaths },
  Turkey:         { paths: turkeyPaths },
  Prosciutto:     { paths: prosciuttoPaths },
  Salami:         { paths: salamiPaths },
  'Roast Beef':   { paths: roastBeefPaths },
  'Pulled Pork':  { paths: pulledPorkPaths },
  None:           { paths: nonePaths },
  // Extra
  'Caramelized Onion': { paths: caramelizedOnionPaths },
  Tomato:         { paths: tomatoPaths },
  Avocado:        { paths: avocadoPaths },
  'Jalapeño':     { paths: jalapenoPaths },
  Honey:          { paths: honeyPaths },
  Dijon:          { paths: dijonPaths },
  Pesto:          { paths: pestoPaths },
  'Fig Jam':      { paths: figJamPaths },
  Arugula:        { paths: arugulaPaths },
  Pickles:        { paths: picklesPaths },
};

/** Returns icon data for a name, falling back to FALLBACK_ICON. */
export function getIngredientIcon(name: string): SvgIconData {
  return INGREDIENT_ICONS[name] ?? FALLBACK_ICON;
}
