/**
 * Ingredient data model and default lists for the randomizer.
 *
 * To replace placeholder ingredients with final ones, edit only this file —
 * no other files need to change.
 *
 * STORAGE KEY: 'ucheez-ingredients-v1'
 * Shape: Record<Category, string[]>  (names only; icons resolved by name lookup)
 */

export const CATEGORIES = ['bread', 'cheese', 'meat', 'extra'] as const;
export type Category = (typeof CATEGORIES)[number];

export type CategoryConfig = Record<Category, string[]>;

/** Minimum items per category — enforced in settings modal. */
export const MIN_ITEMS_PER_CATEGORY = 2;

export const CATEGORY_LABELS: Record<Category, string> = {
  bread: 'Bread',
  cheese: 'Cheese',
  meat: 'Meat',
  extra: 'Extra',
};

/**
 * Default ingredient lists.
 * Replace these with the final ingredient names when ready.
 * Names must exactly match keys in ingredientIcons.ts to resolve icons.
 */
export const DEFAULT_INGREDIENTS: CategoryConfig = {
  bread: [
    'Sourdough',
    'Brioche',
    'Rye',
    'White',
    'Whole Wheat',
    'Ciabatta',
    'Pumpernickel',
    'English Muffin',
  ],
  cheese: [
    'American',
    'Gruyère',
    'Cheddar',
    'Brie',
    'Provolone',
    'Fontina',
    'Gouda',
    'Muenster',
    'Havarti',
  ],
  meat: [
    'Bacon',
    'Ham',
    'Turkey',
    'Prosciutto',
    'Salami',
    'Roast Beef',
    'Pulled Pork',
    'None',
  ],
  extra: [
    'Caramelized Onion',
    'Tomato',
    'Avocado',
    'Jalapeño',
    'Honey',
    'Dijon',
    'Pesto',
    'Fig Jam',
    'Arugula',
    'Pickles',
  ],
};
