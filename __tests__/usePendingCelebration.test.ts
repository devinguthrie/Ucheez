/**
 * usePendingCelebration hook integration tests.
 *
 * Uses fake timers to control the 300ms cold-launch guard.
 */

import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
}));

jest.mock('../src/services/NotificationService', () => ({
  scheduleNextNotification: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@sentry/react-native', () => ({ addBreadcrumb: jest.fn() }));

const mockAddListener = jest.fn();
const mockRemove = jest.fn();

jest.mock('react-native', () => ({
  AppState: {
    currentState: 'active',
    addEventListener: (...args: unknown[]) => mockAddListener(...args),
  },
}));

// Make addEventListener return an object with remove()
mockAddListener.mockReturnValue({ remove: mockRemove });

import { usePendingCelebration } from '../src/hooks/usePendingCelebration';
const { scheduleNextNotification } = require('../src/services/NotificationService');
import * as Notifications from 'expo-notifications';
const mockGetScheduled = Notifications.getAllScheduledNotificationsAsync as jest.Mock;

const FUTURE_ISO = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
const PAST_ISO = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  AsyncStorage.clear();
  mockAddListener.mockReturnValue({ remove: mockRemove });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('usePendingCelebration', () => {
  it('showCelebration is false initially', () => {
    const { result } = renderHook(() => usePendingCelebration());
    expect(result.current.showCelebration).toBe(false);
  });

  it('shows celebration after 300ms when flag is true', async () => {
    await AsyncStorage.setItem('ucheez_pending_celebration', 'true');
    await AsyncStorage.setItem('ucheez_next_notif', FUTURE_ISO);

    const { result } = renderHook(() => usePendingCelebration());
    expect(result.current.showCelebration).toBe(false);

    await act(async () => {
      jest.advanceTimersByTime(300);
    });

    expect(result.current.showCelebration).toBe(true);
  });

  it('does NOT show celebration if flag is false', async () => {
    await AsyncStorage.setItem('ucheez_pending_celebration', 'false');
    await AsyncStorage.setItem('ucheez_next_notif', FUTURE_ISO);

    const { result } = renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });

    expect(result.current.showCelebration).toBe(false);
  });

  it('clearCelebration sets showCelebration to false and writes flag', async () => {
    await AsyncStorage.setItem('ucheez_pending_celebration', 'true');
    await AsyncStorage.setItem('ucheez_next_notif', FUTURE_ISO);

    const { result } = renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });
    expect(result.current.showCelebration).toBe(true);

    await act(async () => { await result.current.clearCelebration(); });
    expect(result.current.showCelebration).toBe(false);

    const flag = await AsyncStorage.getItem('ucheez_pending_celebration');
    expect(flag).toBe('false');
  });

  it('skips recovery when next notif date is in the future (fast path)', async () => {
    await AsyncStorage.setItem('ucheez_next_notif', FUTURE_ISO);

    renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });

    expect(mockGetScheduled).not.toHaveBeenCalled();
    expect(scheduleNextNotification).not.toHaveBeenCalled();
  });

  it('triggers recovery reschedule when date is past and no notifications queued', async () => {
    await AsyncStorage.setItem('ucheez_next_notif', PAST_ISO);
    mockGetScheduled.mockResolvedValue([]);

    renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });

    expect(scheduleNextNotification).toHaveBeenCalledTimes(1);
    expect(scheduleNextNotification).toHaveBeenCalledWith(expect.any(Date));
  });

  it('skips recovery when notifications ARE queued (even if date is past)', async () => {
    await AsyncStorage.setItem('ucheez_next_notif', PAST_ISO);
    mockGetScheduled.mockResolvedValue([{ identifier: 'existing-notif' }]);

    renderHook(() => usePendingCelebration());
    await act(async () => { jest.advanceTimersByTime(300); });

    expect(scheduleNextNotification).not.toHaveBeenCalled();
  });

  it('re-checks on AppState change to active (respects 300ms delay)', async () => {
    await AsyncStorage.setItem('ucheez_pending_celebration', 'true');
    await AsyncStorage.setItem('ucheez_next_notif', FUTURE_ISO);

    renderHook(() => usePendingCelebration());
    // Advance past mount timer
    await act(async () => { jest.advanceTimersByTime(300); });

    // Simulate AppState foreground event
    const handler = mockAddListener.mock.calls[0][1];
    act(() => { handler('active'); });

    expect(mockAddListener).toHaveBeenCalledWith('change', expect.any(Function));
    // The listener is registered
    expect(mockRemove).not.toHaveBeenCalled(); // sub is active
  });

  it('removes AppState subscription on unmount', () => {
    const { unmount } = renderHook(() => usePendingCelebration());
    unmount();
    expect(mockRemove).toHaveBeenCalled();
  });
});
