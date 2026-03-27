/**
 * HomeScreen — dark editorial layout.
 *
 * Hero block (top):
 *   ◆ UCHEEZ wordmark
 *   Big Playfair Display headline with days counter
 *   — since your last one
 *   ─────────────────────────────────── divider
 *   NEXT REMINDER  [date ✎]  or  [Enable in Settings →]
 *   [📷 Take Photo]  [+ Import]
 *
 * Section 2 — INSPIRATION (editorial rule header)
 * Section 3 — YOUR CHEESE LOG (editorial rule header + gallery)
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Sharing from 'expo-sharing';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { colors, fontSizes, radii, spacing } from '../constants/theme';
import { CelebrationOverlay } from '../components/CelebrationOverlay';
import { GalleryGrid } from '../components/GalleryGrid';
import { InspirationScroll } from '../components/InspirationScroll';
import { TimePickerModal } from '../components/TimePickerModal';
import { usePendingCelebration } from '../hooks/usePendingCelebration';
import { loadGallery, savePhoto, type GalleryPhoto } from '../services/PhotoStore';
import { scheduleNextNotification, getNextNotifDate, isPermitted } from '../services/NotificationService';
import { requestCamera, requestLibrary, requestNotifications } from '../services/PermissionService';
import { CheezRadio } from '../components/CheezRadio';
import { showToast } from '../utils/toast';

// ---------------------------------------------------------------------------
// Section rule header — editorial divider style
// ---------------------------------------------------------------------------

function SectionRule({ label }: { label: string }) {
  return (
    <View style={styles.sectionRule}>
      <Text style={styles.sectionRuleText}>{label}</Text>
      <View style={styles.sectionRuleLine} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function HomeScreen() {
  const [gallery, setGallery] = useState<GalleryPhoto[]>([]);
  const [nextNotifDate, setNextNotifDate] = useState<Date | null>(null);
  const [notifPermitted, setNotifPermitted] = useState<boolean>(true);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [loadingGallery, setLoadingGallery] = useState(true);
  const [photoCelebration, setPhotoCelebration] = useState(false);
  const { showCelebration, clearCelebration } = usePendingCelebration();
  const [debugCelebration, setDebugCelebration] = useState(false);
  const celebrationVisible = showCelebration || debugCelebration || photoCelebration;
  const [viewerUri, setViewerUri] = useState<string | null>(null);

  // Load gallery + notification date on mount
  useEffect(() => {
    async function init() {
      const [photos, nextDate, permitted] = await Promise.all([
        loadGallery(),
        getNextNotifDate(),
        isPermitted(),
      ]);
      setGallery(photos);
      setNextNotifDate(nextDate);
      setNotifPermitted(permitted);
      setLoadingGallery(false);

      if (!nextDate && permitted) {
        const firstNotif = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
        await scheduleNextNotification(firstNotif, photos);
        setNextNotifDate(firstNotif);
      }
    }
    void init();
  }, []);

  // --- Photo actions ---

  const handleTakePhoto = useCallback(async () => {
    const permission = await requestCamera();
    if (permission === 'denied') return;
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: 'images',
      quality: 1,
      allowsEditing: false,
    });
    if (result.canceled) return;
    await handleSavePhoto(result.assets[0].uri);
  }, [gallery]);

  const handleImportPhoto = useCallback(async () => {
    const permission = await requestLibrary();
    if (permission === 'denied') return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      quality: 1,
      allowsMultipleSelection: false,
    });
    if (result.canceled) return;
    await handleSavePhoto(result.assets[0].uri);
  }, [gallery]);

  async function handleSavePhoto(sourceUri: string) {
    const saved = await savePhoto(sourceUri);
    if (!saved) return;
    const updatedGallery = [...gallery, saved];
    setGallery(updatedGallery);
    const nextDate = new Date(new Date(saved.takenAt).getTime() + 14 * 24 * 60 * 60 * 1000);
    await scheduleNextNotification(nextDate, updatedGallery);
    setNextNotifDate(nextDate);
    setPhotoCelebration(true);
  }

  const handleEnableNotifications = useCallback(async () => {
    const result = await requestNotifications();
    if (result === 'granted') {
      setNotifPermitted(true);
      const nextDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      await scheduleNextNotification(nextDate, gallery);
      setNextNotifDate(nextDate);
    } else {
      Linking.openSettings();
    }
  }, [gallery]);

  const handleReschedule = useCallback(
    async (newDate: Date) => {
      setPickerVisible(false);
      const prevDate = nextNotifDate;
      setNextNotifDate(newDate);
      try {
        await scheduleNextNotification(newDate, gallery);
      } catch {
        setNextNotifDate(prevDate);
        showToast("Couldn't reschedule, please try again");
      }
    },
    [nextNotifDate, gallery]
  );

  const handleCelebrationDismiss = useCallback(async () => {
    setPhotoCelebration(false);
    await clearCelebration();
  }, [clearCelebration]);

  // --- Days counter (based on most recent photo) ---

  const lastPhoto = gallery.length > 0
    ? gallery.reduce((a, b) => (a.takenAt > b.takenAt ? a : b))
    : null;

  const daysSinceLast = lastPhoto
    ? Math.round((Date.now() - new Date(lastPhoto.takenAt).getTime()) / 86_400_000)
    : null;

  const hadCheeseToday = daysSinceLast === 0;

  // --- Notification date formatting ---

  function formatNotifDate(d: Date | null): string {
    if (!d) return '—';
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  return (
    <View style={styles.root}>
      {/* Warm amber radial glow at the top */}
      <LinearGradient
        colors={['rgba(232,134,10,0.22)', 'transparent']}
        style={styles.topGlow}
        pointerEvents="none"
      />

      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* ── Hero Block ── */}
          <View style={styles.hero}>

            {/* Editorial headline */}
            {hadCheeseToday ? (
              <Text style={styles.headline}>
                {'You had a\n'}
                <Text style={styles.headlineAccent}>grilled cheese</Text>
                {'\ntoday. '}
                <Text style={styles.headlineDays}>Nice!</Text>
              </Text>
            ) : (
              <Text style={styles.headline}>
                {"You haven't had\na "}
                <Text style={styles.headlineAccent}>grilled cheese</Text>
                {'\n'}
                {daysSinceLast === null
                  ? 'yet'
                  : daysSinceLast === 1
                  ? 'in 1 day'
                  : `in ${daysSinceLast} days`}
                {'.'}
              </Text>
            )}

            {/* Divider */}
            <View style={styles.heroDivider} />

            {/* Next reminder row */}
            <View style={styles.reminderRow}>
              <Text style={styles.reminderLabel}>NEXT REMINDER</Text>
              {notifPermitted ? (
                <Pressable
                  onPress={() => setPickerVisible(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Edit notification time"
                >
                  <Text style={styles.reminderDate}>
                    {nextNotifDate ? `${formatNotifDate(nextNotifDate)}  ✎` : 'Loading…'}
                  </Text>
                </Pressable>
              ) : (
                <Pressable onPress={handleEnableNotifications} accessibilityRole="button">
                  <Text style={styles.reminderDenied}>Enable in Settings →</Text>
                </Pressable>
              )}
            </View>

            {/* CTA buttons */}
            <View style={styles.ctaRow}>
              <Pressable style={styles.takePhotoBtn} onPress={handleTakePhoto} accessibilityRole="button">
                <Text style={styles.takePhotoBtnText}>📷  Take Photo</Text>
              </Pressable>
              <Pressable style={styles.importBtn} onPress={handleImportPhoto} accessibilityRole="button">
                <Text style={styles.importBtnText}>+ Import</Text>
              </Pressable>
            </View>
          </View>

          {/* ── Section 2 — Inspiration ── */}
          <View style={styles.section}>
            <SectionRule label="Inspiration" />
            <InspirationScroll />
          </View>

          {/* ── Section 3 — Gallery ── */}
          <View style={styles.section}>
            <SectionRule label="Your Cheese Log" />
            {loadingGallery ? (
              <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.lg }} />
            ) : (
              <GalleryGrid photos={gallery} onPhotoPress={(uri) => setViewerUri(uri)} />
            )}
          </View>

          {/* Debug buttons — DEV only */}
          {__DEV__ && (
            <View style={styles.debugRow}>
              <Pressable style={styles.debugBtn} onPress={() => setDebugCelebration(true)} accessibilityRole="button">
                <Text style={styles.debugBtnText}>🧀 Debug: Trigger Celebration</Text>
              </Pressable>
              <Pressable
                style={styles.debugBtn}
                accessibilityRole="button"
                onPress={async () => {
                  const oneMinuteFromNow = new Date(Date.now() + 60 * 1000);
                  await scheduleNextNotification(oneMinuteFromNow, gallery);
                  setNextNotifDate(oneMinuteFromNow);
                }}
              >
                <Text style={styles.debugBtnText}>⏱ Debug: 1-min Timer</Text>
              </Pressable>
            </View>
          )}

        </ScrollView>

        {/* Full-screen photo viewer */}
        <Modal
          visible={viewerUri !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setViewerUri(null)}
        >
          <View style={styles.viewerBackdrop}>
            <Pressable style={styles.viewerClose} onPress={() => setViewerUri(null)} accessibilityRole="button" accessibilityLabel="Close photo">
              <Text style={styles.viewerCloseText}>✕</Text>
            </Pressable>
            {viewerUri && (
              <Image source={{ uri: viewerUri }} style={styles.viewerImage} resizeMode="contain" />
            )}
            <Pressable
              style={styles.viewerShareBtn}
              accessibilityRole="button"
              accessibilityLabel="Share photo"
              onPress={async () => {
                if (!viewerUri) return;
                const available = await Sharing.isAvailableAsync();
                if (available) {
                  await Sharing.shareAsync(viewerUri);
                } else {
                  showToast("Sharing isn't available on this device");
                }
              }}
            >
              <Text style={styles.viewerShareText}>Share</Text>
            </Pressable>
          </View>
        </Modal>

        <CelebrationOverlay
          visible={celebrationVisible}
          onDismiss={async () => {
            setDebugCelebration(false);
            await handleCelebrationDismiss();
          }}
        />

        <TimePickerModal
          visible={pickerVisible}
          currentDate={nextNotifDate ?? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)}
          onConfirm={handleReschedule}
          onCancel={() => setPickerVisible(false)}
        />

        {/* CheezRadio fixed bottom banner */}
        <CheezRadio />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 280,
  },
  safeArea: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 140, // clear CheezRadio banner (~88dp) + safe area inset
  },

  // ── Hero ──
  hero: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  wordmark: {
    fontFamily: 'System',
    fontSize: 10,
    letterSpacing: 4,
    textTransform: 'uppercase',
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  headline: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 44,
    lineHeight: 50,
    color: colors.text,
    letterSpacing: -0.5,
    marginBottom: spacing.sm,
  },
  headlineAccent: {
    fontFamily: 'PlayfairDisplay_700Bold_Italic',
    color: colors.accent,
    fontSize: 46,
  },
  headlineDays: {
    fontFamily: 'PlayfairDisplay_700Bold',
    color: colors.text,
  },
  heroDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  reminderLabel: {
    fontFamily: 'System',
    fontSize: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
  reminderDate: {
    fontSize: fontSizes.sm,
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  reminderDenied: {
    fontSize: fontSizes.sm,
    color: colors.error,
    textDecorationLine: 'underline',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  takePhotoBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    alignItems: 'center',
  },
  takePhotoBtnText: {
    color: colors.surfaceLight,
    fontWeight: '700',
    fontSize: fontSizes.md,
  },
  importBtn: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: 'rgba(245,200,66,0.4)',
    alignItems: 'center',
  },
  importBtnText: {
    color: colors.text,
    fontWeight: '600',
    fontSize: fontSizes.md,
  },

  // ── Section ──
  section: {
    marginTop: spacing.lg,
  },
  sectionRule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  sectionRuleText: {
    fontFamily: 'System',
    fontSize: 10,
    letterSpacing: 3,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
  sectionRuleLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },

  // ── Photo Viewer ──
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerClose: {
    position: 'absolute',
    top: 52,
    right: spacing.lg,
    zIndex: 10,
    padding: spacing.sm,
  },
  viewerCloseText: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '600',
  },
  viewerImage: {
    width: '100%',
    height: '80%',
  },
  viewerShareBtn: {
    position: 'absolute',
    bottom: 48,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.md,
  },
  viewerShareText: {
    color: colors.surfaceLight,
    fontWeight: '700',
    fontSize: fontSizes.md,
  },

  // ── Debug ──
  debugRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  debugBtn: {
    backgroundColor: '#f10101',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    alignSelf: 'flex-start',
  },
  debugBtnText: {
    color: '#FFFFFF',
    fontSize: fontSizes.xs,
    fontWeight: '700',
  },
});
