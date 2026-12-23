import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils/utils';
import type { ReactNode } from 'react';
import { View } from 'react-native';

/** Una tarjeta del Inicio: el título, que se anuncia como encabezado, y su contenido. */
export function Card({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={cn('gap-2 rounded-xl border border-border bg-card p-4', className)}>
      <Text variant="muted" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}
