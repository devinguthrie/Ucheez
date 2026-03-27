/**
 * TimePickerModal — lets the user pick a new notification date/time.
 *
 * Android: uses the imperative DateTimePickerAndroid.open() API instead of
 * rendering <DateTimePicker> as a component. The declarative component triggers
 * a "Cannot read property 'dismiss' of undefined" crash on unmount because
 * React tears down the component while the native dialog is still cleaning up.
 * The imperative API has no React lifecycle and avoids this entirely.
 * We chain two dialogs: date first, then time.
 *
 * iOS: slide-up sheet with spinner, same as before.
 */
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { colors, fontSizes, radii, spacing } from '../constants/theme';

type Props = {
  visible: boolean;
  currentDate: Date;
  onConfirm: (newDate: Date) => void;
  onCancel: () => void;
};

// Android: open imperative date→time chain when visible becomes true.
// Fires onConfirm / onCancel and never touches React component state.
function useAndroidPicker(
  visible: boolean,
  currentDate: Date,
  onConfirm: (d: Date) => void,
  onCancel: () => void,
) {
  useEffect(() => {
    if (Platform.OS !== 'android' || !visible) return;

    const minDate = new Date();

    DateTimePickerAndroid.open({
      value: currentDate,
      mode: 'date',
      minimumDate: minDate,
      onChange: (dateEvent, pickedDate) => {
        if (dateEvent.type === 'dismissed') {
          onCancel();
          return;
        }
        if (dateEvent.type !== 'set' || !pickedDate) return;

        // Chain: open time picker with the chosen date
        DateTimePickerAndroid.open({
          value: pickedDate,
          mode: 'time',
          onChange: (timeEvent, pickedTime) => {
            if (timeEvent.type === 'dismissed') {
              onCancel();
              return;
            }
            if (timeEvent.type !== 'set' || !pickedTime) return;

            if (pickedTime <= new Date()) {
              onCancel(); // past datetime — cancel silently
            } else {
              onConfirm(pickedTime);
            }
          },
        });
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
}

export function TimePickerModal({ visible, currentDate, onConfirm, onCancel }: Props) {
  // Android: handled imperatively — render nothing
  useAndroidPicker(
    Platform.OS === 'android' ? visible : false,
    currentDate,
    onConfirm,
    onCancel,
  );
  if (Platform.OS === 'android') return null;

  // iOS: slide-up sheet with spinner
  return (
    <IOSPickerSheet
      visible={visible}
      currentDate={currentDate}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

// Separate component so iOS state is fully isolated from Android path
function IOSPickerSheet({ visible, currentDate, onConfirm, onCancel }: Props) {
  const [selected, setSelected] = useState<Date>(currentDate);
  const [error, setError] = useState<string | null>(null);

  function handleChange(_event: DateTimePickerEvent, date?: Date) {
    if (!date) return;
    setSelected(date);
    setError(null);
  }

  function handleConfirm() {
    if (selected <= new Date()) {
      setError('Please pick a future date.');
      return;
    }
    setError(null);
    onConfirm(selected);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Set Next Reminder</Text>

          <DateTimePicker
            value={selected}
            mode="datetime"
            display="spinner"
            minimumDate={new Date()}
            onChange={handleChange}
            style={styles.picker}
            textColor={colors.text}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.buttons}>
            <Pressable style={styles.btnCancel} onPress={onCancel}>
              <Text style={styles.btnCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.btnConfirm} onPress={handleConfirm}>
              <Text style={styles.btnConfirmText}>Set Reminder</Text>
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
    backgroundColor: 'rgba(26,20,16,0.8)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderTopWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  title: {
    fontSize: fontSizes.lg,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  picker: {
    alignSelf: 'stretch',
  },
  error: {
    color: colors.error,
    fontSize: fontSizes.sm,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  buttons: {
    flexDirection: 'row',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  btnCancel: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  btnCancelText: {
    color: colors.textSecondary,
    fontSize: fontSizes.md,
    fontWeight: '600',
  },
  btnConfirm: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  btnConfirmText: {
    color: colors.surfaceLight,
    fontSize: fontSizes.md,
    fontWeight: '700',
  },
});
