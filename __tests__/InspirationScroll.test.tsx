/**
 * InspirationScroll integration tests — link tap behaviour.
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';

jest.mock('../src/utils/toast', () => ({ showToast: jest.fn() }));
jest.mock('../src/utils/url', () => ({
  isSafeUrl: (url: string) => typeof url === 'string' && url.toLowerCase().startsWith('https://'),
}));

// Provide deterministic data — override the JSON asset require
jest.mock('../src/assets/inspiration.json', () => [
  { id: '1', title: 'Classic Grilled Cheese', imageRef: null, url: 'https://example.com/recipe1' },
  { id: '2', title: 'Unsafe Link Card', imageRef: null, url: 'http://insecure.example.com' },
  { id: '3', title: 'Cannot Open Card', imageRef: null, url: 'https://cannot-open.example.com' },
], { virtual: true });

jest.spyOn(Linking, 'canOpenURL').mockImplementation(async (url: string) => {
  if (url.includes('cannot-open')) return false;
  return true;
});

jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

import { InspirationScroll } from '../src/components/InspirationScroll';
const { showToast } = require('../src/utils/toast');

afterEach(() => {
  jest.clearAllMocks();
});

describe('InspirationScroll link tap', () => {
  it('opens browser for a valid HTTPS URL', async () => {
    const { getByText } = render(<InspirationScroll />);
    await fireEvent.press(getByText('Classic Grilled Cheese'));
    expect(Linking.openURL).toHaveBeenCalledWith('https://example.com/recipe1');
    expect(showToast).not.toHaveBeenCalled();
  });

  it('shows toast and does NOT open browser for an unsafe URL', async () => {
    const { getByText } = render(<InspirationScroll />);
    await fireEvent.press(getByText('Unsafe Link Card'));
    expect(Linking.openURL).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalled();
  });

  it('shows toast when canOpenURL returns false', async () => {
    const { getByText } = render(<InspirationScroll />);
    await fireEvent.press(getByText('Cannot Open Card'));
    expect(Linking.openURL).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalled();
  });
});
