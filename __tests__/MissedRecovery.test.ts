/**
 * Missed notification recovery integration tests.
 *
 * Tests the recovery path inside usePendingCelebration where:
 *  - ucheez_next_notif is in the past AND getScheduledNotificationsAsync returns []
 *    → scheduleNextNotification should be called
 *  - ucheez_next_notif is in the future → no OS call, no reschedule
 *  - getAllScheduledNotificationsAsync fails → no reschedule (non-critical, swallowed)
 */

import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: jest.fn(),
}));

jest.mock('../src/services/NotificationService', () => ({
  scheduleNextNotification: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@sentry/react-native', () => ({ addBreadcrumb: jest.fn() }));

const mockAddListener = jest.fn().mockReturnValue({ remove: jest.fn() });
jest.mock('react-native', () => ({
  AppState: {
    currentState: 'active',
    addEventListener: (...args: unknown[]) => mockAddListener(...args),
  },
}));

import * as Notifications from 'expo-notifications';
import { usePendingCelebration } from '../src/hooks/usePendingCelebration';
const { scheduleNextNotification } = require('../src/services/NotificationService');
const mockGetScheduled = Notifications.getAllScheduledNotificationsAsync as jest.Mock;

const FUTURE_ISO = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
const PAST_ISO = new Date(Date.now() - 1).toISOString();

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  AsyncStorage.clear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Missed notification recovery', () => {
  it('past date + no scheduled notifications → reschedule called', async () => {
    await AsyncStorage.setItem('ucheez_next_notif', PAST_ISO);
    mockGetScheduled.mockResolvedValue([]);

    renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });

    expect(scheduleNextNotification).toHaveBeenCalledTimes(1);
    const calledWith: Date = scheduleNextNotification.mock.calls[0][0];
    expect(calledWith.getTime()).toBeGreaterThan(Date.now());
  });

  it('future date → getScheduledNotificationsAsync NOT called, no reschedule', async () => {
    await AsyncStorage.setItem('ucheez_next_notif', FUTURE_ISO);

    renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });

    expect(mockGetScheduled).not.toHaveBeenCalled();
    expect(scheduleNextNotification).not.toHaveBeenCalled();
  });

  it('past date + notifications exist → no reschedule', async () => {
    await AsyncStorage.setItem('ucheez_next_notif', PAST_ISO);
    mockGetScheduled.mockResolvedValue([{ identifier: 'notif_1' }]);

    renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });

    expect(scheduleNextNotification).not.toHaveBeenCalled();
  });

  it('getAllScheduledNotificationsAsync fails → recovery silently skipped (no crash)', async () => {
    await AsyncStorage.setItem('ucheez_next_notif', PAST_ISO);
    mockGetScheduled.mockRejectedValue(new Error('OS error'));

    // Should not throw
    const { result } = renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });

    expect(scheduleNextNotification).not.toHaveBeenCalled();
    // Hook is still rendering normally
    expect(result.current.showCelebration).toBe(false);
  });

  it('no ucheez_next_notif stored → recovery not attempted', async () => {
    renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });

    expect(mockGetScheduled).not.toHaveBeenCalled();
    expect(scheduleNextNotification).not.toHaveBeenCalled();
  });
});
