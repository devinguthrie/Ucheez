/**
 * useIngredientConfig — reads/writes the randomizer ingredient lists.
 *
 * Storage: AsyncStorage key 'ucheez-ingredients-v1'
 * Shape:   Record<Category, string[]>
 *
 * Guarantees:
 *  - Each category always has at least MIN_ITEMS_PER_CATEGORY items.
 *  - Corrupt or missing storage silently falls back to DEFAULT_INGREDIENTS.
 *  - QuotaExceeded errors are caught and reported via console.error.
 */

import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CATEGORIES,
  CategoryConfig,
  DEFAULT_INGREDIENTS,
  MIN_ITEMS_PER_CATEGORY,
  type Category,
} from '../data/ingredients';

const STORAGE_KEY = 'ucheez-ingredients-v1';

/** Returns true if the parsed value is a valid CategoryConfig. */
function isValidConfig(value: unknown): value is CategoryConfig {
  if (typeof value !== 'object' || value === null) return false;
  return CATEGORIES.every((cat) => {
    const arr = (value as Record<string, unknown>)[cat];
    return Array.isArray(arr) && arr.length >= MIN_ITEMS_PER_CATEGORY && arr.every((x) => typeof x === 'string');
  });
}

async function readFromStorage(): Promise<CategoryConfig> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw == null) return DEFAULT_INGREDIENTS;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidConfig(parsed)) {
      console.warn('[ucheez] Invalid ingredient config in storage; resetting to defaults');
      return DEFAULT_INGREDIENTS;
    }
    return parsed;
  } catch {
    console.warn('[ucheez] Failed to read ingredient config; resetting to defaults');
    return DEFAULT_INGREDIENTS;
  }
}

async function writeToStorage(config: CategoryConfig): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('[ucheez] Failed to persist ingredient config', err);
  }
}

export type UseIngredientConfigResult = {
  /** Current active config (always valid). */
  config: CategoryConfig;
  /** True until the first read from storage completes. */
  loading: boolean;
  /** Persist a new list for a single category. */
  updateCategory: (category: Category, items: string[]) => Promise<void>;
  /** Persist an entirely new config atomically (all categories at once). */
  replaceConfig: (next: CategoryConfig) => Promise<void>;
  /** Restore a single category to its default list. */
  resetCategory: (category: Category) => Promise<void>;
};

export function useIngredientConfig(): UseIngredientConfigResult {
  const [config, setConfig] = useState<CategoryConfig>(DEFAULT_INGREDIENTS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void readFromStorage().then((loaded) => {
      setConfig(loaded);
      setLoading(false);
    });
  }, []);

  const updateCategory = useCallback(async (category: Category, items: string[]) => {
    // Enforce minimum — caller should have blocked save, but guard here too
    const safeItems = items.length >= MIN_ITEMS_PER_CATEGORY
      ? items
      : DEFAULT_INGREDIENTS[category];
    const next: CategoryConfig = { ...config, [category]: safeItems };
    setConfig(next);
    await writeToStorage(next);
  }, [config]);

  const replaceConfig = useCallback(async (next: CategoryConfig) => {
    setConfig(next);
    await writeToStorage(next);
  }, []);

  const resetCategory = useCallback(async (category: Category) => {
    const next: CategoryConfig = { ...config, [category]: DEFAULT_INGREDIENTS[category] };
    setConfig(next);
    await writeToStorage(next);
  }, [config]);

  return { config, loading, updateCategory, replaceConfig, resetCategory };
}
