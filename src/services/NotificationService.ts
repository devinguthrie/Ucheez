/**
 * NotificationService — schedule, cancel, and build content for biweekly reminders.
 *
 * Key contract (from plan):
 *  - Always schedule-new THEN cancel-old to avoid a window with zero notifications.
 *  - Notification content (title, image) is baked at schedule time — no dynamic fire-time content.
 *  - buildContent accepts an optional pre-loaded galleryPhotos to avoid a redundant loadGallery() call.
 *
 * ASCII flow — scheduleNextNotification:
 *
 *   scheduleNotificationAsync(newDate)
 *       → FAIL → toast, return early (old notif still live)
 *   cancelScheduledNotificationAsync(oldId)
 *       → FAIL → Sentry breadcrumb (possible duplicate — acceptable)
 *   AsyncStorage.multiSet([notif_id, next_notif])
 */
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sentry from '@sentry/react-native';
import { loadGallery, type GalleryPhoto } from './PhotoStore';
import { showToast } from '../utils/toast';

// Lazy require avoids bundler issues with JSON assets in non-standard paths
const notifMessages: Array<{ title: string; subtitle: string }> = require('../assets/notif_messages.json');
const notifMessagesFallback: Array<{ title: string; subtitle: string }> = require('../assets/notif_messages_fallback.json');

const NOTIF_ID_KEY = 'ucheez_notif_id';
const NEXT_NOTIF_KEY = 'ucheez_next_notif';
const NOTIF_THUMB_PATH = `${FileSystem.documentDirectory}ucheez_notif_thumb.jpg`;

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Check whether notification permissions are currently granted. */
export async function isPermitted(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

/**
 * Build notification content at schedule time.
 * If gallery has photos: picks a random thumbnail, copies it to a stable path.
 * Falls back to text-only notification if the copy fails or gallery is empty.
 */
async function buildContent(galleryPhotos?: GalleryPhoto[]) {
  const photos = galleryPhotos ?? (await loadGallery());

  let title: string;
  let body: string | undefined;
  let imageUri: string | undefined;

  if (photos.length > 0) {
    const messages = notifMessages.length > 0 ? notifMessages : notifMessagesFallback;
    const msg = pickRandom(messages);
    title = msg.title;
    body = msg.subtitle;

    const chosen = pickRandom(photos);
    try {
      await FileSystem.copyAsync({ from: chosen.thumbnailUri, to: NOTIF_THUMB_PATH });
      imageUri = NOTIF_THUMB_PATH;
    } catch {
      Sentry.addBreadcrumb({
        category: 'notification',
        message: 'thumb copy failed — using fallback image',
        level: 'warning',
      });
    }
  } else {
    const msg = pickRandom(
      notifMessagesFallback.length > 0
        ? notifMessagesFallback
        : [{ title: "Time for a grilled cheese!", subtitle: "It's been 2 weeks. You know what to do." }]
    );
    title = msg.title;
    body = msg.subtitle;
  }

  return { title, body, imageUri };
}

/**
 * Schedule the next biweekly notification using the safe swap pattern:
 * schedule-new → cancel-old → persist IDs.
 *
 * @param triggerDate  When the notification should fire.
 * @param galleryPhotos  Optional pre-loaded gallery — avoids a redundant loadGallery() call.
 */
export async function scheduleNextNotification(
  triggerDate: Date,
  galleryPhotos?: GalleryPhoto[]
): Promise<void> {
  const content = await buildContent(galleryPhotos);

  // Schedule new notification first
  let newId: string;
  try {
    newId = await Notifications.scheduleNotificationAsync({
      content: {
        title: content.title,
        body: content.body,
        sound: 'notif.wav',
        android: { channelId: 'ucheez-reminders' },
        ...(content.imageUri
          ? { attachments: [{ identifier: null, url: content.imageUri, type: null }] }
          : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });
  } catch {
    showToast("Couldn't schedule notification, please try again");
    return; // Old notification is still live — safe
  }

  // Cancel old notification AFTER new is confirmed
  try {
    const oldId = await AsyncStorage.getItem(NOTIF_ID_KEY);
    if (oldId) {
      await Notifications.cancelScheduledNotificationAsync(oldId);
    }
  } catch {
    Sentry.addBreadcrumb({
      category: 'notification',
      message: 'cancel old notif failed — possible duplicate',
      level: 'warning',
    });
  }

  // Persist new ID and scheduled date
  await AsyncStorage.multiSet([
    [NOTIF_ID_KEY, newId],
    [NEXT_NOTIF_KEY, triggerDate.toISOString()],
  ]);
}

/** Read the persisted next notification date (or null if never scheduled). */
export async function getNextNotifDate(): Promise<Date | null> {
  const iso = await AsyncStorage.getItem(NEXT_NOTIF_KEY);
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}
