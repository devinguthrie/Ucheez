/**
 * SlotWheel — a single spinning drum showing ingredient options.
 *
 * Physics: uses Animated.Value + requestAnimationFrame-style easing via
 * Animated.timing with a custom easing curve for the "overshoot-settle" feel.
 * Respects `AccessibilityInfo.isReduceMotionEnabled()` — snaps instantly when on.
 *
 * ASCII state machine:
 *
 *   ┌─────────┐
 *   │  IDLE   │◄────────────────────────────┐
 *   └────┬────┘                             │
 *        │ spin() called + !locked          │
 *        ▼                                  │
 *   ┌──────────┐                            │
 *   │ SPINNING │                            │
 *   └────┬─────┘                            │
 *        │ animation ends                   │
 *        ▼                                  │
 *   ┌──────────┐                            │
 *   │ SETTLING │  ─── onSpinComplete() ─────┘
 *   └──────────┘
 *
 *   [LOCKED] overlays all states — spin() is a no-op.
 */

import React, { useCallback, useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, fontSizes, radii, spacing } from '../constants/theme';
import { getIngredientIcon } from '../data/ingredientIcons';

// Height of each item cell in the drum
export const ITEM_HEIGHT = 96;
// Number of extra "phantom" loops before landing for the spinning illusion
const SPIN_EXTRA_LOOPS = 3;
// Animation durations in ms
const SPIN_DURATION_MS = 1400;
const INSTANT_DURATION_MS = 50;

type Props = {
  /** All available items for this category. Must have length >= 1. */
  items: string[];
  /** Index within items[] to land on. Parent controls the target. */
  targetIndex: number;
  /** Category label shown above the drum. */
  label: string;
  /** Whether this wheel is locked (ignores spin commands). */
  locked: boolean;
  /**
   * Called by parent to trigger the spin animation.
   * Returns a promise that resolves when the animation settles.
   * If locked, resolves immediately.
   */
  spinRef: React.MutableRefObject<((targetIdx: number) => Promise<void>) | null>;
};

export function SlotWheel({ items, targetIndex, label, locked, spinRef }: Props) {
  // Animated value represents the Y offset of the drum in pixels.
  // 0 = first item centred; -(n * ITEM_HEIGHT) = n-th item centred.
  const translateY = useRef(new Animated.Value(-(targetIndex * ITEM_HEIGHT))).current;

  // Build the infinite-loop list: repeat items enough times that the
  // overshoot animation never shows a gap.
  const extendedItems = [
    ...items, ...items, ...items, ...items,
    ...items, ...items, ...items, ...items,
  ];
  const loopLength = items.length;

  // Snap the drum to the current targetIndex without animation
  const snapToIndex = useCallback((idx: number) => {
    translateY.setValue(-(idx * ITEM_HEIGHT));
  }, [translateY]);

  // On targetIndex change without spin (e.g. items list change), snap immediately
  useEffect(() => {
    snapToIndex(targetIndex);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  // Expose spin function via ref so the parent can call it.
  // Accepts the target index as a parameter so the animation always uses the
  // exact same index the parent computed — avoids stale-closure mismatches
  // caused by React's async state batching.
  useEffect(() => {
    spinRef.current = async (idx: number) => {
      if (locked) return;

      const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();

      if (reduceMotion) {
        snapToIndex(idx);
        return;
      }

      // Start from a "wound up" position several loops before the target
      const startOffset = SPIN_EXTRA_LOOPS * loopLength;
      const from = -((startOffset + idx) * ITEM_HEIGHT) + loopLength * ITEM_HEIGHT;
      const to = -(idx * ITEM_HEIGHT);

      // Jump to the wound-up start position instantly
      translateY.setValue(from);

      await new Promise<void>((resolve) => {
        Animated.timing(translateY, {
          toValue: to,
          duration: SPIN_DURATION_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(() => resolve());
      });
    };
  }, [locked, loopLength, translateY, snapToIndex]);

  // Guard: if items is empty, render an error state
  if (items.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No items</Text>
      </View>
    );
  }

  const icon = getIngredientIcon(items[targetIndex] ?? items[0]);
  const currentName = items[targetIndex] ?? items[0];

  return (
    <View style={styles.wheel}>
      {/* Category label */}
      <Text style={styles.label} numberOfLines={1}>{label}</Text>

      {/* Drum window — clips to one item height */}
      <View style={styles.drumWindow}>
        {/* Gradient fade overlays (top + bottom) */}
        <View style={styles.fadeTop} pointerEvents="none" />
        <View style={styles.fadeBottom} pointerEvents="none" />

        {/* The drum strip */}
        <Animated.View style={[styles.drum, { transform: [{ translateY }] }]}>
          {extendedItems.map((name, i) => {
            const ico = getIngredientIcon(name);
            return (
              <View key={`${name}-${i}`} style={styles.drumItem}>
                <Svg
                  width={40}
                  height={40}
                  viewBox="0 0 40 40"
                  accessibilityLabel={name}
                  accessibilityRole="image"
                >
                  {ico.paths.map((p, pi) => (
                    <Path key={pi} d={p.d} fill={p.fill} />
                  ))}
                </Svg>
                <Text style={styles.itemLabel} numberOfLines={1}>{name}</Text>
              </View>
            );
          })}
        </Animated.View>

        {/* Selection highlight ring */}
        <View style={styles.selectionRing} pointerEvents="none" />
      </View>

      {/* Screen-reader accessible label of currently selected item */}
      <View accessible accessibilityLabel={`${label}: ${currentName}`} style={styles.srOnly} />
    </View>
  );
}

const DRUM_WINDOW_HEIGHT = ITEM_HEIGHT;

const styles = StyleSheet.create({
  wheel: {
    alignItems: 'center',
    width: 96,
    position: 'relative',
  },
  label: {
    color: colors.textSecondary,
    fontSize: fontSizes.xs,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  drumWindow: {
    height: DRUM_WINDOW_HEIGHT,
    width: 86,
    overflow: 'hidden',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    position: 'relative',
  },
  fadeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 20,
    backgroundColor: 'rgba(26,20,16,0.6)',
    zIndex: 2,
  },
  fadeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 20,
    backgroundColor: 'rgba(26,20,16,0.6)',
    zIndex: 2,
  },
  drum: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  drumItem: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  itemLabel: {
    color: colors.text,
    fontSize: 9,
    textAlign: 'center',
    lineHeight: 11,
  },
  selectionRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.accent,
    zIndex: 3,
  },
  emptyContainer: {
    width: 72,
    height: DRUM_WINDOW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.error,
  },
  emptyText: {
    color: colors.error,
    fontSize: fontSizes.xs,
  },
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    opacity: 0,
  },
});
