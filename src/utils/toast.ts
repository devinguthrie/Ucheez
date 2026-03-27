import { Alert, Platform, ToastAndroid } from 'react-native';

/**
 * Show a brief, non-blocking toast on Android and a dismissible alert on iOS.
 * Replace with a proper toast library (e.g. react-native-toast-message) if richer UX is needed.
 */
export function showToast(message: string): void {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT);
  } else {
    Alert.alert('', message, [{ text: 'OK' }]);
  }
}
