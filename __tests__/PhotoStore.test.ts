/**
 * PhotoStore unit tests.
 *
 * Mocks:
 *  - expo-file-system
 *  - expo-image-manipulator
 *  - @react-native-async-storage/async-storage
 *  - @sentry/react-native
 *  - ../src/utils/toast
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Sentry from '@sentry/react-native';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  copyAsync: jest.fn(),
  deleteAsync: jest.fn(),
  getInfoAsync: jest.fn(),
}));

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: { JPEG: 'jpeg' },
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

import { loadGallery, savePhoto, invalidateCache, _resetFilterFlag } from '../src/services/PhotoStore';

const mockCopyAsync = FileSystem.copyAsync as jest.Mock;
const mockDeleteAsync = FileSystem.deleteAsync as jest.Mock;
const mockGetInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const mockManipulate = ImageManipulator.manipulateAsync as jest.Mock;
const { showToast } = require('../src/utils/toast');

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  // Reset both the session cache and the dead URI filter flag
  invalidateCache();
  _resetFilterFlag();
});

// ---------------------------------------------------------------------------
// loadGallery
// ---------------------------------------------------------------------------

describe('loadGallery', () => {
  it('returns empty array when AsyncStorage has no entry', async () => {
    const photos = await loadGallery();
    expect(photos).toEqual([]);
  });

  it('returns cached result on second call (no repeated file I/O)', async () => {
    const data = JSON.stringify([
      { uri: 'file:///docs/photo_1.jpg', thumbnailUri: 'file:///docs/thumb_1.jpg', takenAt: '2024-01-01T00:00:00.000Z' },
    ]);
    await AsyncStorage.setItem('ucheez_gallery', data);
    mockGetInfoAsync.mockResolvedValue({ exists: true });

    // First call populates the cache
    const first = await loadGallery();
    // Second call should return the cached reference
    const second = await loadGallery();

    // Both calls return equal content
    expect(first).toEqual(second);
    // getInfoAsync should only be called once (second call uses in-memory cache)
    expect(mockGetInfoAsync).toHaveBeenCalledTimes(1);
  });

  it('returns empty array when AsyncStorage throws', async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('Storage error'));
    const photos = await loadGallery();
    expect(photos).toEqual([]);
  });

  it('returns empty array if stored JSON is not an array', async () => {
    await AsyncStorage.setItem('ucheez_gallery', JSON.stringify({ not: 'an array' }));
    mockGetInfoAsync.mockResolvedValue({ exists: true });
    const photos = await loadGallery();
    expect(photos).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// loadGallery — dead URI filter
// ---------------------------------------------------------------------------

describe('loadGallery — dead URI filter', () => {
  it('filters out photos whose URIs no longer exist on disk', async () => {
    const alive = { uri: 'file:///docs/photo_alive.jpg', thumbnailUri: 'file:///docs/thumb_alive.jpg', takenAt: '2024-01-01T00:00:00.000Z' };
    const dead = { uri: 'file:///docs/photo_dead.jpg', thumbnailUri: 'file:///docs/thumb_dead.jpg', takenAt: '2024-01-02T00:00:00.000Z' };
    await AsyncStorage.setItem('ucheez_gallery', JSON.stringify([alive, dead]));

    mockGetInfoAsync
      .mockResolvedValueOnce({ exists: true })   // alive
      .mockResolvedValueOnce({ exists: false });  // dead

    const photos = await loadGallery();
    expect(photos).toHaveLength(1);
    expect(photos[0].uri).toBe(alive.uri);
    const persisted = await AsyncStorage.getItem('ucheez_gallery');
    expect(JSON.parse(persisted!)).toHaveLength(1);
  });

  it('adds a Sentry breadcrumb when dead URI write-back fails', async () => {
    const dead = { uri: 'file:///docs/photo_dead.jpg', thumbnailUri: 'file:///docs/thumb_dead.jpg', takenAt: '2024-01-02T00:00:00.000Z' };
    await AsyncStorage.setItem('ucheez_gallery', JSON.stringify([dead]));
    mockGetInfoAsync.mockResolvedValue({ exists: false });
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('Write failed'));

    await loadGallery();

    expect(Sentry.addBreadcrumb).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'storage', level: 'warning' })
    );
  });
});

// ---------------------------------------------------------------------------
// savePhoto
// ---------------------------------------------------------------------------

describe('savePhoto', () => {
  const SOURCE = 'file:///tmp/source.jpg';
  const MANIPULATED = 'file:///tmp/manipulated.jpg';

  function setupHappyPath() {
    mockCopyAsync.mockResolvedValue(undefined);
    mockManipulate.mockResolvedValue({ uri: MANIPULATED });
    mockDeleteAsync.mockResolvedValue(undefined);
  }

  it('happy path — returns a GalleryPhoto', async () => {
    setupHappyPath();
    const result = await savePhoto(SOURCE);

    expect(result).not.toBeNull();
    expect(result!.uri).toMatch(/photo_\d+\.jpg$/);
    expect(result!.thumbnailUri).toMatch(/thumb_\d+\.jpg$/);
    expect(result!.takenAt).toBeTruthy();
  });

  it('persists the photo to AsyncStorage on success', async () => {
    setupHappyPath();
    await savePhoto(SOURCE);

    const raw = await AsyncStorage.getItem('ucheez_gallery');
    const stored = JSON.parse(raw!);
    expect(stored).toHaveLength(1);
  });

  it('returns null and shows toast when file copy fails', async () => {
    mockCopyAsync.mockRejectedValueOnce(new Error('Copy failed'));

    const result = await savePhoto(SOURCE);
    expect(result).toBeNull();
    expect(showToast).toHaveBeenCalled();
  });

  it('cleans up dest file and shows toast when thumbnail generation fails', async () => {
    mockCopyAsync.mockResolvedValueOnce(undefined); // copy succeeds
    mockManipulate.mockRejectedValueOnce(new Error('Manipulate failed'));

    const result = await savePhoto(SOURCE);
    expect(result).toBeNull();
    expect(mockDeleteAsync).toHaveBeenCalled();
    expect(showToast).toHaveBeenCalled();
  });

  it('returns null when AsyncStorage read fails during save', async () => {
    mockCopyAsync.mockResolvedValue(undefined);
    mockManipulate.mockResolvedValue({ uri: MANIPULATED });
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('Read fail'));

    const result = await savePhoto(SOURCE);
    expect(result).toBeNull();
    expect(mockDeleteAsync).toHaveBeenCalledTimes(2); // both files cleaned up
    expect(showToast).toHaveBeenCalled();
  });

  it('returns null when AsyncStorage write fails during save', async () => {
    setupHappyPath();
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('Write fail'));

    const result = await savePhoto(SOURCE);
    expect(result).toBeNull();
    expect(mockDeleteAsync).toHaveBeenCalledTimes(2);
    expect(showToast).toHaveBeenCalled();
  });

  it('rejects duplicate URIs and shows toast', async () => {
    // Seed AsyncStorage with an existing photo at a known URI, then ensure
    // savePhoto generates the same destUri by controlling Date.now.
    const now = 1700000000000;
    jest.useFakeTimers();
    jest.setSystemTime(now);
    try {
      const destUri = `file:///docs/photo_${now}.jpg`;
      const thumbUri = `file:///docs/thumb_${now}.jpg`;
      const existing = { uri: destUri, thumbnailUri: thumbUri, takenAt: '2024-01-01T00:00:00.000Z' };
      await AsyncStorage.setItem('ucheez_gallery', JSON.stringify([existing]));

      mockCopyAsync.mockResolvedValue(undefined);
      mockManipulate.mockResolvedValue({ uri: 'file:///tmp/manipulated.jpg' });
      mockDeleteAsync.mockResolvedValue(undefined);

      const result = await savePhoto(SOURCE);
      expect(result).toBeNull();
      expect(showToast).toHaveBeenCalledWith(expect.stringContaining('already in gallery'));
    } finally {
      jest.useRealTimers();
    }
  });
});

