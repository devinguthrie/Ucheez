/**
 * GalleryGrid component tests — empty state rendering.
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { GalleryGrid } from '../src/components/GalleryGrid';

describe('GalleryGrid', () => {
  it('renders the empty state illustration when photos array is empty', () => {
    const { getByText } = render(
      <GalleryGrid photos={[]} onPhotoPress={jest.fn()} />
    );
    expect(getByText('+')).toBeTruthy();
  });

  it('renders a photo item for each entry in the photos array', () => {
    const photos = [
      { uri: 'file:///docs/photo_1.jpg', thumbnailUri: 'file:///docs/thumb_1.jpg', takenAt: '2024-01-01T00:00:00.000Z' },
      { uri: 'file:///docs/photo_2.jpg', thumbnailUri: 'file:///docs/thumb_2.jpg', takenAt: '2024-01-02T00:00:00.000Z' },
    ];
    const { getAllByTestId } = render(
      <GalleryGrid photos={photos} onPhotoPress={jest.fn()} />
    );
    expect(getAllByTestId('gallery-photo-item')).toHaveLength(2);
  });

  it('calls onPhotoPress with the correct URI when a photo is pressed', () => {
    const onPhotoPress = jest.fn();
    const photos = [
      { uri: 'file:///docs/photo_1.jpg', thumbnailUri: 'file:///docs/thumb_1.jpg', takenAt: '2024-01-01T00:00:00.000Z' },
    ];
    const { getByTestId } = render(
      <GalleryGrid photos={photos} onPhotoPress={onPhotoPress} />
    );
    const item = getByTestId('gallery-photo-item');
    // Simulate press on the photo item
    fireEvent.press(item);
    expect(onPhotoPress).toHaveBeenCalledWith('file:///docs/photo_1.jpg');
  });
});
