/**
 * usePendingCelebration — encapsulates the pendingCelebration flag lifecycle.
 *
 * Returns { showCelebration, clearCelebration }
 *
 * Lifecycle:
 *   SET:     notification received handler sets 'ucheez_pending_celebration' = 'true' in AsyncStorage (app root)
 *   CHECKED: this hook checks on mount AND on AppState change to 'active'
 *   DELAY:   300ms guard before reading — gives the received handler time to write on cold launch
 *   CLEARED: caller invokes clearCelebration() after overlay is dismissed
 *
 * Also triggers missed-notification recovery on each check:
 *   - If ucheez_next_notif is in the future → skip (most common path, no OS call)
 *   - If ucheez_next_notif is in the past AND no scheduled notifications exist → reschedule silently
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as Sentry from '@sentry/react-native';
import { scheduleNextNotification } from '../services/NotificationService';

const PENDING_KEY = 'ucheez_pending_celebration';
const NEXT_NOTIF_KEY = 'ucheez_next_notif';
const CHECK_DELAY_MS = 300;

export function usePendingCelebration() {
  const [showCelebration, setShowCelebration] = useState(false);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  const checkFlags = useCallback(async () => {
    // Read pendingCelebration flag
    try {
      const val = await AsyncStorage.getItem(PENDING_KEY);
      if (val === 'true') {
        setShowCelebration(true);
      }
    } catch {
      // Non-critical; celebration simply won't show
    }

    // Missed notification recovery
    try {
      const iso = await AsyncStorage.getItem(NEXT_NOTIF_KEY);
      if (iso) {
        const nextDate = new Date(iso);
        if (!isNaN(nextDate.getTime()) && nextDate > new Date()) {
          // Future date — no recovery needed (fast path, no OS call)
          return;
        }
        // Past date — check if a notification is actually queued
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        if (scheduled.length === 0) {
          const recoveryDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
          try {
            await scheduleNextNotification(recoveryDate);
          } catch {
            Sentry.addBreadcrumb({
              category: 'notification',
              message: 'missed notification recovery reschedule failed',
              level: 'warning',
            });
          }
        }
      }
    } catch {
      // Non-critical
    }
  }, []);

  // Check on mount with 300ms cold-launch guard
  useEffect(() => {
    const timer = setTimeout(() => {
      void checkFlags();
    }, CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [checkFlags]);

  // Re-check on every foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (appState.current !== 'active' && nextState === 'active') {
        setTimeout(() => {
          void checkFlags();
        }, CHECK_DELAY_MS);
      }
      appState.current = nextState;
    });
    return () => sub.remove();
  }, [checkFlags]);

  const clearCelebration = useCallback(async () => {
    setShowCelebration(false);
    try {
      await AsyncStorage.setItem(PENDING_KEY, 'false');
    } catch {
      // Non-critical
    }
  }, []);

  return { showCelebration, clearCelebration };
}
