/**
 * CelebrationOverlay — full-screen animation shown when pendingCelebration is true.
 * Tapping anywhere dismisses the overlay.
 */
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Asset } from 'expo-asset';
import { colors, fontSizes, spacing } from '../constants/theme';

const HTML_ASSET = require('../../assets/rubber_hose_grilled_cheese.html');

type Props = {
  visible: boolean;
  onDismiss: () => void;
};

export function CelebrationOverlay({ visible, onDismiss }: Props) {
  const { width } = useWindowDimensions();
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    Asset.loadAsync(HTML_ASSET).then(([asset]) => {
      if (asset.localUri != null) setUri(asset.localUri);
    });
  }, []);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View testID="celebration-overlay" style={styles.root}>

        {/* ── Animation section (tappable to dismiss) ── */}
        <Pressable
          testID="celebration-backdrop"
          style={styles.animationSection}
          onPress={onDismiss}
        >
          {uri != null && (
            <WebView
              source={{ uri }}
              style={[styles.webview, { width, height: width * 1.08 }]}
              scrollEnabled={false}
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              allowFileAccess
            />
          )}
          <View style={[styles.textRow, { bottom: width * 1.08 / 6 }]}>
            <Text style={styles.label}>🧀 Grilled cheese achieved! 🧀</Text>
            <Text style={styles.sub}>Tap to continue</Text>
          </View>
        </Pressable>

      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(26,20,16,0.96)',
  },
  animationSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 0,
  },
  webview: {
    backgroundColor: 'transparent',
  },
  textRow: {
    position: 'absolute',
    alignItems: 'center',
    left: 0,
    right: 0,
  },
  label: {
    color: colors.accent,
    fontSize: fontSizes.xl,
    fontWeight: '700',
    textAlign: 'center',
  },
  sub: {
    color: colors.text,
    fontSize: fontSizes.sm,
    marginTop: spacing.xs,
    opacity: 0.7,
  },
});
