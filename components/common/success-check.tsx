import { Icon } from '@/components/ui/icon';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';

/**
 * El chulo que confirma un registro: el círculo aparece y luego la marca, una sola vez. Con «reducir movimiento»
 * sale ya puesto. Es decorativo: el texto de la confirmación es lo que se anuncia.
 */
export function SuccessCheck() {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      Animated.timing(progress, {
        toValue: 1,
        delay: reduce ? 0 : 100,
        duration: reduce ? 0 : 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    });
  }, [progress]);

  const step = (outputRange: number[]) =>
    progress.interpolate({ inputRange: [0, 0.5, 1], outputRange });

  return (
    <Animated.View
      testID="success-check"
      style={{ opacity: step([0, 1, 1]), transform: [{ scale: step([0.6, 1, 1]) }] }}
    >
      <View className="size-20 items-center justify-center rounded-full bg-foreground">
        <Animated.View style={{ transform: [{ scale: step([0, 0, 1]) }] }}>
          <Icon name="check" size={44} tone="inverse" />
        </Animated.View>
      </View>
    </Animated.View>
  );
}
