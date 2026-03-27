/**
 * TimePickerModal validation tests.
 *
 * Tests the "handleConfirm" validation logic (past date rejection, future date accepted).
 * We use Platform.OS = 'ios' so the Modal wraps the picker and we can interact with buttons.
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Platform } from 'react-native';

// Force iOS rendering path so the Modal+confirm button is rendered.
// jest-expo resolves Platform through its own react-native mock, not via the
// Libraries path, so the reliable approach is to mutate the exported object.
beforeAll(() => {
  Object.defineProperty(Platform, 'OS', { value: 'ios', writable: true, configurable: true });
});

jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  const { View } = require('react-native');
  // Minimal stub — the real picker is a native module; we just need it to render
  return ({ testID }: { testID?: string }) => React.createElement(View, { testID: testID ?? 'date-picker' });
});

import { TimePickerModal } from '../src/components/TimePickerModal';

const FUTURE_DATE = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

function renderModal(overrides?: Partial<React.ComponentProps<typeof TimePickerModal>>) {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  const utils = render(
    <TimePickerModal
      visible={true}
      currentDate={FUTURE_DATE}
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...overrides}
    />
  );
  return { ...utils, onConfirm, onCancel };
}

describe('TimePickerModal validation', () => {
  it('calls onConfirm when a valid future date is confirmed', () => {
    const { getByText, onConfirm } = renderModal();
    fireEvent.press(getByText('Set Reminder'));
    expect(onConfirm).toHaveBeenCalledWith(expect.any(Date));
    expect(onConfirm.mock.calls[0][0] > new Date()).toBe(true);
  });

  it('does NOT call onConfirm for a past date and shows error message', () => {
    const PAST_DATE = new Date(Date.now() - 60 * 60 * 1000);
    const { getByText, onConfirm } = renderModal({ currentDate: PAST_DATE });
    fireEvent.press(getByText('Set Reminder'));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(getByText('Please pick a future date.')).toBeTruthy();
  });

  it('does NOT call onConfirm for exactly-now boundary (not strictly future)', () => {
    // We cannot pass literally "now" since it becomes past during test execution;
    // instead we use a date 1 ms in the past to confirm the <= boundary.
    const JUST_PAST = new Date(Date.now() - 1);
    const { getByText, onConfirm } = renderModal({ currentDate: JUST_PAST });
    fireEvent.press(getByText('Set Reminder'));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('calls onCancel when the Cancel button is pressed', () => {
    const { getByText, onCancel } = renderModal();
    fireEvent.press(getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('does not render when visible=false', () => {
    const { queryByText } = renderModal({ visible: false });
    expect(queryByText('Set Next Reminder')).toBeNull();
  });
});
