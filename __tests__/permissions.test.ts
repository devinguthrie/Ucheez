/**
 * PermissionService integration tests.
 * Covers: camera, library, notification — granted and denied paths.
 */

import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import * as ExpoLinking from 'expo-linking';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
}));

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));

jest.mock('expo-linking', () => ({
  openSettings: jest.fn(),
}));

import {
  requestCamera,
  requestLibrary,
  requestNotifications,
} from '../src/services/PermissionService';

const mockReqCamera = ImagePicker.requestCameraPermissionsAsync as jest.Mock;
const mockReqLibrary = ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock;
const mockGetNotifPerms = Notifications.getPermissionsAsync as jest.Mock;
const mockReqNotifPerms = Notifications.requestPermissionsAsync as jest.Mock;
const mockOpenSettings = ExpoLinking.openSettings as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
describe('requestCamera', () => {
  it('returns "granted" when permission is approved', async () => {
    mockReqCamera.mockResolvedValue({ status: 'granted' });
    const result = await requestCamera();
    expect(result).toBe('granted');
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });

  it('returns "denied" and redirects to Settings when permission is denied', async () => {
    mockReqCamera.mockResolvedValue({ status: 'denied' });
    const result = await requestCamera();
    expect(result).toBe('denied');
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// Library
// ---------------------------------------------------------------------------
describe('requestLibrary', () => {
  it('returns "granted" when permission is approved', async () => {
    mockReqLibrary.mockResolvedValue({ status: 'granted' });
    const result = await requestLibrary();
    expect(result).toBe('granted');
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });

  it('returns "denied" and redirects to Settings when permission is denied', async () => {
    mockReqLibrary.mockResolvedValue({ status: 'denied' });
    const result = await requestLibrary();
    expect(result).toBe('denied');
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
describe('requestNotifications', () => {
  it('returns "granted" immediately if permissions are already granted', async () => {
    mockGetNotifPerms.mockResolvedValue({ status: 'granted' });
    const result = await requestNotifications();
    expect(result).toBe('granted');
    expect(mockReqNotifPerms).not.toHaveBeenCalled();
  });

  it('returns "granted" after the OS dialog when user approves', async () => {
    mockGetNotifPerms.mockResolvedValue({ status: 'undetermined' });
    mockReqNotifPerms.mockResolvedValue({ status: 'granted' });
    const result = await requestNotifications();
    expect(result).toBe('granted');
  });

  it('returns "denied" after the OS dialog when user rejects', async () => {
    mockGetNotifPerms.mockResolvedValue({ status: 'undetermined' });
    mockReqNotifPerms.mockResolvedValue({ status: 'denied' });
    const result = await requestNotifications();
    expect(result).toBe('denied');
  });

  it('does NOT open Settings automatically when denied (caller handles it)', async () => {
    mockGetNotifPerms.mockResolvedValue({ status: 'undetermined' });
    mockReqNotifPerms.mockResolvedValue({ status: 'denied' });
    await requestNotifications();
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });
});
