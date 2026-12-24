import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';

/**
 * Hace subir desde abajo la hoja de un Modal. El Modal va con `animationType="fade"`, así el fondo oscuro aparece con un
 * fundido y solo la hoja se mueve (con "slide" subía también el fondo). Con «reducir movimiento» aparece sin desplazarse.
 * Tocar el fondo cierra la hoja.
 */
export function SlideUp({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { height } = useWindowDimensions();
  const [hidden] = useState(() => new Animated.Value(1));

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      Animated.timing(hidden, {
        toValue: 0,
        delay: reduce ? 0 : 80,
        duration: reduce ? 0 : 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    });
  }, [hidden]);

  const translateY = hidden.interpolate({ inputRange: [0, 1], outputRange: [0, height] });

  return (
    <>
      {/* Para lectores de pantalla la forma de cerrar sigue siendo el botón de la hoja */}
      <Pressable
        accessible={false}
        tabIndex={-1}
        testID="sheet-backdrop"
        onPress={onClose}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={{ width: '100%', flexShrink: 1, transform: [{ translateY }] }}>
        {children}
      </Animated.View>
    </>
  );
}
