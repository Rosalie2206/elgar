import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Alert, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';

import { setSelectedImage } from '@/lib/selected-image';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

export default function TabTwoScreen() {
  const { width, height } = useWindowDimensions();
  const defaultSources = [
    require('@/assets/images/elgar-golden-1.png'),
    require('@/assets/images/elgar-golden-2.png'),
    require('@/assets/images/elgar-illustration.png'),
    require('@/assets/images/elgar-illustration.png'),
    require('@/assets/images/elgar-illustration.png'),
    require('@/assets/images/elgar-illustration.png'),
  ];
  const [images, setImages] = useState(
    Array.from({ length: 6 }, (_, i) => ({
      id: i,
      uri: null as string | null,
      defaultSource: defaultSources[i],
    }))
  );

  const isSmallScreen = width < 400;
  const isTabletOrWeb = width >= 768;

  const paddingTop = isSmallScreen ? 48 : 80;
  const paddingBottom = isSmallScreen ? 24 : 40;
  const paddingHorizontal = isSmallScreen ? 20 : 32;
  const buttonHeight = 50;
  const buttonMarginBottom = 40;
  
  // Calculate available space for grid
  const availableWidth = Math.min(width - paddingHorizontal * 2, isTabletOrWeb ? 430 - paddingHorizontal * 2 : width - paddingHorizontal * 2);
  const availableHeight = height - paddingTop - paddingBottom - buttonHeight - buttonMarginBottom;
  
  // Calculate image size: 3 columns with 8px gap between
  const gap = 8;
  const imageWidth = (availableWidth - gap * 2) / 3;
  // For 2 rows with gap between
  const imageHeight = (availableHeight - gap) / 2;
  // Use the smaller dimension to keep images square
  const imageSize = Math.min(imageWidth, imageHeight);

  const pickImage = async () => {
    // Request permissions
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Sorry, we need camera roll permissions to upload images!');
      return;
    }

    // Launch image picker
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const emptyIndex = images.findIndex((img) => img.uri === null);
      const indexToUpdate = emptyIndex !== -1 ? emptyIndex : 0;
      const uploadedUri = result.assets[0].uri;

      const newImages = [...images];
      newImages[indexToUpdate] = {
        ...newImages[indexToUpdate],
        uri: uploadedUri,
      };
      setImages(newImages);

      setSelectedImage(uploadedUri, null);
      router.push({ pathname: '/image-detail', params: { uri: uploadedUri, defaultIndex: '' } });
    }
  };

  return (
    <ThemedView
      style={[
        styles.container,
        {
          paddingTop,
          paddingBottom,
          paddingHorizontal,
          maxWidth: isTabletOrWeb ? 430 : '100%',
          alignSelf: 'center',
        },
      ]}
      lightColor="#F0F8FA">
      <View style={styles.gridWrapper}>
        <View style={[styles.grid, { gap }]}>
          {images.map((item) => (
            <Pressable
              key={item.id}
              style={[styles.gridItem, { width: imageSize, height: imageSize }]}
              onPress={() => {
                setSelectedImage(item.uri, item.uri ? null : item.id);
                router.push({
                  pathname: '/image-detail',
                  params: {
                    uri: item.uri || '',
                    defaultIndex: item.uri ? '' : String(item.id),
                  },
                });
              }}>
              <Image
                source={item.uri ? { uri: item.uri } : item.defaultSource}
                style={styles.gridImage}
                contentFit="cover"
              />
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.buttonRow}>
        <Pressable
          style={[
            styles.primaryButton,
            isSmallScreen && { paddingHorizontal: 24 },
          ]}
          onPress={pickImage}>
          <ThemedText
            style={styles.primaryButtonLabel}
            lightColor="#0077CC">
            Upload your own
          </ThemedText>
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gridWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
  },
  gridItem: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  primaryButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#0077CC',
    backgroundColor: '#FFFFFF',
  },
  primaryButtonLabel: {
    fontSize: 18,
    fontWeight: '600',
  },
});
