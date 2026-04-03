/**
 * IngredientSettingsModal component tests.
 *
 * Uses mocked TransferList so the modal's draft state management can be
 * tested without relying on TransferList internals.
 */

import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { IngredientSettingsModal } from '../src/components/IngredientSettingsModal';
import { DEFAULT_INGREDIENTS, CATEGORY_LABELS, MIN_ITEMS_PER_CATEGORY } from '../src/data/ingredients';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

// Mock TransferList: exposes the onChange callback so tests can drive it directly.
let capturedOnChange: ((enabled: string[], disabled: string[]) => void) | undefined;
let capturedDefaultItems: string[] | undefined;
jest.mock('../src/components/TransferList', () => {
  const React = require('react');
  const { View, Text } = require('react-native');
  return {
    TransferList: ({ enabled, disabled, onChange, defaultItems }: {
      enabled: string[];
      disabled: string[];
      onChange: (e: string[], d: string[]) => void;
      defaultItems?: string[];
    }) => {
      capturedOnChange = onChange;
      capturedDefaultItems = defaultItems;
      return (
        <View testID="transfer-list">
          {enabled.map((item: string) => (
            <Text key={`en-${item}`} testID={`enabled-${item}`}>{item}</Text>
          ))}
          {disabled.map((item: string) => (
            <Text key={`di-${item}`} testID={`disabled-${item}`}>{item}</Text>
          ))}
        </View>
      );
    },
  };
});

const baseConfig = DEFAULT_INGREDIENTS;

beforeEach(() => {
  capturedOnChange = undefined;
  capturedDefaultItems = undefined;
});

describe('IngredientSettingsModal', () => {
  it('does not render content when visible=false', () => {
    const { queryByLabelText } = render(
      <IngredientSettingsModal
        visible={false}
        config={baseConfig}
        onSave={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );
    // Modal is hidden — dismiss button should not be visible
    expect(queryByLabelText('Dismiss settings')).toBeFalsy();
  });

  it('renders with the Bread tab active by default', () => {
    const { getByRole } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );
    const breadTab = getByRole('tab', { name: /bread/i });
    expect(breadTab).toBeTruthy();
  });

  it('calls onDismiss when the × button is pressed', () => {
    const onDismiss = jest.fn();
    const { getByLabelText } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={jest.fn()}
        onDismiss={onDismiss}
      />,
    );
    fireEvent.press(getByLabelText('Dismiss settings'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('calls onSave with the current draft on Save press', () => {
    const onSave = jest.fn();
    const { getByLabelText } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={onSave}
        onDismiss={jest.fn()}
      />,
    );
    fireEvent.press(getByLabelText('Save ingredient settings'));
    expect(onSave).toHaveBeenCalledTimes(1);
    // Should pass back a CategoryConfig object
    const saved = onSave.mock.calls[0][0];
    expect(saved).toHaveProperty('bread');
    expect(saved).toHaveProperty('cheese');
    expect(saved).toHaveProperty('meat');
    expect(saved).toHaveProperty('extra');
  });

  it('save reflects changes made via TransferList onChange', () => {
    const onSave = jest.fn();
    const { getByLabelText } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={onSave}
        onDismiss={jest.fn()}
      />,
    );

    // Simulate TransferList calling onChange with a modified bread list
    const newBreads = ['Sourdough', 'Rye', 'White', 'Brioche', 'Seedy'];
    act(() => {
      capturedOnChange!(newBreads, []);
    });

    fireEvent.press(getByLabelText('Save ingredient settings'));

    expect(onSave).toHaveBeenCalledTimes(1);
    const saved = onSave.mock.calls[0][0];
    // The saved bread list should contain all five items we passed to onChange
    expect(saved.bread).toEqual(newBreads);
  });

  it('cancel (×) discards draft changes and does not call onSave', () => {
    const onSave = jest.fn();
    const onDismiss = jest.fn();
    const { getByLabelText } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={onSave}
        onDismiss={onDismiss}
      />,
    );

    // Simulate a change
    act(() => {
      capturedOnChange!(['Sourdough', 'Rye', 'White', 'Brioche', 'Seedy'], []);
    });
    // Press dismiss instead of save
    fireEvent.press(getByLabelText('Dismiss settings'));

    expect(onSave).not.toHaveBeenCalled();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('disables Save when a category drops below MIN_ITEMS_PER_CATEGORY', () => {
    const onSave = jest.fn();
    const { getByLabelText } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={onSave}
        onDismiss={jest.fn()}
      />,
    );

    // Drop bread below minimum
    const tooFew = DEFAULT_INGREDIENTS.bread.slice(0, MIN_ITEMS_PER_CATEGORY - 1);
    act(() => {
      capturedOnChange!(tooFew, DEFAULT_INGREDIENTS.bread.slice(MIN_ITEMS_PER_CATEGORY - 1));
    });

    // Save button should now be disabled — pressing it should not call onSave
    const saveBtn = getByLabelText('Save ingredient settings');
    fireEvent.press(saveBtn);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows an error indicator on the Bread tab when its list is too short', () => {
    const { getByLabelText } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    const tooFew = DEFAULT_INGREDIENTS.bread.slice(0, MIN_ITEMS_PER_CATEGORY - 1);
    act(() => {
      capturedOnChange!(tooFew, DEFAULT_INGREDIENTS.bread.slice(MIN_ITEMS_PER_CATEGORY - 1));
    });

    // The tab label should include ", needs more items" in its accessible name
    expect(getByLabelText(`${CATEGORY_LABELS['bread']}, needs more items`)).toBeTruthy();
  });

  it('switches to the Cheese tab when pressed', () => {
    const { getByRole } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    const cheeseTab = getByRole('tab', { name: /cheese/i });
    fireEvent.press(cheeseTab);
    // After pressing, cheese tab should report selected=true
    expect(cheeseTab.props.accessibilityState?.selected).toBe(true);
  });

  it('resets draft when modal re-opens with the same config', () => {
    const onSave = jest.fn();
    const { getByLabelText, rerender } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={onSave}
        onDismiss={jest.fn()}
      />,
    );

    // Make a change
    act(() => {
      capturedOnChange!(['Sourdough', 'Rye', 'White', 'Brioche', 'Seedy'], []);
    });

    // Close and reopen
    rerender(
      <IngredientSettingsModal
        visible={false}
        config={baseConfig}
        onSave={onSave}
        onDismiss={jest.fn()}
      />,
    );
    rerender(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={onSave}
        onDismiss={jest.fn()}
      />,
    );

    // Save without making changes — should get the original config back
    fireEvent.press(getByLabelText('Save ingredient settings'));
    const saved = onSave.mock.calls[0][0];
    expect(saved.bread).toEqual(baseConfig.bread);
  });

  it('passes DEFAULT_INGREDIENTS for the active tab as defaultItems to TransferList', () => {
    render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );
    // Default active tab is 'bread'
    expect(capturedDefaultItems).toEqual(DEFAULT_INGREDIENTS.bread);
  });

  it('passes updated defaultItems when switching tabs', () => {
    const { getByRole } = render(
      <IngredientSettingsModal
        visible={true}
        config={baseConfig}
        onSave={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    fireEvent.press(getByRole('tab', { name: /cheese/i }));

    expect(capturedDefaultItems).toEqual(DEFAULT_INGREDIENTS.cheese);
  });
});
