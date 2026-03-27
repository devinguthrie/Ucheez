/**
 * CheezRadio — fixed bottom banner media player.
 *
 * Layout:
 *   ImageBackground (toast-bg.png, cover)
 *   └── LinearGradient overlay (dark amber, 0.88 → 0.72)
 *       ├── Left: "CHEEZ RADIO" label + track title
 *       ├── Center: |<< play/pause >>|
 *       └── Right: volume slider
 *
 * Banner height: ~88dp + bottom safe area inset.
 * HomeScreen scrollView paddingBottom must be >= 140dp to clear it.
 */
import React from 'react';
import {
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Slider from '@react-native-community/slider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRadio } from '../hooks/useRadio';
import { colors, fontSizes, spacing } from '../constants/theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TOAST_BG = require('../../assets/toast-bg.png');

export function CheezRadio() {
  const { isPlaying, state, trackTitle, volume, play, pause, skipNext, skipBack, setVolume } =
    useRadio();
  const insets = useSafeAreaInsets();

  const skipBackDisabled = state === 'intro' || state === 'intro_paused' || state === 'crossfading';
  const controlsDisabled = state === 'idle' || state === 'loading' || state === 'crossfading';

  return (
    <ImageBackground source={TOAST_BG} style={styles.bg} resizeMode="cover">
      <LinearGradient
        colors={['rgba(26,20,16,0.88)', 'rgba(26,20,16,0.72)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.gradient, { paddingBottom: Math.max(insets.bottom, 8) }]}
      >
        {/* Row 1: label + controls */}
        <View style={styles.row}>
          {/* Left: title area */}
          <View style={styles.titleArea}>
            <Text style={styles.label}>CHEEZ RADIO</Text>
            <Text style={styles.trackTitle} numberOfLines={1}>
              {state === 'loading' ? 'Loading…' : trackTitle}
            </Text>
          </View>

          {/* Center: transport controls */}
          <View style={styles.controls}>
            <Pressable
              onPress={() => void skipBack()}
              disabled={skipBackDisabled || controlsDisabled}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Skip back"
            >
              <Text style={[styles.controlIcon, (skipBackDisabled || controlsDisabled) && styles.controlDisabled]}>
                {'|◁'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void (isPlaying ? pause() : play())}
              disabled={controlsDisabled}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              <Text style={[styles.playIcon, controlsDisabled && styles.controlDisabled]}>
                {isPlaying ? '⏸' : '▶'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void skipNext()}
              disabled={controlsDisabled}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Skip next"
            >
              <Text style={[styles.controlIcon, controlsDisabled && styles.controlDisabled]}>
                {'▷|'}
              </Text>
            </Pressable>
          </View>

          {/* Right: volume */}
          <View style={styles.volumeArea}>
            <Text style={styles.volIcon}>🔊</Text>
          </View>
        </View>

        {/* Row 2: volume slider (full width) */}
        <Slider
          value={volume}
          minimumValue={0}
          maximumValue={1}
          onValueChange={(v) => void setVolume(v)}
          minimumTrackTintColor={colors.accent}
          maximumTrackTintColor={colors.border}
          thumbTintColor={colors.primary}
          style={styles.slider}
        />
      </LinearGradient>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: {
    width: '100%',
  },
  gradient: {
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  titleArea: {
    flex: 1,
  },
  label: {
    fontSize: 9,
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    color: colors.accent,
    fontWeight: '700',
  },
  trackTitle: {
    fontSize: fontSizes.sm,
    color: colors.text,
    fontWeight: '600',
    marginTop: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  controlIcon: {
    fontSize: 16,
    color: colors.text,
    fontWeight: '700',
  },
  playIcon: {
    fontSize: 22,
    color: colors.primary,
    fontWeight: '700',
  },
  controlDisabled: {
    opacity: 0.35,
  },
  volumeArea: {
    width: 24,
    alignItems: 'center',
  },
  volIcon: {
    fontSize: 14,
  },
  slider: {
    marginTop: 2,
    marginHorizontal: -spacing.xs,
  },
});
