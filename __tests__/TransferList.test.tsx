/**
 * TransferList component tests.
 *
 * Accessibility labels from the implementation:
 *   - Enabled item button: `Remove ${name} from enabled list`
 *   - Disabled item button: `Add ${name} to enabled list`
 *   - Add custom ingredient button: `Add` (accessibilityLabel="Add")
 *   - Text input placeholder: `Add ingredient…`
 */

import React from 'react';
import { Alert } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { TransferList } from '../src/components/TransferList';
import { MIN_ITEMS_PER_CATEGORY } from '../src/data/ingredients';

const defaultEnabled = ['Sourdough', 'Rye', 'White', 'Brioche'];
const defaultDisabled = ['Ciabatta', 'Baguette'];

describe('TransferList', () => {
  it('renders enabled and disabled items', () => {
    const { getByText } = render(
      <TransferList
        enabled={defaultEnabled}
        disabled={defaultDisabled}
        onChange={jest.fn()}
      />,
    );
    for (const item of [...defaultEnabled, ...defaultDisabled]) {
      expect(getByText(item)).toBeTruthy();
    }
  });

  it('calls onChange when an enabled item is pressed (move to disabled)', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={defaultDisabled} onChange={onChange} />,
    );

    fireEvent.press(getByLabelText('Remove Sourdough from enabled list'));

    expect(onChange).toHaveBeenCalledTimes(1);
    const [nextEnabled, nextDisabled] = onChange.mock.calls[0];
    expect(nextEnabled).not.toContain('Sourdough');
    expect(nextDisabled).toContain('Sourdough');
  });

  it('calls onChange when a disabled item is pressed (move to enabled)', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={defaultDisabled} onChange={onChange} />,
    );

    fireEvent.press(getByLabelText('Add Ciabatta back to enabled list'));

    expect(onChange).toHaveBeenCalledTimes(1);
    const [nextEnabled, nextDisabled] = onChange.mock.calls[0];
    expect(nextEnabled).toContain('Ciabatta');
    expect(nextDisabled).not.toContain('Ciabatta');
  });

  it('blocks moving an item to disabled when enabled is at MIN_ITEMS_PER_CATEGORY', () => {
    const onChange = jest.fn();
    const minEnabled = defaultEnabled.slice(0, MIN_ITEMS_PER_CATEGORY);
    const { getByLabelText } = render(
      <TransferList enabled={minEnabled} disabled={defaultDisabled} onChange={onChange} />,
    );

    // Buttons are disabled — pressing them should not call onChange
    try {
      fireEvent.press(getByLabelText(`Remove ${minEnabled[0]} from enabled list`));
    } catch {
      // Element may be absent when disabled — that is acceptable
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows minimum warning when enabled list is at MIN_ITEMS_PER_CATEGORY', () => {
    const minEnabled = defaultEnabled.slice(0, MIN_ITEMS_PER_CATEGORY);
    const { getByText } = render(
      <TransferList enabled={minEnabled} disabled={defaultDisabled} onChange={jest.fn()} />,
    );
    expect(getByText(`Min ${MIN_ITEMS_PER_CATEGORY} required`)).toBeTruthy();
  });

  it('adds a new item via the custom input', () => {
    const onChange = jest.fn();
    const { getByPlaceholderText, getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={defaultDisabled} onChange={onChange} />,
    );

    const input = getByPlaceholderText('Add ingredient\u2026');
    fireEvent.changeText(input, 'Focaccia');
    fireEvent.press(getByLabelText('Add'));

    expect(onChange).toHaveBeenCalledTimes(1);
    const [nextEnabled] = onChange.mock.calls[0];
    expect(nextEnabled).toContain('Focaccia');
  });

  it('also adds a new item on keyboard submit', () => {
    const onChange = jest.fn();
    const { getByPlaceholderText } = render(
      <TransferList enabled={defaultEnabled} disabled={defaultDisabled} onChange={onChange} />,
    );

    const input = getByPlaceholderText('Add ingredient\u2026');
    fireEvent.changeText(input, 'Focaccia');
    fireEvent(input, 'submitEditing');

    expect(onChange).toHaveBeenCalledTimes(1);
    const [nextEnabled] = onChange.mock.calls[0];
    expect(nextEnabled).toContain('Focaccia');
  });

  it('ignores an empty or whitespace-only submission', () => {
    const onChange = jest.fn();
    const { getByPlaceholderText, getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={defaultDisabled} onChange={onChange} />,
    );

    const input = getByPlaceholderText('Add ingredient\u2026');
    fireEvent.changeText(input, '   ');
    fireEvent.press(getByLabelText('Add'));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('ignores a duplicate item submission (case-insensitive)', () => {
    const onChange = jest.fn();
    const { getByPlaceholderText, getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={defaultDisabled} onChange={onChange} />,
    );

    const input = getByPlaceholderText('Add ingredient\u2026');
    // 'rye' matches 'Rye' already in enabled
    fireEvent.changeText(input, 'rye');
    fireEvent.press(getByLabelText('Add'));

    expect(onChange).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Enable all / Disable all
// ---------------------------------------------------------------------------

describe('TransferList — enable all / disable all', () => {
  it('enables all items when "Enable all" is pressed', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={defaultDisabled} onChange={onChange} />,
    );

    fireEvent.press(getByLabelText('Enable all ingredients'));

    expect(onChange).toHaveBeenCalledTimes(1);
    const [nextEnabled, nextDisabled] = onChange.mock.calls[0];
    expect(nextEnabled).toEqual(expect.arrayContaining([...defaultEnabled, ...defaultDisabled]));
    expect(nextEnabled).toHaveLength(defaultEnabled.length + defaultDisabled.length);
    expect(nextDisabled).toHaveLength(0);
  });

  it('"Enable all" checkbox is checked (disabled) when disabled list is already empty', () => {
    const { getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={[]} onChange={jest.fn()} />,
    );
    const checkbox = getByLabelText('Enable all ingredients');
    expect(checkbox.props.accessibilityState?.checked).toBe(true);
  });

  it('"Enable all" checkbox is unchecked when disabled list has items', () => {
    const { getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={defaultDisabled} onChange={jest.fn()} />,
    );
    const checkbox = getByLabelText('Enable all ingredients');
    expect(checkbox.props.accessibilityState?.checked).toBe(false);
  });

  it('moves excess enabled items to disabled when "Disable all" is pressed', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={[]} onChange={onChange} />,
    );

    fireEvent.press(getByLabelText('Disable all ingredients'));

    expect(onChange).toHaveBeenCalledTimes(1);
    const [nextEnabled, nextDisabled] = onChange.mock.calls[0];
    expect(nextEnabled).toHaveLength(MIN_ITEMS_PER_CATEGORY);
    expect(nextDisabled).toHaveLength(defaultEnabled.length - MIN_ITEMS_PER_CATEGORY);
  });

  it('"Disable all" is a no-op when enabled list is already at minimum', () => {
    const onChange = jest.fn();
    const minEnabled = defaultEnabled.slice(0, MIN_ITEMS_PER_CATEGORY);
    const { getByLabelText } = render(
      <TransferList enabled={minEnabled} disabled={defaultDisabled} onChange={onChange} />,
    );

    const checkbox = getByLabelText('Disable all ingredients');
    expect(checkbox.props.accessibilityState?.checked).toBe(true);
    fireEvent.press(checkbox);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('"Disable all" checkbox is unchecked when enabled has more than minimum items', () => {
    const { getByLabelText } = render(
      <TransferList enabled={defaultEnabled} disabled={[]} onChange={jest.fn()} />,
    );
    const checkbox = getByLabelText('Disable all ingredients');
    expect(checkbox.props.accessibilityState?.checked).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Long-press delete for custom ingredients
// ---------------------------------------------------------------------------

const defaultItemsForTest = ['Sourdough', 'Rye', 'White', 'Brioche'];
const enabledWithCustom = [...defaultItemsForTest, 'Focaccia']; // Focaccia is custom
const disabledWithCustom = ['Ciabatta', 'MySpecial'];           // MySpecial is custom

describe('TransferList — long-press delete custom ingredients', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows delete confirmation on long press for a custom item in the enabled list', () => {
    const { getByLabelText } = render(
      <TransferList
        enabled={enabledWithCustom}
        disabled={defaultDisabled}
        onChange={jest.fn()}
        defaultItems={defaultItemsForTest}
      />,
    );

    fireEvent(getByLabelText('Remove Focaccia from enabled list'), 'longPress');

    expect(Alert.alert).toHaveBeenCalledWith(
      'Delete ingredient',
      'Remove "Focaccia" permanently?',
      expect.any(Array),
    );
  });

  it('does not show delete confirmation for a default item in the enabled list', () => {
    const { getByLabelText } = render(
      <TransferList
        enabled={enabledWithCustom}
        disabled={defaultDisabled}
        onChange={jest.fn()}
        defaultItems={defaultItemsForTest}
      />,
    );

    fireEvent(getByLabelText('Remove Sourdough from enabled list'), 'longPress');

    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('removes custom item from enabled list when delete is confirmed', () => {
    const onChange = jest.fn();
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
      const deleteBtn = (buttons as { text: string; onPress?: () => void }[])?.find(
        (b) => b.text === 'Delete',
      );
      deleteBtn?.onPress?.();
    });

    const { getByLabelText } = render(
      <TransferList
        enabled={enabledWithCustom}
        disabled={defaultDisabled}
        onChange={onChange}
        defaultItems={defaultItemsForTest}
      />,
    );

    fireEvent(getByLabelText('Remove Focaccia from enabled list'), 'longPress');

    expect(onChange).toHaveBeenCalledTimes(1);
    const [nextEnabled, nextDisabled] = onChange.mock.calls[0];
    expect(nextEnabled).not.toContain('Focaccia');
    expect(nextDisabled).toEqual(defaultDisabled);
  });

  it('keeps custom item when cancel is pressed in delete confirmation', () => {
    const onChange = jest.fn();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {
      // Simulate pressing Cancel — do not invoke Delete's onPress
    });

    const { getByLabelText } = render(
      <TransferList
        enabled={enabledWithCustom}
        disabled={defaultDisabled}
        onChange={onChange}
        defaultItems={defaultItemsForTest}
      />,
    );

    fireEvent(getByLabelText('Remove Focaccia from enabled list'), 'longPress');

    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows delete confirmation for a custom item in the disabled list', () => {
    const { getByLabelText } = render(
      <TransferList
        enabled={defaultEnabled}
        disabled={disabledWithCustom}
        onChange={jest.fn()}
        defaultItems={defaultItemsForTest}
      />,
    );

    fireEvent(getByLabelText('Add MySpecial back to enabled list'), 'longPress');

    expect(Alert.alert).toHaveBeenCalledWith(
      'Delete ingredient',
      'Remove "MySpecial" permanently?',
      expect.any(Array),
    );
  });

  it('does not show delete for a default item in the disabled list', () => {
    const { getByLabelText } = render(
      <TransferList
        enabled={defaultEnabled}
        disabled={['Ciabatta']}
        onChange={jest.fn()}
        defaultItems={[...defaultItemsForTest, 'Ciabatta']}
      />,
    );

    fireEvent(getByLabelText('Add Ciabatta back to enabled list'), 'longPress');

    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('removes custom item from disabled list when delete is confirmed', () => {
    const onChange = jest.fn();
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
      const deleteBtn = (buttons as { text: string; onPress?: () => void }[])?.find(
        (b) => b.text === 'Delete',
      );
      deleteBtn?.onPress?.();
    });

    const { getByLabelText } = render(
      <TransferList
        enabled={defaultEnabled}
        disabled={disabledWithCustom}
        onChange={onChange}
        defaultItems={defaultItemsForTest}
      />,
    );

    fireEvent(getByLabelText('Add MySpecial back to enabled list'), 'longPress');

    expect(onChange).toHaveBeenCalledTimes(1);
    const [nextEnabled, nextDisabled] = onChange.mock.calls[0];
    expect(nextEnabled).toEqual(defaultEnabled);
    expect(nextDisabled).not.toContain('MySpecial');
    expect(nextDisabled).toContain('Ciabatta');
  });
});
