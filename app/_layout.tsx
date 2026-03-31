/**
 * Root layout — registered ONCE here, not in any screen.
 *
 * Responsibilities:
 *   1. Load Playfair Display fonts + gate splash screen on ready
 *   2. Set up Android notification channel
 *   3. Configure foreground notification display
 *   4. Register the notification RECEIVED handler:
 *      a. Play notif.wav explicitly (foreground case; background uses channel sound natively)
 *      b. Self-reschedule for now + 14 days
 *
 * CRITICAL: Notification useEffects run UNCONDITIONALLY — not gated on fontsLoaded.
 */
import { useEffect } from 'react';
import { Platform, AppState } from 'react-native';
import { Slot } from 'expo-router';
import * as Notifications from 'expo-notifications';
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

const ANDROID_CHANNEL_ID = 'ucheez-reminders-v2';

// Foreground notification display config
// shouldPlaySound: false — we play notif.wav ourselves in addNotificationReceivedListener
// so the custom sound fires regardless of foreground/background state.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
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

    // Re-init audio when app returns from background (OS may have released sounds)
    let prevAppState = AppState.currentState;
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (prevAppState === 'background' && nextState === 'active') {
        void RadioService.handleForeground();
      }
      prevAppState = nextState;
    });

    return () => {
      appStateSub.remove();
      void RadioService.destroy();
    };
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
  // This fires only in the foreground; background/killed delivery uses the channel sound natively.
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(async () => {
      // Play the custom sound explicitly for foreground notifications.
      try {
        const { sound } = await Audio.Sound.createAsync(
          require('../assets/sounds/notif.wav') as number
        );
        await sound.playAsync();
        sound.setOnPlaybackStatusUpdate((status) => {
          if ('didJustFinish' in status && status.didJustFinish) {
            void sound.unloadAsync();
          }
        });
      } catch {
        // Non-critical — notification banner still shows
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
