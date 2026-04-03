/**
 * useIngredientConfig hook tests.
 */

import { act, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIngredientConfig } from '../src/hooks/useIngredientConfig';
import { DEFAULT_INGREDIENTS, MIN_ITEMS_PER_CATEGORY } from '../src/data/ingredients';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe('useIngredientConfig', () => {
  it('returns DEFAULT_INGREDIENTS when storage is empty', async () => {
    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.config.bread).toEqual(DEFAULT_INGREDIENTS.bread);
    expect(result.current.config.cheese).toEqual(DEFAULT_INGREDIENTS.cheese);
  });

  it('reads valid config from storage on mount', async () => {
    const custom = {
      ...DEFAULT_INGREDIENTS,
      bread: ['Rye', 'Sourdough', 'White'],
    };
    await AsyncStorage.setItem('ucheez-ingredients-v1', JSON.stringify(custom));

    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.config.bread).toEqual(['Rye', 'Sourdough', 'White']);
  });

  it('falls back to defaults for corrupt JSON in storage', async () => {
    await AsyncStorage.setItem('ucheez-ingredients-v1', 'NOT_JSON{{{{');
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.config.bread).toEqual(DEFAULT_INGREDIENTS.bread);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[ucheez]'));
    warnSpy.mockRestore();
  });

  it('falls back to defaults when a category has fewer than MIN_ITEMS_PER_CATEGORY items', async () => {
    const invalid = {
      ...DEFAULT_INGREDIENTS,
      bread: ['Sourdough'], // only 1 item
    };
    await AsyncStorage.setItem('ucheez-ingredients-v1', JSON.stringify(invalid));
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.config.bread).toEqual(DEFAULT_INGREDIENTS.bread);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('falls back to defaults when a category is missing', async () => {
    const { bread: _omit, ...withoutBread } = DEFAULT_INGREDIENTS;
    await AsyncStorage.setItem('ucheez-ingredients-v1', JSON.stringify(withoutBread));
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.config.bread).toEqual(DEFAULT_INGREDIENTS.bread);
    warnSpy.mockRestore();
  });

  it('updateCategory persists to storage and updates state', async () => {
    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.updateCategory('bread', ['Rye', 'Brioche', 'White']);
    });

    expect(result.current.config.bread).toEqual(['Rye', 'Brioche', 'White']);
    const stored = JSON.parse((await AsyncStorage.getItem('ucheez-ingredients-v1')) ?? '{}');
    expect(stored.bread).toEqual(['Rye', 'Brioche', 'White']);
  });

  it('updateCategory falls back to defaults if given fewer than MIN_ITEMS_PER_CATEGORY', async () => {
    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.updateCategory('bread', ['Sourdough']); // only 1
    });

    // Should fall back to defaults for that category
    expect(result.current.config.bread).toEqual(DEFAULT_INGREDIENTS.bread);
  });

  it('resetCategory restores a single category to defaults', async () => {
    const custom = { ...DEFAULT_INGREDIENTS, bread: ['Rye', 'Ciabatta', 'White'] };
    await AsyncStorage.setItem('ucheez-ingredients-v1', JSON.stringify(custom));

    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.config.bread).toEqual(['Rye', 'Ciabatta', 'White']);

    await act(async () => {
      await result.current.resetCategory('bread');
    });

    expect(result.current.config.bread).toEqual(DEFAULT_INGREDIENTS.bread);
    // Other categories unchanged
    expect(result.current.config.cheese).toEqual(DEFAULT_INGREDIENTS.cheese);
  });

  it('MIN_ITEMS_PER_CATEGORY is respected: all default categories meet it', () => {
    for (const cat of ['bread', 'cheese', 'meat', 'extra'] as const) {
      expect(DEFAULT_INGREDIENTS[cat].length).toBeGreaterThanOrEqual(MIN_ITEMS_PER_CATEGORY);
    }
  });

  it('replaceConfig persists all categories atomically', async () => {
    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const custom: typeof DEFAULT_INGREDIENTS = {
      bread: ['Rye', 'Sourdough', 'White'],
      cheese: ['Cheddar', 'Gruyere'],
      meat: ['Ham', 'Turkey'],
      extra: ['Pickles', 'Hot Sauce'],
    };

    await act(async () => {
      await result.current.replaceConfig(custom);
    });

    // All categories reflect the new values
    expect(result.current.config.bread).toEqual(custom.bread);
    expect(result.current.config.cheese).toEqual(custom.cheese);
    expect(result.current.config.meat).toEqual(custom.meat);
    expect(result.current.config.extra).toEqual(custom.extra);

    // Full config is written to storage
    const stored = JSON.parse((await AsyncStorage.getItem('ucheez-ingredients-v1')) ?? '{}');
    expect(stored).toEqual(custom);
  });

  it('replaceConfig does not lose any category (regression: serial updateCategory overwrote prior changes)', async () => {
    const { result } = renderHook(() => useIngredientConfig());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const modified: typeof DEFAULT_INGREDIENTS = {
      bread: ['Rye', 'Ciabatta'],
      cheese: ['Swiss', 'Pepper Jack'],
      meat: ['Prosciutto', 'Salami'],
      extra: ['Arugula', 'Fig Jam'],
    };

    await act(async () => {
      await result.current.replaceConfig(modified);
    });

    // Every single category must survive — not just the last one
    expect(result.current.config.bread).toEqual(modified.bread);
    expect(result.current.config.cheese).toEqual(modified.cheese);
    expect(result.current.config.meat).toEqual(modified.meat);
    expect(result.current.config.extra).toEqual(modified.extra);
  });
});
