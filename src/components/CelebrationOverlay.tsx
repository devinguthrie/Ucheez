/**
 * CelebrationOverlay — full-screen animation shown when pendingCelebration is true.
 * Dismisses on tap anywhere.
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
      <Pressable testID="celebration-backdrop" style={styles.backdrop} onPress={onDismiss}>
        <View testID="celebration-overlay" style={styles.container}>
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
            <Text style={styles.sub}>Tap anywhere to continue</Text>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(26,20,16,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    alignItems: 'center',
    position: 'relative',
  },
  webview: {
    backgroundColor: 'transparent',
  },
  textRow: {
    position: 'absolute',
    alignItems: 'center',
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
