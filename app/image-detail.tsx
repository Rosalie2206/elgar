import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import * as blazeface from '@tensorflow-models/blazeface';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { getSelectedImage } from '@/lib/selected-image';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

interface Detection {
  bbox: [number, number, number, number]; // [x, y, width, height]
  class: string;
  score: number;
}

interface FaceDetection {
  topLeft: [number, number];
  bottomRight: [number, number];
  probability: number;
}

interface Selection {
  detection: Detection | null;
  faceDetection: FaceDetection | null;
  isFace: boolean;
  bbox: [number, number, number, number]; // Scaled bbox for display
}

export default function ImageDetailScreen() {
  const params = useLocalSearchParams<{ uri?: string; defaultIndex?: string }>();
  const { width, height } = useWindowDimensions();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [faceDetections, setFaceDetections] = useState<FaceDetection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const dogModelRef = useRef<cocoSsd.ObjectDetection | null>(null);
  const faceModelRef = useRef<blazeface.BlazeFaceModel | null>(null);
  const imageRef = useRef<View>(null);
  const imageDimensionsRef = useRef<{ width: number; height: number } | null>(null);
  const containerLayoutRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const pressableRef = useRef<View>(null);
  const resolvedSourceRef = useRef<{ uri: string | null; defaultIndex: number | null } | null>(null);

  const defaultSources = [
    require('@/assets/images/elgar-golden-1.png'),
    require('@/assets/images/elgar-golden-2.png'),
    require('@/assets/images/elgar-illustration.png'),
    require('@/assets/images/elgar-illustration.png'),
    require('@/assets/images/elgar-illustration.png'),
    require('@/assets/images/elgar-illustration.png'),
  ];

  if (resolvedSourceRef.current === null) {
    const fromStore = getSelectedImage();
    resolvedSourceRef.current = {
      uri: fromStore.uri ?? (params.uri && params.uri !== '' ? params.uri : null),
      defaultIndex: fromStore.defaultIndex ?? (params.defaultIndex !== undefined && params.defaultIndex !== '' ? Number(params.defaultIndex) : 2),
    };
  }
  const { uri, defaultIndex } = resolvedSourceRef.current;
  const imageSource = uri
    ? { uri }
    : defaultSources[defaultIndex !== undefined && defaultIndex !== null && !Number.isNaN(defaultIndex) ? defaultIndex : 2] ?? defaultSources[2];

  const imageSize = Math.min(width * 0.9, height * 0.7);

  useEffect(() => {
    const loadModels = async () => {
      try {
        await tf.ready();
        
        // Load both models in parallel
        const [dogModel, faceModel] = await Promise.all([
          cocoSsd.load(),
          blazeface.load(),
        ]);
        
        dogModelRef.current = dogModel;
        faceModelRef.current = faceModel;
        setIsLoading(false);
        
        // Run detection after models load
        detectDogsAndFaces();
      } catch (error) {
        console.error('Error loading models:', error);
        setIsLoading(false);
      }
    };

    loadModels();
  }, [uri, defaultIndex]);

  // On web, capture Pressable position so tap coordinates can be converted (measureInWindow may not exist)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const id = requestAnimationFrame(() => {
      const el = (pressableRef as any).current;
      if (el?.getBoundingClientRect) {
        const r = el.getBoundingClientRect();
        if (r.width) containerLayoutRef.current = { x: r.left, y: r.top, width: r.width, height: r.height };
      }
    });
    return () => cancelAnimationFrame(id);
  }, [imageSize]);

  const detectDogsAndFaces = async () => {
    if (!dogModelRef.current || !faceModelRef.current) return;

    try {
      let img: HTMLImageElement | null = null;
      
      // Handle different image source types
      if (Platform.OS === 'web') {
        img = document.createElement('img');
        img.crossOrigin = 'anonymous';
        
        if (typeof imageSource === 'object' && 'uri' in imageSource && imageSource.uri) {
          img.src = imageSource.uri;
        } else if (typeof imageSource === 'number') {
          // For require() sources on web, we need the actual path
          // This is a limitation - detection will work better with URI sources
          return;
        }

        await new Promise((resolve, reject) => {
          if (!img) {
            reject(new Error('Image element not created'));
            return;
          }
          img.onload = () => {
            imageDimensionsRef.current = {
              width: img!.naturalWidth,
              height: img!.naturalHeight,
            };
            resolve(null);
          };
          img.onerror = reject;
        });

        // 1) Full-image detections
        const [dogPredictions, facePredictions] = await Promise.all([
          dogModelRef.current.detect(img),
          faceModelRef.current.estimateFaces(img, false),
        ]);

        const dogDetections = dogPredictions
          .filter((p: any) => p.class === 'dog' && p.score > 0.35)
          .map((p: any) => ({
            bbox: p.bbox as [number, number, number, number],
            class: p.class,
            score: p.score,
          }));

        const imgW = img.naturalWidth;
        const imgH = img.naturalHeight;
        const facesFromFull: FaceDetection[] = facePredictions
          .filter((f: any) => {
            const p = f.probability;
            const prob = Array.isArray(p) ? p[0] : typeof p === 'number' ? p : 0;
            return prob > 0.45;
          })
          .map((f: any) => ({
            topLeft: (Array.isArray(f.topLeft) ? f.topLeft : [0, 0]) as [number, number],
            bottomRight: (Array.isArray(f.bottomRight) ? f.bottomRight : [0, 0]) as [number, number],
            probability: Array.isArray(f.probability) ? f.probability[0] : f.probability,
          }));

        // 2) Two-stage: run face detector on each dog crop (improves dog-face hits)
        const facesFromCrops: FaceDetection[] = [];
        if (typeof document !== 'undefined' && dogDetections.length > 0) {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (ctx) {
            for (const dog of dogDetections) {
              const [dx, dy, dw, dh] = dog.bbox;
              const pad = 0.1;
              const x = Math.max(0, dx - dw * pad);
              const y = Math.max(0, dy - dh * pad);
              const w = Math.min(imgW - x, dw + 2 * dw * pad);
              const h = Math.min(imgH - y, dh + 2 * dh * pad);
              canvas.width = Math.max(64, w);
              canvas.height = Math.max(64, h);
              ctx.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
              try {
                const cropFaces = await faceModelRef.current!.estimateFaces(canvas as any, false);
                const probThresh = 0.35;
                for (const f of cropFaces) {
                  const p = f.probability;
                  const prob = Array.isArray(p) ? p[0] : typeof p === 'number' ? p : 0;
                  if (prob < probThresh) continue;
                  const tl = Array.isArray(f.topLeft) ? f.topLeft : [0, 0];
                  const br = Array.isArray(f.bottomRight) ? f.bottomRight : [0, 0];
                  const scaleX = w / canvas.width;
                  const scaleY = h / canvas.height;
                  facesFromCrops.push({
                    topLeft: [x + tl[0] * scaleX, y + tl[1] * scaleY] as [number, number],
                    bottomRight: [x + br[0] * scaleX, y + br[1] * scaleY] as [number, number],
                    probability: prob,
                  });
                }
              } catch (_) {}
            }
          }
        }

        setDetections(dogDetections);
        setFaceDetections([...facesFromFull, ...facesFromCrops]);
      } else {
        // For React Native, we'll use a simpler approach
        // Note: Full TensorFlow.js support in React Native requires expo-gl
        console.log('Face detection is optimized for web. On native, tap detection will work.');
      }
    } catch (error) {
      console.error('Error detecting dogs and faces:', error);
    }
  };

  // Display rect for contentFit="contain": image is scaled to fit inside imageSize x imageSize
  const getDisplayRect = () => {
    const actualWidth = imageDimensionsRef.current?.width || imageSize;
    const actualHeight = imageDimensionsRef.current?.height || imageSize;
    const scale = Math.min(imageSize / actualWidth, imageSize / actualHeight);
    const displayWidth = actualWidth * scale;
    const displayHeight = actualHeight * scale;
    const offsetX = (imageSize - displayWidth) / 2;
    const offsetY = (imageSize - displayHeight) / 2;
    return { scale, offsetX, offsetY, displayWidth, displayHeight };
  };

  // Convert bbox [x, y, w, h] from image coords to display coords
  const imageToDisplay = (x: number, y: number, w: number, h: number) => {
    const { scale, offsetX, offsetY } = getDisplayRect();
    return {
      x: x * scale + offsetX,
      y: y * scale + offsetY,
      w: w * scale,
      h: h * scale,
    };
  };

  // Single adaptive dog face region (for backward compatibility / border display)
  const getDogFaceRegion = (
    dX: number,
    dY: number,
    dW: number,
    dH: number
  ): [number, number, number, number] => {
    const zones = getDogFaceRegions(dX, dY, dW, dH);
    return zones[0];
  };

  // Multiple overlapping face zones so taps on head/face are more often recognized
  const getDogFaceRegions = (
    dX: number,
    dY: number,
    dW: number,
    dH: number
  ): [number, number, number, number][] => {
    const aspect = dW / (dH || 1);
    const zones: [number, number, number, number][] = [];
    const marginW = dW * 0.05;
    const fullW = dW - 2 * marginW;

    if (aspect > 1.3) {
      // Lying down: top band (snout) + center band (face)
      zones.push(
        [dX + marginW, dY, fullW, dH * 0.5],
        [dX + marginW, dY + dH * 0.2, fullW, dH * 0.55]
      );
    } else if (aspect < 0.75) {
      // Tall / peeking: upper half + extended down a bit
      zones.push(
        [dX + marginW, dY, fullW, dH * 0.55],
        [dX + marginW, dY, fullW, dH * 0.65]
      );
    } else {
      // Square-ish: upper 60% and a slightly larger upper band
      zones.push(
        [dX + marginW, dY, fullW, dH * 0.6],
        [dX + marginW, dY, fullW, dH * 0.7]
      );
    }
    return zones;
  };

  const getTapCoordinates = (event: any): { x: number; y: number } => {
    const native = event.nativeEvent ?? event;
    // React Native: locationX/locationY are relative to the pressed element
    if (typeof native.locationX === 'number' && typeof native.locationY === 'number') {
      return { x: native.locationX, y: native.locationY };
    }
    // Web: need coordinates relative to the image container (Pressable = imageSize box)
    let container = containerLayoutRef.current;
    if (!container && typeof document !== 'undefined') {
      const pressable = (pressableRef as any).current;
      if (pressable?.getBoundingClientRect) {
        const r = pressable.getBoundingClientRect();
        container = { x: r.left, y: r.top, width: r.width, height: r.height };
        containerLayoutRef.current = container;
      }
      if (!container) {
        const target = event.target ?? native.target;
        if (target?.getBoundingClientRect) {
          const r = target.getBoundingClientRect();
          container = { x: r.left, y: r.top, width: r.width, height: r.height };
          containerLayoutRef.current = container;
        }
      }
    }
    if (container) {
      const clientX = native.clientX ?? native.pageX ?? 0;
      const clientY = native.clientY ?? native.pageY ?? 0;
      return {
        x: clientX - container.x,
        y: clientY - container.y,
      };
    }
    return { x: native.locationX ?? 0, y: native.locationY ?? 0 };
  };

  const handleImagePress = (event: any) => {
    const { x: locationX, y: locationY } = getTapCoordinates(event);

    if (detections.length === 0 && faceDetections.length === 0) {
      detectDogsAndFaces();
      // Fallback for default image (no detection): treat top 60% as "face" (dog head usually in upper part)
      const { offsetX, offsetY, displayWidth, displayHeight } = getDisplayRect();
      const inImage =
        locationX >= offsetX &&
        locationX <= offsetX + displayWidth &&
        locationY >= offsetY &&
        locationY <= offsetY + displayHeight;
      if (inImage) {
        const faceH = displayHeight * 0.6;
        const isFace = locationY <= offsetY + faceH;
        setSelection({
          detection: null,
          faceDetection: null,
          isFace,
          bbox: isFace
            ? ([offsetX, offsetY, displayWidth, faceH] as [number, number, number, number])
            : ([offsetX, offsetY, displayWidth, displayHeight] as [number, number, number, number]),
        });
      } else {
        setSelection({
          detection: null,
          faceDetection: null,
          isFace: false,
          bbox: [0, 0, imageSize, imageSize] as [number, number, number, number],
        });
      }
      return;
    }

    const { scale, offsetX, offsetY } = getDisplayRect();

    // 1) Check BlazeFace detections
    for (const face of faceDetections) {
      const [tlx, tly] = face.topLeft;
      const [brx, bry] = face.bottomRight;
      const fx = tlx * scale + offsetX;
      const fy = tly * scale + offsetY;
      const fw = (brx - tlx) * scale;
      const fh = (bry - tly) * scale;

      if (
        locationX >= fx &&
        locationX <= fx + fw &&
        locationY >= fy &&
        locationY <= fy + fh
      ) {
        setSelection({
          detection: null,
          faceDetection: face,
          isFace: true,
          bbox: [fx, fy, fw, fh] as [number, number, number, number],
        });
        return;
      }
    }

    // 2) Check dog detections: face region → green, rest of dog → red
    // Prefer smallest containing box when multiple detections overlap (tighter = more likely correct dog)
    const sortedDetections = [...detections].sort(
      (a, b) => a.bbox[2] * a.bbox[3] - b.bbox[2] * b.bbox[3]
    );
    for (const detection of sortedDetections) {
      const [x, y, w, h] = detection.bbox;
      const d = imageToDisplay(x, y, w, h);

      if (
        locationX >= d.x &&
        locationX <= d.x + d.w &&
        locationY >= d.y &&
        locationY <= d.y + d.h
      ) {
        const faceZones = getDogFaceRegions(d.x, d.y, d.w, d.h);
        const matchedZone = faceZones.find(
          ([fx, fy, fw, fh]) =>
            locationX >= fx &&
            locationX <= fx + fw &&
            locationY >= fy &&
            locationY <= fy + fh
        );
        const isFace = !!matchedZone;

        setSelection({
          detection,
          faceDetection: null,
          isFace,
          bbox: isFace && matchedZone
            ? (matchedZone as [number, number, number, number])
            : ([d.x, d.y, d.w, d.h] as [number, number, number, number]),
        });
        return;
      }
    }

    // 3) Outside any detection
    setSelection({
      detection: null,
      faceDetection: null,
      isFace: false,
      bbox: [0, 0, imageSize, imageSize] as [number, number, number, number],
    });
  };

  const handleFindPress = () => {
    const { scale, offsetX, offsetY, displayWidth, displayHeight } = getDisplayRect();

    if (faceDetections.length > 0) {
      const face = faceDetections[0];
      const [tlx, tly] = face.topLeft;
      const [brx, bry] = face.bottomRight;
      const fx = tlx * scale + offsetX;
      const fy = tly * scale + offsetY;
      const fw = (brx - tlx) * scale;
      const fh = (bry - tly) * scale;
      setSelection({
        detection: null,
        faceDetection: face,
        isFace: true,
        bbox: [fx, fy, fw, fh] as [number, number, number, number],
      });
      return;
    }

    if (detections.length > 0) {
      const sorted = [...detections].sort(
        (a, b) => a.bbox[2] * a.bbox[3] - b.bbox[2] * b.bbox[3]
      );
      const first = sorted[0];
      const [x, y, w, h] = first.bbox;
      const d = imageToDisplay(x, y, w, h);
      const faceZones = getDogFaceRegions(d.x, d.y, d.w, d.h);
      const faceBbox = faceZones[0];
      setSelection({
        detection: first,
        faceDetection: null,
        isFace: true,
        bbox: faceBbox,
      });
      return;
    }

    const faceH = displayHeight * 0.6;
    setSelection({
      detection: null,
      faceDetection: null,
      isFace: true,
      bbox: [offsetX, offsetY, displayWidth, faceH] as [number, number, number, number],
    });
  };

  // Calculate border position and color based on selection
  const getBorderStyle = () => {
    if (!selection) return null;

    const [x, y, w, h] = selection.bbox;
    const borderColor = selection.isFace ? '#22c55e' : '#ef4444'; // Green for face, red for other

    return {
      position: 'absolute' as const,
      left: x - 4,
      top: y - 4,
      width: w + 8,
      height: h + 8,
      borderRadius: 8,
      borderWidth: 4,
      borderColor,
      pointerEvents: 'none' as const,
    };
  };

  const updateContainerLayout = (x: number, y: number, width: number, height: number) => {
    containerLayoutRef.current = { x, y, width, height };
  };

  return (
    <ThemedView style={styles.container} lightColor="#F0F8FA">
      <Pressable
        ref={pressableRef}
        style={[styles.imageContainer, { width: imageSize, height: imageSize }]}
        onPress={handleImagePress}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width && height) {
            const el = pressableRef.current ?? (e as any).currentTarget;
            if (el?.measureInWindow) {
              (el as any).measureInWindow((wx: number, wy: number) =>
                updateContainerLayout(wx, wy, width, height)
              );
            } else if (typeof document !== 'undefined' && el?.getBoundingClientRect) {
              setTimeout(() => {
                const r = (el as any).getBoundingClientRect();
                if (r.width) updateContainerLayout(r.left, r.top, r.width, r.height);
              }, 0);
            }
          }
        }}
        activeOpacity={1}>
        <View
          ref={imageRef}
          style={[
            styles.imageWrapper,
            { width: imageSize, height: imageSize },
            selection && (selection.isFace ? styles.imageWrapperSelectedGreen : styles.imageWrapperSelectedRed)
          ]}>
          <Image
            source={imageSource}
            style={[styles.image, { width: imageSize, height: imageSize }]}
            contentFit="contain"
            onLoad={detectDogsAndFaces}
          />
          {selection && (
            <View style={getBorderStyle()} />
          )}
        </View>
      </Pressable>
      {isLoading && (
        <ThemedText style={styles.loadingText} lightColor="#666">
          Loading AI detection...
        </ThemedText>
      )}
      {detections.length > 0 && !selection && (
        <ThemedText style={styles.hintText} lightColor="#666">
          Tap on the detected face for green border, or elsewhere for red border
        </ThemedText>
      )}
      {faceDetections.length > 0 && (
        <ThemedText style={styles.hintText} lightColor="#666">
          {faceDetections.length} face(s) detected
        </ThemedText>
      )}
      {selection && (
        <ThemedText style={styles.hintText} lightColor={selection.isFace ? "#22c55e" : "#ef4444"}>
          {selection.isFace ? "✓ Dog face detected!" : "Other area selected"}
        </ThemedText>
      )}
      <View style={styles.buttonRow}>
        <Pressable
          style={styles.findButton}
          onPress={handleFindPress}>
          <ThemedText style={styles.findButtonText} lightColor="#FFFFFF">
            Find
          </ThemedText>
        </Pressable>
        <Pressable
          style={styles.closeButton}
          onPress={() => router.back()}>
          <ThemedText style={styles.closeButtonText} lightColor="#0077CC">
            Close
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
    justifyContent: 'center',
    padding: 20,
  },
  imageContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrapper: {
    borderRadius: 16,
    overflow: 'visible',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
    position: 'relative',
  },
  imageWrapperSelectedGreen: {
    shadowColor: '#22c55e',
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  imageWrapperSelectedRed: {
    shadowColor: '#ef4444',
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  image: {
    borderRadius: 16,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
  },
  hintText: {
    marginTop: 8,
    fontSize: 14,
    fontStyle: 'italic',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 32,
  },
  findButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: '#0077CC',
  },
  findButtonText: {
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#0077CC',
    backgroundColor: '#FFFFFF',
  },
  closeButtonText: {
    fontSize: 18,
    fontWeight: '600',
  },
});
