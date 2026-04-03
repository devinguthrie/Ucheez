/**
 * InspirationRandomizer — the slot-machine ingredient picker.
 *
 * Renders 4 SlotWheels (bread, cheese, meat, extra), a Spin button,
 * per-wheel lock toggles, and a ⚙ settings button that opens
 * IngredientSettingsModal.
 *
 * Parent receives the randomizer's own config via useIngredientConfig so
 * settings persist across overlay opens.
 */

import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, fontSizes, radii, spacing } from '../constants/theme';
import { CATEGORIES, CATEGORY_LABELS, type Category, type CategoryConfig } from '../data/ingredients';
import { useIngredientConfig } from '../hooks/useIngredientConfig';
import { fetchCheezName } from '../services/GeminiService';
import { IngredientSettingsModal } from './IngredientSettingsModal';
import { SlotWheel } from './SlotWheel';

type SpinRef = React.MutableRefObject<((targetIdx: number) => Promise<void>) | null>;

function randomIndex(length: number): number {
  return Math.floor(Math.random() * length);
}

function buildInitialTargets(config: CategoryConfig): Record<Category, number> {
  const targets = {} as Record<Category, number>;
  for (const cat of CATEGORIES) {
    targets[cat] = randomIndex(config[cat].length);
  }
  return targets;
}

// ---------------------------------------------------------------------------
// Deterministic fallback name — used when the API is unavailable
// ---------------------------------------------------------------------------

const NAME_TEMPLATES: Array<(b: string, c: string, m: string, e: string) => string> = [
  (b, c)        => `The ${c} ${b} Melt`,
  (b, c, m)     => `${m} & ${c} on ${b}`,
  (_b, c, m, e) => `The ${e} ${c} with ${m}`,
  (b, c, _m, e) => `${c} Dream with ${e} on ${b}`,
  (_b, c, m)    => `Operation: ${m} ${c}`,
  (b, _c, m, e) => `The ${b} ${m} ${e} Stack`,
  (b, c, _m, e) => `${e} ${c} on ${b}`,
  (_b, c, _m, e) => `The ${c} & ${e} Special`,
  (b, c)        => `Classic ${c} on ${b}`,
  (_b, c, m, e) => `${m}, ${c} & ${e} Situation`,
];

function fallbackCheezName(bread: string, cheese: string, meat: string, extra: string): string {
  const key = `${bread}|${cheese}|${meat}|${extra}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return NAME_TEMPLATES[hash % NAME_TEMPLATES.length](bread, cheese, meat, extra);
}

export function InspirationRandomizer() {
  const { config, loading, updateCategory, replaceConfig } = useIngredientConfig();
  const [targets, setTargets] = useState<Record<Category, number> | null>(null);
  const [lockedWheels, setLockedWheels] = useState<Set<Category>>(new Set());
  const [spinning, setSpinning] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [cheezName, setCheezName] = useState<string | null>(null);

  // Once config loads, set initial targets
  const initialised = useRef(false);
  if (!loading && !initialised.current) {
    initialised.current = true;
    setTargets(buildInitialTargets(config));
  }

  // Refs to each wheel's spin function
  const spinRefs = useRef<Record<Category, SpinRef>>({
    bread:  { current: null },
    cheese: { current: null },
    meat:   { current: null },
    extra:  { current: null },
  });

  const allLocked = CATEGORIES.every((cat) => lockedWheels.has(cat));

  const handleSpin = useCallback(async () => {
    if (spinning || allLocked || targets === null) return;
    setSpinning(true);
    setCheezName(null);

    // Pick new targets for unlocked wheels
    const nextTargets = { ...targets };
    for (const cat of CATEGORIES) {
      if (!lockedWheels.has(cat)) {
        nextTargets[cat] = randomIndex(config[cat].length);
      }
    }
    setTargets(nextTargets);

    // Resolve the final ingredient names immediately so the API call
    // starts in parallel with the spin animation
    const bread  = config.bread[nextTargets.bread]   ?? config.bread[0];
    const cheese = config.cheese[nextTargets.cheese] ?? config.cheese[0];
    const meat   = config.meat[nextTargets.meat]     ?? config.meat[0];
    const extra  = config.extra[nextTargets.extra]   ?? config.extra[0];

    const controller = new AbortController();
    // Never throws — errors yield null
    const apiPromise: Promise<string | null> = fetchCheezName(
      bread, cheese, meat, extra, controller.signal,
    ).catch(() => null);

    // Run spin animations (~1400ms) concurrently with the API call
    await Promise.all(
      CATEGORIES.map((cat) => {
        if (lockedWheels.has(cat)) return Promise.resolve();
        return spinRefs.current[cat].current?.(nextTargets[cat]) ?? Promise.resolve();
      }),
    );

    // Wheels have settled. Wait up to 2 more seconds for the API before
    // unblocking the spin button. Never abort — if the API arrives late,
    // still update the name after the button is re-enabled.
    const nameResult = await Promise.race([
      apiPromise,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);

    if (nameResult !== null) {
      setCheezName(nameResult);
    } else {
      // Timeout won — show fallback immediately, still update if API arrives later
      setCheezName(fallbackCheezName(bread, cheese, meat, extra));
      apiPromise.then((name) => {
        if (name !== null) setCheezName(name);
      });
    }
    controller.abort(); // cancel only after we've decided we won't wait longer
    setSpinning(false);
  }, [spinning, allLocked, targets, config, lockedWheels]);

  function toggleLock(cat: Category) {
    setLockedWheels((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  }

  async function handleSettingsSave(updated: typeof config) {
    // Write all categories atomically — avoids stale-closure overwrites
    // that occur when calling updateCategory in a serial loop.
    await replaceConfig(updated);
    // Clamp targets to new list lengths, in case items were removed
    if (targets !== null) {
      const clamped = { ...targets };
      for (const cat of CATEGORIES) {
        if (clamped[cat] >= updated[cat].length) {
          clamped[cat] = 0;
        }
      }
      setTargets(clamped);
    }
    setSettingsVisible(false);
  }

  if (loading || targets === null) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>

      {/* Section header row */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>NEXT TIME TRY</Text>
        <Pressable
          style={({ pressed }) => [styles.settingsBtn, pressed && styles.settingsBtnPressed]}
          onPress={() => setSettingsVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Open ingredient settings"
        >
          <Text style={styles.settingsIcon}>⚙</Text>
        </Pressable>
      </View>

      {/* Wheels row */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.wheelsRow}
        scrollEnabled={false}
      >
        {CATEGORIES.map((cat) => (
          <View key={cat} style={styles.wheelCol}>
            <SlotWheel
              items={config[cat]}
              targetIndex={targets[cat]}
              label={CATEGORY_LABELS[cat]}
              locked={lockedWheels.has(cat)}
              spinRef={spinRefs.current[cat]}
            />
            {/* Lock toggle button */}
            <Pressable
              style={({ pressed }) => [
                styles.lockBtn,
                lockedWheels.has(cat) && styles.lockBtnActive,
                pressed && styles.lockBtnPressed,
              ]}
              onPress={() => toggleLock(cat)}
              accessibilityRole="togglebutton"
              accessibilityLabel={`${lockedWheels.has(cat) ? 'Unlock' : 'Lock'} ${CATEGORY_LABELS[cat]} wheel`}
              accessibilityState={{ checked: lockedWheels.has(cat) }}
            >
              <Text style={styles.lockBtnText}>
                {lockedWheels.has(cat) ? '🔒' : '🔓'}
              </Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>

      {/* Spin button */}
      <Pressable
        style={({ pressed }) => [
          styles.spinBtn,
          (spinning || allLocked) && styles.spinBtnDisabled,
          pressed && !(spinning || allLocked) && styles.spinBtnPressed,
        ]}
        onPress={() => void handleSpin()}
        disabled={spinning || allLocked}
        accessibilityRole="button"
        accessibilityLabel={allLocked ? 'All wheels locked — unlock a wheel to spin' : 'Spin for a new combo'}
        accessibilityState={{ disabled: spinning || allLocked }}
      >
        {spinning ? (
          <ActivityIndicator color={colors.background} size="small" />
        ) : (
          <Text style={[styles.spinBtnText, allLocked && styles.spinBtnTextDisabled]}>
            {allLocked ? 'Unlock a wheel to spin' : '🎰  Spin'}
          </Text>
        )}
      </Pressable>
      {/* Post-spin combo name */}
      {cheezName != null && (
        <View style={styles.nameRow}>
          <Text style={styles.nameText} numberOfLines={2}>{cheezName}</Text>
        </View>
      )}
      {/* Settings sheet — rendered outside scroll so it overlays correctly */}
      <IngredientSettingsModal
        visible={settingsVisible}
        config={config}
        onSave={(updated) => void handleSettingsSave(updated)}
        onDismiss={() => setSettingsVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  loadingContainer: {
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: fontSizes.xs,
    letterSpacing: 2,
    fontWeight: '600',
  },
  settingsBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: 'rgba(245,200,66,0.12)',
    borderWidth: 1,
    borderColor: colors.accent,
  },
  settingsBtnPressed: {
    backgroundColor: 'rgba(245,200,66,0.25)',
  },
  settingsIcon: {
    fontSize: 20,
    color: colors.accent,
  },
  wheelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingBottom: spacing.sm,
    width: '100%',
  },
  wheelCol: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  lockBtn: {
    width: 38,
    height: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  lockBtnActive: {
    backgroundColor: 'rgba(245,200,66,0.22)',
    borderColor: colors.accent,
  },
  lockBtnPressed: {
    opacity: 0.6,
  },
  lockBtnText: {
    fontSize: 14,
  },
  spinBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  spinBtnDisabled: {
    backgroundColor: 'rgba(232,134,10,0.3)',
  },
  spinBtnPressed: {
    opacity: 0.85,
  },
  spinBtnText: {
    color: colors.background,
    fontSize: fontSizes.md,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  spinBtnTextDisabled: {
    color: 'rgba(26,20,16,0.4)',
  },
  nameRow: {
    marginTop: spacing.sm,
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  nameText: {
    color: colors.accent,
    fontSize: fontSizes.sm,
    fontFamily: 'PlayfairDisplay_700Bold_Italic',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
});
