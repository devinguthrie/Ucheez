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
import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  ImageBackground,
  Modal,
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
import Svg, { Path } from 'react-native-svg';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TOAST_BG = require('../../assets/toast-bg.png') as number;

// Visual length of the vertical slider (dp)
const SLIDER_LEN = 140;

export function CheezRadio() {
  const { isPlaying, state, trackTitle, volume, play, pause, skipNext, skipBack, setVolume } =
    useRadio();
  const insets = useSafeAreaInsets();

  const [sliderVol, setSliderVol] = useState(volume);
  const isDragging = useRef(false);
  const [volOpen, setVolOpen] = useState(false);
  const [popoverBottom, setPopoverBottom] = useState<number>(80);
  const [popoverRight, setPopoverRight] = useState<number>(spacing.md);
  const volBtnRef = useRef<View>(null);

  useEffect(() => {
    if (!isDragging.current) setSliderVol(volume);
  }, [volume]);

  const skipBackDisabled = state === 'intro' || state === 'intro_paused' || state === 'crossfading';
  const controlsDisabled = state === 'idle' || state === 'loading' || state === 'crossfading';

  const openVolume = () => {
    volBtnRef.current?.measure((_x, _y, w, _h, px, py) => {
      const { height: winH, width: winW } = Dimensions.get('window');
      setPopoverBottom(winH - py + 8);     // 8dp gap above the button top
      setPopoverRight(winW - px - w);      // right edge aligns with button right
      setVolOpen(true);
    });
  };

  return (
    <>
      <ImageBackground source={TOAST_BG} style={styles.bg} resizeMode="cover">
        <LinearGradient
          colors={['rgba(26,20,16,0.88)', 'rgba(26,20,16,0.72)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[styles.gradient, { paddingBottom: Math.max(insets.bottom, 8) }]}
        >
          {/* Single row: label | controls | volume button */}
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
              {isPlaying ? (
                <View style={[styles.pauseIcon, controlsDisabled && styles.controlDisabled]}>
                  <View style={styles.pauseBar} />
                  <View style={styles.pauseBar} />
                </View>
              ) : (
                <Text style={[styles.playIcon, controlsDisabled && styles.controlDisabled]}>
                  {'\u25B6'}
                </Text>
              )}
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

          {/* Right: volume icon button */}
          <Pressable
            ref={volBtnRef}
            onPress={openVolume}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Volume"
            style={styles.volumeBtn}
          >
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path d="M3 9v6h4l5 5V4L7 9H3z" fill={volOpen ? colors.accent : colors.text} />
              <Path
                d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"
                fill={volOpen ? colors.accent : colors.text}
              />
              <Path
                d="M19 12c0-3.53-2.04-6.58-5-8.05v16.11c2.96-1.48 5-4.52 5-8.06z"
                fill={volOpen ? colors.accent : colors.text}
              />
            </Svg>
          </Pressable>
          </View>
        </LinearGradient>
      </ImageBackground>

      {/* Volume popover — transparent Modal with vertical slider */}
      <Modal
        visible={volOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setVolOpen(false)}
      >
        {/* Full-screen backdrop: tap to dismiss */}
        <Pressable style={styles.backdrop} onPress={() => setVolOpen(false)}>
          {/* Popover box: stopPropagation prevents backdrop from closing on slider interaction */}
          <Pressable
            style={[styles.popover, { bottom: popoverBottom, right: popoverRight }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Slider
              style={styles.verticalSlider}
              value={sliderVol}
              minimumValue={0}
              maximumValue={1}
              tapToSeek
              onValueChange={(v) => {
                isDragging.current = true;
                setSliderVol(v);
                void setVolume(v);
              }}
              onSlidingComplete={(v) => {
                isDragging.current = false;
                void setVolume(v);
              }}
              minimumTrackTintColor={colors.accent}
              maximumTrackTintColor={'rgba(255,255,255,0.30)'}
              thumbTintColor={colors.primary}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bg: {
    width: '100%',
  },
  gradient: {
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
  },
  titleArea: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    color: colors.accent,
    fontWeight: '700',
  },
  trackTitle: {
    fontSize: fontSizes.md,
    color: colors.text,
    fontWeight: '600',
    marginTop: 3,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md + 4,
  },
  controlIcon: {
    fontSize: 20,
    color: colors.text,
    fontWeight: '700',
  },
  playIcon: {
    fontSize: 28,
    color: colors.primary,
    fontWeight: '700',
  },
  pauseIcon: {
    width: 28,
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pauseBar: {
    width: 5,
    height: 22,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  controlDisabled: {
    opacity: 0.35,
  },
  volumeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ── Volume popover ────────────────────────────────────────────────
  backdrop: {
    flex: 1,
  },
  popover: {
    position: 'absolute',
    // Slider is SLIDER_LEN×40 in layout; rotated 90° it visually appears 40×SLIDER_LEN.
    // Size the container to the visual dimensions so the pill looks right.
    width: 52,               // visual width: 40px slider + 6px padding each side
    height: SLIDER_LEN + 24, // visual height: SLIDER_LEN + 12px padding top/bottom
    backgroundColor: 'rgba(20,16,10,0.94)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(245,200,66,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible', // let slider layout box extend beyond container
  },
  verticalSlider: {
    // Layout: SLIDER_LEN×40. After rotate(-90°) visual: 40×SLIDER_LEN.
    // -90° (counter-clockwise): min(0) → bottom, max(1) → top.
    // minimumTrackTintColor fills from bottom to thumb, so top = full orange ✓
    width: SLIDER_LEN,
    height: 40,
    transform: [{ rotate: '-90deg' }],
  },
});
