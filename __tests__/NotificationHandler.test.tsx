/**
 * NotificationReceivedHandler integration tests.
 *
 * Tests the listener registered in app/_layout.tsx:
 *   - Sets ucheez_pending_celebration = 'true'
 *   - Self-reschedules for now + 14 days
 *   - AsyncStorage write failure is silent (Sentry breadcrumb + still reschedules)
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('expo-notifications', () => {
  let _listener: (() => Promise<void>) | null = null;
  return {
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(),
    AndroidImportance: { HIGH: 4 },
    addNotificationReceivedListener: jest.fn((cb: () => Promise<void>) => {
      _listener = cb;
      return { remove: jest.fn() };
    }),
    // Expose a helper to fire the listener in tests
    __fireReceivedListener: async () => {
      if (_listener) await _listener();
    },
  };
});

jest.mock('../src/services/NotificationService', () => ({
  scheduleNextNotification: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  addBreadcrumb: jest.fn(),
}));

// react-native/index.js accesses require('./Libraries/Utilities/Platform').default,
// so the mock must expose the Platform object under a `default` key.
jest.mock('react-native/Libraries/Utilities/Platform', () => {
  const platform = {
    OS: 'ios' as const,
    select: (obj: Record<string, unknown>) => (obj['ios'] !== undefined ? obj['ios'] : obj['default']),
    isTesting: true,
    isTV: false,
  };
  return { ...platform, default: platform };
});

jest.mock('expo-router', () => ({
  Slot: () => null,
}));

jest.mock('expo-av', () => ({
  Audio: {
    Sound: { createAsync: jest.fn().mockResolvedValue({ sound: { playAsync: jest.fn(), unloadAsync: jest.fn(), setVolumeAsync: jest.fn(), setOnPlaybackStatusUpdate: jest.fn() } }) },
    setAudioModeAsync: jest.fn().mockResolvedValue({}),
  },
}));

jest.mock('../src/services/RadioService', () => ({
  RadioService: {
    init: jest.fn().mockResolvedValue(undefined),
    destroy: jest.fn().mockResolvedValue(undefined),
  },
}));

import React from 'react';
import { render, act } from '@testing-library/react-native';
import RootLayout from '../app/_layout';
import * as Notifications from 'expo-notifications';
const { scheduleNextNotification } = require('../src/services/NotificationService');
const Sentry = require('@sentry/react-native');
const mockNotifications = Notifications as jest.Mocked<typeof Notifications> & {
  __fireReceivedListener: () => Promise<void>;
};

beforeEach(() => {
  jest.clearAllMocks();
  AsyncStorage.clear();
});

describe('NotificationReceivedHandler', () => {
  it('sets ucheez_pending_celebration = true when notification is received', async () => {
    render(<RootLayout />);

    await act(async () => {
      await mockNotifications.__fireReceivedListener();
    });

    const val = await AsyncStorage.getItem('ucheez_pending_celebration');
    expect(val).toBe('true');
  });

  it('self-reschedule fires exactly 14 days after the notification is received', async () => {
    jest.useFakeTimers();
    const now = new Date('2026-06-15T12:00:00.000Z');
    jest.setSystemTime(now);
    const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
    const TOLERANCE_MS = 60_000; // ±1 minute for any code-execution drift

    render(<RootLayout />);

    await act(async () => {
      await mockNotifications.__fireReceivedListener();
    });

    expect(scheduleNextNotification).toHaveBeenCalledTimes(1);
    const scheduled: Date = scheduleNextNotification.mock.calls[0][0];
    const delta = scheduled.getTime() - now.getTime();

    expect(delta).toBeGreaterThanOrEqual(FOURTEEN_DAYS_MS - TOLERANCE_MS);
    expect(delta).toBeLessThanOrEqual(FOURTEEN_DAYS_MS + TOLERANCE_MS);

    jest.useRealTimers();
  });

  it('adds a Sentry breadcrumb when AsyncStorage write fails, but still reschedules', async () => {
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('Storage fail'));

    render(<RootLayout />);

    await act(async () => {
      await mockNotifications.__fireReceivedListener();
    });

    expect(Sentry.addBreadcrumb).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'notification', level: 'warning' })
    );
    // Reschedule still happens despite the write failure
    expect(scheduleNextNotification).toHaveBeenCalledTimes(1);
  });
});
