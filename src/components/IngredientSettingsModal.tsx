/**
 * IngredientSettingsModal — allows the user to configure which ingredients
 * appear on each slot wheel.
 *
 * Structure:
 *   - Tabs at the top: Bread | Cheese | Meat | Extra
 *   - Body: TransferList for the active tab's items
 *   - Footer: Save button (disabled if any category has < MIN_ITEMS_PER_CATEGORY enabled)
 *             × dismiss button (discards all changes)
 *
 * Works on a DRAFT copy of config — live config is only updated on Save.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { initialWindowMetrics } from 'react-native-safe-area-context';
import { colors, fontSizes, radii, spacing } from '../constants/theme';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  CategoryConfig,
  DEFAULT_INGREDIENTS,
  MIN_ITEMS_PER_CATEGORY,
  type Category,
} from '../data/ingredients';
import { TransferList } from './TransferList';

type Props = {
  visible: boolean;
  config: CategoryConfig;
  onSave: (updated: CategoryConfig) => void;
  onDismiss: () => void;
};

type DraftState = {
  enabled: Record<Category, string[]>;
  disabled: Record<Category, string[]>;
};

function buildDraft(config: CategoryConfig): DraftState {
  const enabled = {} as Record<Category, string[]>;
  const disabled = {} as Record<Category, string[]>;
  for (const cat of CATEGORIES) {
    enabled[cat] = [...config[cat]];
    // Items in defaults but not in config are "disabled"
    disabled[cat] = DEFAULT_INGREDIENTS[cat].filter((item) => !config[cat].includes(item));
  }
  return { enabled, disabled };
}

export function IngredientSettingsModal({ visible, config, onSave, onDismiss }: Props) {
  const [activeTab, setActiveTab] = useState<Category>('bread');
  const [draft, setDraft] = useState<DraftState>(() => buildDraft(config));

  // When modal opens, reset draft to current config
  useEffect(() => {
    if (visible) {
      setDraft(buildDraft(config));
      setActiveTab('bread');
    }
  }, [visible, config]);

  const handleTransferChange = useCallback(
    (enabled: string[], disabled: string[]) => {
      setDraft((prev) => ({
        enabled: { ...prev.enabled, [activeTab]: enabled },
        disabled: { ...prev.disabled, [activeTab]: disabled },
      }));
    },
    [activeTab],
  );

  function handleSave() {
    const updated: CategoryConfig = {
      bread:  draft.enabled.bread,
      cheese: draft.enabled.cheese,
      meat:   draft.enabled.meat,
      extra:  draft.enabled.extra,
    };
    onSave(updated);
  }

  // Save is blocked if any enabled category has < MIN_ITEMS_PER_CATEGORY
  const canSave = CATEGORIES.every(
    (cat) => draft.enabled[cat].length >= MIN_ITEMS_PER_CATEGORY,
  );

  const invalidCategories = CATEGORIES.filter(
    (cat) => draft.enabled[cat].length < MIN_ITEMS_PER_CATEGORY,
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: (initialWindowMetrics?.insets.bottom ?? 0) + spacing.md }]}>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Ingredient Settings</Text>
            <Pressable
              style={({ pressed }) => [styles.dismissBtn, pressed && styles.dismissBtnPressed]}
              onPress={onDismiss}
              accessibilityRole="button"
              accessibilityLabel="Dismiss settings"
            >
              <Text style={styles.dismissText}>✕</Text>
            </Pressable>
          </View>

          {/* Category tabs */}
          <View style={styles.tabs} accessibilityRole="tablist">
            {CATEGORIES.map((cat) => {
              const isActive = cat === activeTab;
              const isInvalid = invalidCategories.includes(cat);
              return (
                <Pressable
                  key={cat}
                  style={({ pressed }) => [
                    styles.tab,
                    isActive && styles.tabActive,
                    pressed && !isActive && styles.tabPressed,
                  ]}
                  onPress={() => setActiveTab(cat)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`${CATEGORY_LABELS[cat]}${isInvalid ? ', needs more items' : ''}`}
                >
                  <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                    {CATEGORY_LABELS[cat]}
                  </Text>
                  {isInvalid && <Text style={styles.tabErrorDot}>•</Text>}
                </Pressable>
              );
            })}
          </View>

          {/* Transfer list body */}
          <View style={styles.body}>
            <TransferList
              enabled={draft.enabled[activeTab]}
              disabled={draft.disabled[activeTab]}
              onChange={handleTransferChange}
              defaultItems={DEFAULT_INGREDIENTS[activeTab]}
            />
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            {!canSave && (
              <Text style={styles.footerError}>
                {invalidCategories.map((c) => CATEGORY_LABELS[c]).join(', ')} need
                {invalidCategories.length === 1 ? 's' : ''} at least {MIN_ITEMS_PER_CATEGORY} items
              </Text>
            )}
            <Pressable
              style={({ pressed }) => [
                styles.saveBtn,
                !canSave && styles.saveBtnDisabled,
                pressed && canSave && styles.saveBtnPressed,
              ]}
              onPress={handleSave}
              disabled={!canSave}
              accessibilityRole="button"
              accessibilityLabel="Save ingredient settings"
              accessibilityState={{ disabled: !canSave }}
            >
              <Text style={[styles.saveBtnText, !canSave && styles.saveBtnTextDisabled]}>
                Save
              </Text>
            </Pressable>
          </View>

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(26,20,16,0.85)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.borderEmphasis,
    paddingBottom: spacing.md,
    height: '78%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    color: colors.text,
    fontSize: fontSizes.md,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  dismissBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: 'rgba(245,234,208,0.08)',
  },
  dismissBtnPressed: {
    opacity: 0.6,
  },
  dismissText: {
    color: colors.text,
    fontSize: fontSizes.md,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 2,
  },
  tabActive: {
    backgroundColor: 'rgba(245,200,66,0.12)',
    borderColor: colors.accent,
  },
  tabPressed: {
    backgroundColor: 'rgba(245,234,208,0.06)',
  },
  tabText: {
    color: colors.textSecondary,
    fontSize: fontSizes.xs,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.accent,
  },
  tabErrorDot: {
    color: colors.error,
    fontSize: 10,
    lineHeight: 14,
  },
  body: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    minHeight: 220,
  },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  footerError: {
    color: colors.error,
    fontSize: fontSizes.xs,
    textAlign: 'center',
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    backgroundColor: 'rgba(232,134,10,0.3)',
  },
  saveBtnPressed: {
    opacity: 0.8,
  },
  saveBtnText: {
    color: colors.background,
    fontSize: fontSizes.md,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  saveBtnTextDisabled: {
    color: 'rgba(26,20,16,0.4)',
  },
});
