/**
 * Root layout — registered ONCE here, not in any screen.
 *
 * Responsibilities:
 *   1. Initialize Sentry
 *   2. Load Playfair Display fonts + gate splash screen on ready
 *   3. Set up Android notification channel
 *   4. Configure foreground notification display
 *   5. Register the notification RECEIVED handler:
 *      a. Set ucheez_pending_celebration = 'true'
 *      b. Self-reschedule for now + 14 days
 *
 * CRITICAL: Notification useEffects run UNCONDITIONALLY — not gated on fontsLoaded.
 */
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Slot } from 'expo-router';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';
import * as SplashScreen from 'expo-splash-screen';
import { Audio } from 'expo-av';
import {
  useFonts,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_700Bold_Italic,
} from '@expo-google-fonts/playfair-display';
import { scheduleNextNotification } from '../src/services/NotificationService';
import { RadioService } from '../src/services/RadioService';

// Keep splash visible until fonts are loaded
SplashScreen.preventAutoHideAsync();

// Initialise Sentry early — DSN via SENTRY_DSN env var before release build
Sentry.init({
  dsn: process.env.SENTRY_DSN ?? '',
  enabled: process.env.NODE_ENV === 'production',
});

const PENDING_KEY = 'ucheez_pending_celebration';
const ANDROID_CHANNEL_ID = 'ucheez-reminders';

// Foreground notification display config
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlayfairDisplay_700Bold,
    PlayfairDisplay_700Bold_Italic,
  });

  // Audio session config + RadioService lifecycle — runs once, not gated on fonts
  useEffect(() => {
    void Audio.setAudioModeAsync({
      playsInSilentModeIOS: false,
      staysActiveInBackground: false,
      interruptionModeIOS: 1, // DUCK_OTHERS
      shouldDuckAndroid: true,
      interruptionModeAndroid: 1,
    }).catch(() => null);

    void RadioService.init();
    return () => { void RadioService.destroy(); };
  }, []);

  // Android notification channel — runs unconditionally, not gated on fonts
  useEffect(() => {
    if (Platform.OS === 'android') {
      void Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Grilled Cheese Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'notif.wav',
        vibrationPattern: [0, 250, 250, 250],
      });
    }
  }, []);

  // Notification RECEIVED handler — runs unconditionally, not gated on fonts
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(async () => {
      try {
        await AsyncStorage.setItem(PENDING_KEY, 'true');
      } catch {
        Sentry.addBreadcrumb({
          category: 'notification',
          message: 'pendingCelebration write failed',
          level: 'warning',
        });
      }
      const nextDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      await scheduleNextNotification(nextDate);
    });
    return () => sub.remove();
  }, []);

  // Hide splash only after fonts are ready
  useEffect(() => {
    if (fontsLoaded) void SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return <Slot />;
}
