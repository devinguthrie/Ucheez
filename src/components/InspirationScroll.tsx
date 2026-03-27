/**
 * InspirationScroll — horizontal FlatList of grilled cheese inspiration cards.
 * Dark editorial style: dark card bg, golden border, Playfair Display Italic titles.
 */
import React, { useCallback } from 'react';
import {
  FlatList,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, fontSizes, radii, spacing } from '../constants/theme';
import { isSafeUrl } from '../utils/url';
import { showToast } from '../utils/toast';
import inspirationData from '../assets/inspiration.json';

type InspirationItem = {
  title: string;
  url: string;
  photo_url: string;
};

const data: InspirationItem[] = inspirationData;

async function openInspiration(url: string) {
  if (!isSafeUrl(url)) {
    showToast("Can't open that link");
    return;
  }
  const canOpen = await Linking.canOpenURL(url);
  if (!canOpen) {
    showToast("Couldn't open the link on this device");
    return;
  }
  await Linking.openURL(url);
}

function InspirationCard({ item }: { item: InspirationItem }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => void openInspiration(item.url)}
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.title}`}
    >
      <Image
        source={{ uri: item.photo_url }}
        style={styles.cardImage}
        resizeMode="cover"
      />
      <Text style={styles.title} numberOfLines={2}>
        {item.title}
      </Text>
    </Pressable>
  );
}

export function InspirationScroll() {
  const renderItem = useCallback(
    ({ item }: { item: InspirationItem }) => <InspirationCard item={item} />,
    []
  );

  if (data.length === 0) return null;

  return (
    <FlatList
      data={data}
      renderItem={renderItem}
      keyExtractor={(item) => item.url}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.list}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  card: {
    width: 120,
    marginRight: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardPressed: {
    opacity: 0.75,
  },
  cardImage: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radii.sm,
    marginBottom: spacing.xs,
    backgroundColor: 'rgba(38,30,20,0.8)',
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold_Italic',
    fontSize: fontSizes.xs,
    color: 'rgba(245,234,208,0.8)',
    lineHeight: 16,
  },
});
