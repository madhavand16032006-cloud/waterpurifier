import React, { useState } from 'react';
import {
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  StatusBar as RNStatusBar,
  View,
  type ImageSourcePropType,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  resolveMobileProductGallery,
  resolveMobileProductVisual,
  type MobileProduct,
} from '../data/catalog';

interface ScreenContainerProps {
  backgroundColor: string;
  forTab?: boolean;
  insideModal?: boolean;
  avoidKeyboard?: boolean;
  style?: ViewStyle;
  children: React.ReactNode;
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  backgroundColor,
  forTab = false,
  insideModal = false,
  avoidKeyboard = false,
  style,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const androidBar = Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 30 : 0;
  const topPadding = insideModal
    ? Math.max(insets.top, Platform.OS === 'android' ? androidBar : 16)
    : Math.max(insets.top, androidBar);
  const bottomPadding = forTab
    ? 0
    : Math.max(insets.bottom, Platform.OS === 'android' ? 12 : 0);

  const inner = avoidKeyboard ? (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
    >
      {children}
    </KeyboardAvoidingView>
  ) : (
    children
  );

  return (
    <View
      style={[
        {
          flex: 1,
          backgroundColor,
          paddingTop: topPadding,
          paddingBottom: bottomPadding,
        },
        style,
      ]}
    >
      {inner}
    </View>
  );
};

interface ProductVisualFrameProps {
  product: Partial<MobileProduct> & { sku?: string; imageUrl?: string };
  width?: number;
  height: number;
  borderRadius?: number;
  darkMode?: boolean;
  photoIndex?: number;
  sourceOverride?: ImageSourcePropType;
  disableFocalCrop?: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const ProductVisualFrame: React.FC<ProductVisualFrameProps> = ({
  product,
  width,
  height,
  borderRadius = 12,
  darkMode = false,
  photoIndex = 0,
  sourceOverride,
  disableFocalCrop = false,
}) => {
  const [measuredWidth, setMeasuredWidth] = useState<number>(
    width ?? Math.max(240, Dimensions.get('window').width - 32)
  );
  const boxW = width ?? measuredWidth;

  const visual = resolveMobileProductVisual(product);
  const gallery = resolveMobileProductGallery(product);
  const imgSource = sourceOverride ?? gallery[photoIndex] ?? gallery[0];

  const hasRemoteImage = Boolean(
    product.imageUrl &&
      (product.imageUrl.startsWith('http://') || product.imageUrl.startsWith('https://'))
  );

  const applyCrop = !disableFocalCrop && photoIndex === 0 && !sourceOverride && !hasRemoteImage;
  const scale = applyCrop ? Math.max(1, visual.scale) : 1;
  const maxOffset = (scale - 1) / 2;
  const tx =
    scale > 1
      ? clamp(-scale * (visual.focusX - 0.5), -maxOffset, maxOffset) * boxW
      : 0;
  const ty =
    scale > 1
      ? clamp(-scale * (visual.focusY - 0.5), -maxOffset, maxOffset) * height
      : 0;

  return (
    <View
      onLayout={
        width === undefined
          ? (e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0 && Math.abs(w - measuredWidth) > 1) {
                setMeasuredWidth(w);
              }
            }
          : undefined
      }
      style={{
        width: width ?? '100%',
        height,
        borderRadius,
        overflow: 'hidden',
        backgroundColor: darkMode ? visual.backdropDark : visual.backdropLight,
        borderWidth: 1,
        borderColor: darkMode ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.06)',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Image
        source={imgSource}
        style={{
          width: boxW,
          height,
          transform:
            scale > 1
              ? [{ translateX: tx }, { translateY: ty }, { scale }]
              : undefined,
        }}
        resizeMode="cover"
      />
    </View>
  );
};
