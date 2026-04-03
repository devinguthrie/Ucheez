/**
 * TransferList — shows two columns: enabled items (left) and disabled items (right).
 * Users can tap items to move them between columns, and type in the input to add new items.
 *
 * Accessible: each item is a button with a clear label.
 */

import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, fontSizes, radii, spacing } from '../constants/theme';
import { MIN_ITEMS_PER_CATEGORY } from '../data/ingredients';

type Props = {
  /** Items currently in the active (enabled) list. */
  enabled: string[];
  /** Items currently in the inactive (disabled) list. */
  disabled: string[];
  onChange: (enabled: string[], disabled: string[]) => void;
  /**
   * The original default items for this category. Items NOT found here are
   * custom-added and can be permanently deleted via long-press.
   */
  defaultItems?: string[];
};

export function TransferList({ enabled, disabled, onChange, defaultItems }: Props) {
  const [inputValue, setInputValue] = useState('');

  function isCustom(name: string): boolean {
    return defaultItems != null && !defaultItems.includes(name);
  }

  function handleAdd() {
    const trimmed = inputValue.trim();
    if (trimmed.length === 0) return;
    // Case-insensitive duplicate check across both lists
    const allNames = [...enabled, ...disabled].map((n) => n.toLowerCase());
    if (allNames.includes(trimmed.toLowerCase())) {
      setInputValue('');
      return;
    }
    onChange([trimmed, ...enabled], disabled);
    setInputValue('');
  }

  function moveToDisabled(name: string) {
    // Block if removing would drop below minimum
    if (enabled.length <= MIN_ITEMS_PER_CATEGORY) return;
    onChange(
      enabled.filter((n) => n !== name),
      [name, ...disabled],
    );
  }

  function moveToEnabled(name: string) {
    onChange(
      [...enabled, name],
      disabled.filter((n) => n !== name),
    );
  }

  function enableAll() {
    onChange([...enabled, ...disabled], []);
  }

  function disableAll() {
    if (enabled.length <= MIN_ITEMS_PER_CATEGORY) return;
    const keep = enabled.slice(0, MIN_ITEMS_PER_CATEGORY);
    const move = enabled.slice(MIN_ITEMS_PER_CATEGORY);
    onChange(keep, [...move, ...disabled]);
  }

  function confirmDelete(name: string, fromEnabled: boolean) {
    Alert.alert(
      'Delete ingredient',
      `Remove "${name}" permanently?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (fromEnabled) {
              onChange(enabled.filter((n) => n !== name), disabled);
            } else {
              onChange(enabled, disabled.filter((n) => n !== name));
            }
          },
        },
      ],
    );
  }

  const canRemove = enabled.length > MIN_ITEMS_PER_CATEGORY;
  const allEnabled = disabled.length === 0;
  const allDisabled = enabled.length <= MIN_ITEMS_PER_CATEGORY;

  return (
    <View style={styles.container}>
      {/* Add custom ingredient input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={inputValue}
          onChangeText={setInputValue}
          placeholder="Add ingredient…"
          placeholderTextColor={colors.textSecondary}
          returnKeyType="done"
          onSubmitEditing={handleAdd}
          accessibilityLabel="Add custom ingredient"
          autoCapitalize="words"
          maxLength={40}
        />
        <Pressable
          style={({ pressed }) => [styles.addBtn, pressed && styles.addBtnPressed]}
          onPress={handleAdd}
          accessibilityRole="button"
          accessibilityLabel="Add"
          disabled={inputValue.trim().length === 0}
        >
          <Text style={styles.addBtnText}>+</Text>
        </Pressable>
      </View>

      {/* Two-column body */}
      <View style={styles.columnsRow}>
        {/* Enabled column */}
        <View style={styles.column}>
          <View style={styles.columnHeaderRow}>
            <Text style={styles.columnHeader}>ENABLED</Text>
            <Pressable
              onPress={enableAll}
              accessibilityRole="checkbox"
              accessibilityLabel="Enable all ingredients"
              accessibilityState={{ checked: allEnabled }}
              disabled={allEnabled}
            >
              <Text style={styles.allCheckboxText}>{allEnabled ? '☑' : '☐'}</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.columnScroll} showsVerticalScrollIndicator={false}>
            {enabled.map((name) => {
              const canDeleteThis = isCustom(name) && canRemove;
              return (
                <Pressable
                  key={name}
                  style={({ pressed }) => [
                    styles.item,
                    styles.itemEnabled,
                    (!canRemove) && styles.itemDisabledGhost,
                    pressed && canRemove && styles.itemPressed,
                  ]}
                  onPress={() => moveToDisabled(name)}
                  onLongPress={() => canDeleteThis && confirmDelete(name, true)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${name} from enabled list`}
                  accessibilityHint={canDeleteThis ? 'Long press to delete permanently' : undefined}
                  disabled={!canRemove}
                >
                  <Text style={styles.itemText} numberOfLines={1}>{name}</Text>
                  {canRemove && <Text style={styles.itemArrow}>→</Text>}
                </Pressable>
              );
            })}
          </ScrollView>
          {!canRemove && (
            <Text style={styles.minWarning}>Min {MIN_ITEMS_PER_CATEGORY} required</Text>
          )}
        </View>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Disabled column */}
        <View style={styles.column}>
          <View style={styles.columnHeaderRow}>
            <Text style={styles.columnHeader}>DISABLED</Text>
            <Pressable
              onPress={disableAll}
              accessibilityRole="checkbox"
              accessibilityLabel="Disable all ingredients"
              accessibilityState={{ checked: allDisabled }}
              disabled={allDisabled}
            >
              <Text style={styles.allCheckboxText}>{allDisabled ? '☑' : '☐'}</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.columnScroll} showsVerticalScrollIndicator={false}>
            {disabled.length === 0 && (
              <Text style={styles.emptyHint}>None disabled</Text>
            )}
            {disabled.map((name) => {
              const canDeleteThis = isCustom(name);
              return (
                <Pressable
                  key={name}
                  style={({ pressed }) => [
                    styles.item,
                    styles.itemDisabled,
                    pressed && styles.itemPressed,
                  ]}
                  onPress={() => moveToEnabled(name)}
                  onLongPress={() => canDeleteThis && confirmDelete(name, false)}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${name} back to enabled list`}
                  accessibilityHint={canDeleteThis ? 'Long press to delete permanently' : undefined}
                >
                  <Text style={styles.itemArrow}>←</Text>
                  <Text style={[styles.itemText, styles.itemTextMuted]} numberOfLines={1}>{name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inputRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  input: {
    flex: 1,
    height: 40,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    color: colors.text,
    paddingHorizontal: spacing.sm,
    fontSize: fontSizes.sm,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnPressed: {
    opacity: 0.7,
  },
  addBtnText: {
    color: colors.background,
    fontSize: fontSizes.lg,
    fontWeight: '700',
    lineHeight: 22,
  },
  columnsRow: {
    flexDirection: 'row',
    flex: 1,
    gap: 0,
  },
  column: {
    flex: 1,
  },
  columnHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  columnHeader: {
    color: colors.textSecondary,
    fontSize: fontSizes.xs,
    letterSpacing: 1.5,
  },
  allCheckboxText: {
    color: colors.accent,
    fontSize: fontSizes.lg,
    padding: spacing.sm,
  },
  columnScroll: {
    flex: 1,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    marginBottom: 2,
    gap: spacing.xs,
  },
  itemEnabled: {
    backgroundColor: 'rgba(245,200,66,0.08)',
  },
  itemDisabled: {
    backgroundColor: colors.card,
  },
  itemDisabledGhost: {
    opacity: 0.4,
  },
  itemPressed: {
    opacity: 0.6,
  },
  itemText: {
    flex: 1,
    color: colors.text,
    fontSize: fontSizes.sm,
  },
  itemTextMuted: {
    color: colors.textSecondary,
  },
  itemArrow: {
    color: colors.accent,
    fontSize: fontSizes.sm,
    fontWeight: '700',
  },
  divider: {
    width: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.xs,
  },
  minWarning: {
    color: colors.error,
    fontSize: fontSizes.xs,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  emptyHint: {
    color: colors.textSecondary,
    fontSize: fontSizes.xs,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
