/**
 * PhotoStore — manages gallery photos in expo-file-system + AsyncStorage.
 *
 * Session cache strategy:
 *   - On first loadGallery() call (cold launch), reads AsyncStorage and runs dead URI filter.
 *   - All subsequent calls within the same app session return the cached array (no file I/O).
 *   - Cache is invalidated on every save/delete so the in-memory state stays consistent.
 *
 * Flow: save → copyToSandbox → generateThumbnail → duplicate check → append → persist → invalidate cache
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Sentry from '@sentry/react-native';
import { showToast } from '../utils/toast';

export type GalleryPhoto = {
  uri: string;
  thumbnailUri: string;
  takenAt: string; // ISO 8601
};

const GALLERY_KEY = 'ucheez_gallery';

// Module-level session cache — null means "not yet loaded this session"
let _sessionCache: GalleryPhoto[] | null = null;
let _filterRanThisSession = false;

/** Invalidate the in-memory cache so the next loadGallery() re-reads from storage. */
export function invalidateCache(): void {
  _sessionCache = null;
}

/** Reset the dead URI filter flag — for testing purposes only. */
export function _resetFilterFlag(): void {
  _filterRanThisSession = false;
}

/**
 * Load the gallery.
 * - Returns cached array if already loaded this session.
 * - On cold launch: reads AsyncStorage, runs dead URI filter, populates cache.
 */
export async function loadGallery(): Promise<GalleryPhoto[]> {
  if (_sessionCache !== null) return _sessionCache;

  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(GALLERY_KEY);
  } catch {
    _sessionCache = [];
    return [];
  }

  if (!raw) {
    _sessionCache = [];
    return [];
  }

  let photos: GalleryPhoto[] = [];
  try {
    photos = JSON.parse(raw) as GalleryPhoto[];
    if (!Array.isArray(photos)) photos = [];
  } catch {
    _sessionCache = [];
    return [];
  }

  // Dead URI filter — runs once per app session (cold launch only)
  if (!_filterRanThisSession) {
    _filterRanThisSession = true;
    const live: GalleryPhoto[] = [];
    for (const p of photos) {
      const info = await FileSystem.getInfoAsync(p.uri);
      if (info.exists) live.push(p);
    }
    if (live.length < photos.length) {
      try {
        await AsyncStorage.setItem(GALLERY_KEY, JSON.stringify(live));
      } catch {
        Sentry.addBreadcrumb({
          category: 'storage',
          message: 'dead URI write-back failed — stale metadata persists',
          level: 'warning',
        });
      }
    }
    photos = live;
  }

  _sessionCache = photos;
  return photos;
}

/**
 * Save a photo from a given source URI (camera capture or library import).
 * Returns the saved GalleryPhoto on success, or null on any failure.
 *
 * Steps: copy to sandbox → generate 512×512 thumbnail → duplicate check → persist metadata
 */
export async function savePhoto(sourceUri: string): Promise<GalleryPhoto | null> {
  const takenAt = new Date().toISOString();
  const timestamp = Date.now();
  const destUri = `${FileSystem.documentDirectory}photo_${timestamp}.jpg`;
  const thumbUri = `${FileSystem.documentDirectory}thumb_${timestamp}.jpg`;

  // Step 1: Copy to sandbox
  try {
    await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  } catch {
    showToast("Couldn't save photo, please try again");
    return null;
  }

  // Step 2: Generate 512×512 thumbnail
  try {
    const manipulated = await ImageManipulator.manipulateAsync(
      destUri,
      [{ resize: { width: 512, height: 512 } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
    );
    await FileSystem.copyAsync({ from: manipulated.uri, to: thumbUri });
  } catch {
    await FileSystem.deleteAsync(destUri, { idempotent: true });
    showToast("Couldn't process photo, please try again");
    return null;
  }

  // Step 3: Load existing gallery metadata
  let photos: GalleryPhoto[] = [];
  try {
    const raw = await AsyncStorage.getItem(GALLERY_KEY);
    if (raw) photos = JSON.parse(raw) as GalleryPhoto[];
    if (!Array.isArray(photos)) photos = [];
  } catch {
    await FileSystem.deleteAsync(destUri, { idempotent: true });
    await FileSystem.deleteAsync(thumbUri, { idempotent: true });
    showToast("Couldn't save photo, please try again");
    return null;
  }

  // Step 4: Duplicate URI guard
  if (photos.some((p) => p.uri === destUri)) {
    showToast('Photo already in gallery');
    await FileSystem.deleteAsync(destUri, { idempotent: true });
    await FileSystem.deleteAsync(thumbUri, { idempotent: true });
    return null;
  }

  // Step 5: Persist updated metadata
  const newPhoto: GalleryPhoto = { uri: destUri, thumbnailUri: thumbUri, takenAt };
  const updated = [...photos, newPhoto];
  try {
    await AsyncStorage.setItem(GALLERY_KEY, JSON.stringify(updated));
  } catch {
    await FileSystem.deleteAsync(destUri, { idempotent: true });
    await FileSystem.deleteAsync(thumbUri, { idempotent: true });
    showToast("Couldn't save photo, please try again");
    return null;
  }

  // Update session cache
  _sessionCache = updated;
  return newPhoto;
}

/**
 * Delete a photo from the gallery (file + AsyncStorage entry).
 */
export async function deletePhoto(uri: string): Promise<void> {
  const photos = await loadGallery();
  const target = photos.find((p) => p.uri === uri);
  if (!target) return;

  const updated = photos.filter((p) => p.uri !== uri);
  await AsyncStorage.setItem(GALLERY_KEY, JSON.stringify(updated));
  _sessionCache = updated;

  await FileSystem.deleteAsync(target.uri, { idempotent: true });
  await FileSystem.deleteAsync(target.thumbnailUri, { idempotent: true });
}
