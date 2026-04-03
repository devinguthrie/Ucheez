/**
 * CelebrationOverlay component tests.
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

jest.mock('expo-asset', () => ({
  Asset: {
    loadAsync: jest.fn().mockResolvedValue([{ localUri: '/fake/rubber_hose_grilled_cheese.html' }]),
  },
}));

jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    WebView: ({ testID }: { testID?: string }) =>
      React.createElement(View, { testID: testID ?? 'webview' }),
  };
});

// Mock InspirationRandomizer to avoid pulling in AsyncStorage native module
jest.mock('../src/components/InspirationRandomizer', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    InspirationRandomizer: () => React.createElement(View, { testID: 'inspiration-randomizer' }),
  };
});

import { CelebrationOverlay } from '../src/components/CelebrationOverlay';

describe('CelebrationOverlay', () => {
  it('renders when visible=true', () => {
    const { getByTestId } = render(
      <CelebrationOverlay visible={true} onDismiss={jest.fn()} />
    );
    expect(getByTestId('celebration-overlay')).toBeTruthy();
  });

  it('does not render when visible=false', () => {
    const { queryByTestId } = render(
      <CelebrationOverlay visible={false} onDismiss={jest.fn()} />
    );
    expect(queryByTestId('celebration-overlay')).toBeNull();
  });

  it('calls onDismiss when the backdrop is pressed', () => {
    const onDismiss = jest.fn();
    const { getByTestId } = render(
      <CelebrationOverlay visible={true} onDismiss={onDismiss} />
    );
    fireEvent.press(getByTestId('celebration-backdrop'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
