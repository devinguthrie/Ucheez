/**
 * PermissionService — request camera, photo library, and notification permissions.
 * Permissions are requested at moment-of-use, never on cold launch.
 * If denied, opens the OS settings screen so the user can grant manually.
 */
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import * as Linking from 'expo-linking';

export type PermissionResult = 'granted' | 'denied';

/** Request camera permission, opening Settings on denial. */
export async function requestCamera(): Promise<PermissionResult> {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status === 'granted') return 'granted';
  Linking.openSettings();
  return 'denied';
}

/** Request photo library permission, opening Settings on denial. */
export async function requestLibrary(): Promise<PermissionResult> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status === 'granted') return 'granted';
  Linking.openSettings();
  return 'denied';
}

/**
 * Request notification permission.
 * Does NOT open settings automatically — caller should show a pre-prompt explanation
 * modal before calling this, and show the "Enable in Settings" prompt separately on denial.
 */
export async function requestNotifications(): Promise<PermissionResult> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return 'granted';

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted' ? 'granted' : 'denied';
}
