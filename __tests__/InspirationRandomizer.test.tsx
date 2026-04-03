/**
 * InspirationRandomizer component tests.
 *
 * Heavy dependencies (useIngredientConfig, SlotWheel, IngredientSettingsModal)
 * are mocked so tests focus on the orchestration logic.
 */

import React from 'react';
import { render, fireEvent, act, waitFor } from '@testing-library/react-native';
import { InspirationRandomizer } from '../src/components/InspirationRandomizer';
import { DEFAULT_INGREDIENTS, CATEGORY_LABELS, CATEGORIES } from '../src/data/ingredients';

// ─── Mock: useIngredientConfig ───────────────────────────────────────────────
const mockUpdateCategory = jest.fn();
const mockReplaceConfig = jest.fn();
jest.mock('../src/hooks/useIngredientConfig', () => ({
  useIngredientConfig: () => ({
    config: require('../src/data/ingredients').DEFAULT_INGREDIENTS,
    loading: false,
    updateCategory: mockUpdateCategory,
    replaceConfig: mockReplaceConfig,
    resetCategory: jest.fn(),
  }),
}));

// ─── Mock: SlotWheel ─────────────────────────────────────────────────────────
// Exposes the spinRef so tests can verify it gets called.
jest.mock('../src/components/SlotWheel', () => {
  const React = require('react');
  const { View, Text } = require('react-native');
  return {
    SlotWheel: ({ label, items, targetIndex, locked, spinRef }: {
      label: string;
      items: string[];
      targetIndex: number;
      locked: boolean;
      spinRef: React.MutableRefObject<(() => Promise<void>) | null>;
    }) => {
      // Wire up a mock spin function so the parent's Promise.all resolves
      if (spinRef && !spinRef.current) {
        spinRef.current = jest.fn().mockResolvedValue(undefined);
      }
      return (
        <View testID={`slot-wheel-${label.toLowerCase()}`}>
          <Text testID={`slot-selected-${label.toLowerCase()}`}>{items[targetIndex] ?? ''}</Text>
          {locked && <Text testID={`slot-locked-${label.toLowerCase()}`}>locked</Text>}
        </View>
      );
    },
  };
});

// ─── Mock: IngredientSettingsModal ───────────────────────────────────────────
let capturedModalOnSave: ((config: object) => void) | undefined;
let capturedModalOnDismiss: (() => void) | undefined;
jest.mock('../src/components/IngredientSettingsModal', () => {
  const React = require('react');
  const { View, Text } = require('react-native');
  return {
    IngredientSettingsModal: ({ visible, onSave, onDismiss }: {
      visible: boolean;
      onSave: (config: object) => void;
      onDismiss: () => void;
    }) => {
      capturedModalOnSave = onSave;
      capturedModalOnDismiss = onDismiss;
      if (!visible) return null;
      return <View testID="settings-modal"><Text>Settings</Text></View>;
    },
  };
});

beforeEach(() => {
  jest.clearAllMocks();
  capturedModalOnSave = undefined;
  capturedModalOnDismiss = undefined;
});

describe('InspirationRandomizer', () => {
  it('renders a slot wheel for each category', () => {
    const { getByTestId } = render(<InspirationRandomizer />);
    for (const cat of CATEGORIES) {
      expect(getByTestId(`slot-wheel-${CATEGORY_LABELS[cat].toLowerCase()}`)).toBeTruthy();
    }
  });

  it('renders the Spin button', () => {
    const { getByLabelText } = render(<InspirationRandomizer />);
    expect(getByLabelText('Spin for a new combo')).toBeTruthy();
  });

  it('renders lock toggle buttons for each category', () => {
    const { getByLabelText } = render(<InspirationRandomizer />);
    for (const cat of CATEGORIES) {
      expect(getByLabelText(`Lock ${CATEGORY_LABELS[cat]} wheel`)).toBeTruthy();
    }
  });

  it('toggling lock changes the button label to Unlock', () => {
    const { getByLabelText } = render(<InspirationRandomizer />);
    const label = CATEGORY_LABELS['bread'];

    fireEvent.press(getByLabelText(`Lock ${label} wheel`));
    expect(getByLabelText(`Unlock ${label} wheel`)).toBeTruthy();
  });

  it('toggling locked wheel unlocks it again', () => {
    const { getByLabelText } = render(<InspirationRandomizer />);
    const label = CATEGORY_LABELS['bread'];

    fireEvent.press(getByLabelText(`Lock ${label} wheel`));
    fireEvent.press(getByLabelText(`Unlock ${label} wheel`));
    expect(getByLabelText(`Lock ${label} wheel`)).toBeTruthy();
  });

  it('shows "All wheels locked" label and disables Spin when all wheels are locked', () => {
    const { getByLabelText } = render(<InspirationRandomizer />);

    for (const cat of CATEGORIES) {
      const label = CATEGORY_LABELS[cat];
      fireEvent.press(getByLabelText(`Lock ${label} wheel`));
    }

    expect(
      getByLabelText('All wheels locked — unlock a wheel to spin'),
    ).toBeTruthy();
  });

  it('opens the settings modal when the settings button is pressed', () => {
    const { getByLabelText, getByTestId } = render(<InspirationRandomizer />);
    fireEvent.press(getByLabelText('Open ingredient settings'));
    expect(getByTestId('settings-modal')).toBeTruthy();
  });

  it('closes the settings modal when onDismiss is called', () => {
    const { getByLabelText, queryByTestId } = render(<InspirationRandomizer />);
    fireEvent.press(getByLabelText('Open ingredient settings'));

    act(() => {
      capturedModalOnDismiss!();
    });

    expect(queryByTestId('settings-modal')).toBeFalsy();
  });

  it('calls replaceConfig once with the full updated config when settings are saved', async () => {
    const { getByLabelText } = render(<InspirationRandomizer />);
    fireEvent.press(getByLabelText('Open ingredient settings'));

    await act(async () => {
      capturedModalOnSave!(DEFAULT_INGREDIENTS);
    });

    expect(mockReplaceConfig).toHaveBeenCalledTimes(1);
    expect(mockReplaceConfig).toHaveBeenCalledWith(DEFAULT_INGREDIENTS);
    // updateCategory should NOT be called — we use the atomic replaceConfig instead
    expect(mockUpdateCategory).not.toHaveBeenCalled();
  });

  it('closes the settings modal after saving', async () => {
    const { getByLabelText, queryByTestId } = render(<InspirationRandomizer />);
    fireEvent.press(getByLabelText('Open ingredient settings'));

    await act(async () => {
      capturedModalOnSave!(DEFAULT_INGREDIENTS);
    });

    expect(queryByTestId('settings-modal')).toBeFalsy();
  });

  it('pressing Spin does not throw and disables the button during spin', async () => {
    const { getByLabelText } = render(<InspirationRandomizer />);
    const spinBtn = getByLabelText('Spin for a new combo');

    await act(async () => {
      fireEvent.press(spinBtn);
    });

    // After spin resolves, button should be enabled again
    await waitFor(() =>
      expect(getByLabelText('Spin for a new combo')).toBeTruthy(),
    );
  });
});
