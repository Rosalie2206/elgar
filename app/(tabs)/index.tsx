import { Image } from 'expo-image';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useRouter } from 'expo-router';

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();

  const isSmallScreen = width < 400;
  const isTabletOrWeb = width >= 768;

  const dogSize = Math.min(220, width * 0.5);

  return (
    <ThemedView
      style={[
        styles.container,
        {
          paddingTop: isSmallScreen ? 48 : 80,
          paddingBottom: isSmallScreen ? 24 : 40,
          paddingHorizontal: isSmallScreen ? 20 : 32,
          maxWidth: isTabletOrWeb ? 430 : '100%',
          alignSelf: 'center',
        },
      ]}
      lightColor="#F0F8FA">
      <View style={styles.dogWrapper}>
        <Image
          source={require('@/assets/images/elgar-illustration.png')}
          style={[styles.dogImage, { width: dogSize, height: dogSize }]}
          contentFit="contain"
        />
      </View>

      <View style={styles.buttonRow}>
        <Pressable
          style={[
            styles.primaryButton,
            isSmallScreen && { paddingHorizontal: 24 },
          ]}
          onPress={() => router.push('/explore')}>
          <ThemedText
            style={styles.primaryButtonLabel}
            lightColor="#0077CC">
            Find Elgar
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
  dogWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dogImage: {},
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
