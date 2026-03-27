/**
 * NotificationService unit tests.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as FileSystem from 'expo-file-system';

jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

jest.mock('expo-file-system', () => ({
  documentDirectory: 'file:///docs/',
  copyAsync: jest.fn(),
}));

// NotificationService imports from the legacy sub-path
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  copyAsync: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('@sentry/react-native', () => ({
  addBreadcrumb: jest.fn(),
}));

jest.mock('../src/utils/toast', () => ({
  showToast: jest.fn(),
}));

// Mock PhotoStore.loadGallery to avoid FileSystem reads in these tests
jest.mock('../src/services/PhotoStore', () => ({
  loadGallery: jest.fn().mockResolvedValue([]),
}));

let scheduleNextNotification: typeof import('../src/services/NotificationService').scheduleNextNotification;
let getNextNotifDate: typeof import('../src/services/NotificationService').getNextNotifDate;
let isPermitted: typeof import('../src/services/NotificationService').isPermitted;

const mockSchedule = Notifications.scheduleNotificationAsync as jest.Mock;
const mockCancel = Notifications.cancelScheduledNotificationAsync as jest.Mock;
const mockGetPerms = Notifications.getPermissionsAsync as jest.Mock;
// Service imports from expo-file-system/legacy — mock that path
const mockCopyAsync = require('expo-file-system/legacy').copyAsync as jest.Mock;
const { showToast } = require('../src/utils/toast');
const Sentry = require('@sentry/react-native');
const PhotoStoreMock = require('../src/services/PhotoStore');

const FUTURE_DATE = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();

  // Re-import to get stable references (no resetModules needed)
  const svc = require('../src/services/NotificationService');
  scheduleNextNotification = svc.scheduleNextNotification;
  getNextNotifDate = svc.getNextNotifDate;
  isPermitted = svc.isPermitted;

  PhotoStoreMock.loadGallery.mockResolvedValue([]);
  mockSchedule.mockResolvedValue('new-notif-id');
  mockCancel.mockResolvedValue(undefined);
  mockCopyAsync.mockResolvedValue(undefined);
});

// ---------------------------------------------------------------------------
// isPermitted
// ---------------------------------------------------------------------------

describe('isPermitted', () => {
  it('returns true when status is granted', async () => {
    mockGetPerms.mockResolvedValue({ status: 'granted' });
    expect(await isPermitted()).toBe(true);
  });

  it('returns false when status is denied', async () => {
    mockGetPerms.mockResolvedValue({ status: 'denied' });
    expect(await isPermitted()).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// scheduleNextNotification
// ---------------------------------------------------------------------------

describe('scheduleNextNotification', () => {
  it('happy path — schedules and persists IDs', async () => {
    PhotoStoreMock.loadGallery.mockResolvedValue([]);
    await scheduleNextNotification(FUTURE_DATE);

    expect(mockSchedule).toHaveBeenCalledTimes(1);
    const id = await AsyncStorage.getItem('ucheez_notif_id');
    const iso = await AsyncStorage.getItem('ucheez_next_notif');
    expect(id).toBe('new-notif-id');
    expect(iso).toBe(FUTURE_DATE.toISOString());
  });

  it('cancels old notification after scheduling new one', async () => {
    await AsyncStorage.setItem('ucheez_notif_id', 'old-id');
    await scheduleNextNotification(FUTURE_DATE);

    expect(mockCancel).toHaveBeenCalledWith('old-id');
    // new ID persisted AFTER cancelling old
    const id = await AsyncStorage.getItem('ucheez_notif_id');
    expect(id).toBe('new-notif-id');
  });

  it('does NOT cancel when there is no old notification ID', async () => {
    await scheduleNextNotification(FUTURE_DATE);
    expect(mockCancel).not.toHaveBeenCalled();
  });

  it('shows toast and returns early if scheduleNotificationAsync throws', async () => {
    mockSchedule.mockRejectedValueOnce(new Error('OS error'));
    await scheduleNextNotification(FUTURE_DATE);

    expect(showToast).toHaveBeenCalled();
    const id = await AsyncStorage.getItem('ucheez_notif_id');
    expect(id).toBeNull(); // IDs NOT written
  });

  it('adds Sentry breadcrumb when cancel fails (safe swap is maintained)', async () => {
    await AsyncStorage.setItem('ucheez_notif_id', 'old-id');
    mockCancel.mockRejectedValueOnce(new Error('Cancel failed'));

    await scheduleNextNotification(FUTURE_DATE);

    expect(Sentry.addBreadcrumb).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'notification', level: 'warning' })
    );
    // New ID is still persisted (safe swap completed despite cancel failure)
    const id = await AsyncStorage.getItem('ucheez_notif_id');
    expect(id).toBe('new-notif-id');
  });

  it('works with pre-loaded galleryPhotos (does not call loadGallery)', async () => {
    const photos = [
      { uri: 'file:///docs/p.jpg', thumbnailUri: 'file:///docs/t.jpg', takenAt: '2024-01-01T00:00:00.000Z' },
    ];
    await scheduleNextNotification(FUTURE_DATE, photos);

    // loadGallery should NOT have been called since galleryPhotos were passed
    expect(PhotoStoreMock.loadGallery).not.toHaveBeenCalled();
  });

  it('adds Sentry breadcrumb when thumbnail copy fails — text-only fallback used', async () => {
    const photos = [
      { uri: 'file:///docs/p.jpg', thumbnailUri: 'file:///docs/t.jpg', takenAt: '2024-01-01T00:00:00.000Z' },
    ];
    mockCopyAsync.mockRejectedValueOnce(new Error('Copy fail'));

    await scheduleNextNotification(FUTURE_DATE, photos);

    expect(Sentry.addBreadcrumb).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'notification', message: expect.stringContaining('thumb copy failed') })
    );
    // Notification still scheduled (fallback used)
    expect(mockSchedule).toHaveBeenCalledTimes(1);
  });

  it('uses fallback messages when gallery is empty', async () => {
    PhotoStoreMock.loadGallery.mockResolvedValue([]);
    await scheduleNextNotification(FUTURE_DATE);

    const call = mockSchedule.mock.calls[0][0];
    expect(call.content.title).toBeTruthy();
    // body may or may not exist in fallback; at minimum title is set
  });

  it('uses gallery messages + image when gallery has photos', async () => {
    const photos = [
      { uri: 'file:///docs/p.jpg', thumbnailUri: 'file:///docs/t.jpg', takenAt: '2024-01-01T00:00:00.000Z' },
    ];
    await scheduleNextNotification(FUTURE_DATE, photos);

    const call = mockSchedule.mock.calls[0][0];
    expect(call.content.title).toBeTruthy();
    expect(call.content.attachments).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Biweekly trigger window
// ---------------------------------------------------------------------------

describe('biweekly trigger window', () => {
  const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

  it('passes the exact trigger date through to scheduleNotificationAsync', async () => {
    const triggerDate = new Date('2026-06-01T09:00:00.000Z');
    await scheduleNextNotification(triggerDate);

    const call = mockSchedule.mock.calls[0][0];
    expect(call.trigger.date).toEqual(triggerDate);
  });

  it('a trigger 14 days from now fires in exactly 14 days (not 13, not 15)', async () => {
    jest.useFakeTimers();
    const now = new Date('2026-03-01T08:00:00.000Z');
    jest.setSystemTime(now);

    const fourteenDaysOut = new Date(now.getTime() + FOURTEEN_DAYS_MS);
    await scheduleNextNotification(fourteenDaysOut);

    const call = mockSchedule.mock.calls[0][0];
    const triggerMs = (call.trigger.date as Date).getTime();
    expect(triggerMs - now.getTime()).toBe(FOURTEEN_DAYS_MS);

    jest.useRealTimers();
  });

  it('clock reset: scheduling takenAt + 14 days persists the correct future date', async () => {
    // Simulates what HomeScreen does after a photo save:
    //   const nextDate = new Date(new Date(saved.takenAt).getTime() + 14 * 24 * 60 * 60 * 1000);
    //   await scheduleNextNotification(nextDate, updatedGallery);
    const takenAt = new Date('2026-04-10T14:30:00.000Z');
    const expectedNext = new Date(takenAt.getTime() + FOURTEEN_DAYS_MS);

    await scheduleNextNotification(expectedNext);

    const stored = await AsyncStorage.getItem('ucheez_next_notif');
    expect(stored).not.toBeNull();
    expect(new Date(stored!).getTime()).toBe(expectedNext.getTime());
    // Sanity-check: stored date is exactly 14 days after the photo was taken
    expect(new Date(stored!).getTime() - takenAt.getTime()).toBe(FOURTEEN_DAYS_MS);
  });

  it('consecutive photo saves each reset the clock to takenAt + 14 days', async () => {
    // First photo taken on day 1 → next notif = day 1 + 14
    const firstPhoto = new Date('2026-05-01T10:00:00.000Z');
    const firstNext = new Date(firstPhoto.getTime() + FOURTEEN_DAYS_MS);
    await scheduleNextNotification(firstNext);
    const firstStored = await AsyncStorage.getItem('ucheez_next_notif');
    expect(new Date(firstStored!).getTime()).toBe(firstNext.getTime());

    // Second photo taken on day 3 → next notif = day 3 + 14 (not day 1 + 28)
    mockSchedule.mockResolvedValueOnce('second-notif-id');
    const secondPhoto = new Date('2026-05-03T10:00:00.000Z');
    const secondNext = new Date(secondPhoto.getTime() + FOURTEEN_DAYS_MS);
    await scheduleNextNotification(secondNext);
    const secondStored = await AsyncStorage.getItem('ucheez_next_notif');

    expect(new Date(secondStored!).getTime()).toBe(secondNext.getTime());
    expect(new Date(secondStored!).getTime() - secondPhoto.getTime()).toBe(FOURTEEN_DAYS_MS);
    // Should NOT be day 1 + 28 days
    expect(new Date(secondStored!).getTime()).not.toBe(firstPhoto.getTime() + 2 * FOURTEEN_DAYS_MS);
  });

  it('trigger date is stored as ISO string and round-trips without precision loss', async () => {
    const triggerDate = new Date('2026-07-15T16:45:30.123Z');
    await scheduleNextNotification(triggerDate);

    const iso = await AsyncStorage.getItem('ucheez_next_notif');
    expect(iso).toBe(triggerDate.toISOString());
    expect(new Date(iso!).getTime()).toBe(triggerDate.getTime());
  });
});

// ---------------------------------------------------------------------------
// getNextNotifDate
// ---------------------------------------------------------------------------

describe('getNextNotifDate', () => {
  it('returns null when no date persisted', async () => {
    expect(await getNextNotifDate()).toBeNull();
  });

  it('returns null for an invalid ISO string', async () => {
    await AsyncStorage.setItem('ucheez_next_notif', 'not-a-date');
    expect(await getNextNotifDate()).toBeNull();
  });

  it('returns a valid Date when ISO string is properly stored', async () => {
    const iso = FUTURE_DATE.toISOString();
    await AsyncStorage.setItem('ucheez_next_notif', iso);
    const result = await getNextNotifDate();
    expect(result).toBeInstanceOf(Date);
    expect(result!.toISOString()).toBe(iso);
  });
});
