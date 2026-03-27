/**
 * GalleryGrid — polaroid-style grid of saved grilled cheese photos.
 *
 * Empty state: dark placeholder cells with dashed gold border.
 * First empty cell shows a faint '+' hint. Others are blank.
 * Rotation derived from index (stable, not random).
 */
import React from 'react';
import {
  Dimensions,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, fontSizes, spacing } from '../constants/theme';
import type { GalleryPhoto } from '../services/PhotoStore';

const COLUMN_COUNT = 3;
const CARD_MARGIN = spacing.sm;
const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_SIZE = (SCREEN_WIDTH - CARD_MARGIN * (COLUMN_COUNT + 1)) / COLUMN_COUNT;

function stableRotation(index: number): string {
  return `${(index % 5) * 0.8 - 2}deg`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit' });
}

type Props = {
  photos: GalleryPhoto[];
  onPhotoPress?: (uri: string) => void;
};

export function GalleryGrid({ photos, onPhotoPress }: Props) {
  if (photos.length === 0) {
    return (
      <View style={styles.list}>
        <View style={styles.grid}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.emptyCell}>
              {i === 0 && <Text style={styles.emptyCellHint}>+</Text>}
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      <View style={styles.grid}>
        {photos.map((item, index) => (
          <Pressable
            key={item.uri}
            testID="gallery-photo-item"
            onPress={() => onPhotoPress?.(item.uri)}
            style={[styles.card, { transform: [{ rotate: stableRotation(index) }] }]}
          >
            <Image source={{ uri: item.uri }} style={styles.photo} resizeMode="cover" />
            <Text style={styles.date}>{formatDate(item.takenAt)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: CARD_MARGIN,
    paddingTop: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  card: {
    width: CARD_SIZE,
    backgroundColor: '#221A10',
    margin: CARD_MARGIN / 2,
    padding: 6,
    paddingBottom: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 3,
    alignItems: 'center',
  },
  photo: {
    width: '100%',
    aspectRatio: 1,
  },
  date: {
    marginTop: 4,
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  emptyCell: {
    width: CARD_SIZE,
    aspectRatio: 1,
    margin: CARD_MARGIN / 2,
    backgroundColor: '#221A10',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderEmphasis,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCellHint: {
    fontSize: 18,
    color: colors.borderEmphasis,
  },
});
