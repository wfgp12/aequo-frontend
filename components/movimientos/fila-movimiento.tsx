import { Text } from '@/components/ui/text';
import type { TransaccionListada } from '@/lib/api/transacciones';
import {
  montoConSigno,
  subtituloDelMovimiento,
  tituloDelMovimiento,
} from '@/lib/dominio/movimientos';
import { cn } from '@/lib/utilidades/utils';
import { Pressable, View } from 'react-native';

/** Una fila de la lista: marca de categoría, título, "Categoría · Método" y el monto con su signo. */
export function FilaMovimiento({
  item,
  onPress,
}: {
  item: TransaccionListada;
  /** Sin ella la fila solo se lee (el dinero recibido no se edita desde aquí). */
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      className="mb-2 min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-3 py-2"
    >
      <View
        className={cn('size-9 rounded-full', item.tipo === 'INGRESO' ? 'bg-primary' : 'bg-muted')}
      />
      <View className="flex-1">
        <Text className="font-semibold" numberOfLines={1}>
          {tituloDelMovimiento(item)}
        </Text>
        <Text variant="muted" className="text-xs" numberOfLines={1}>
          {subtituloDelMovimiento(item)}
        </Text>
      </View>
      <Text className="font-semibold">{montoConSigno(item)}</Text>
    </Pressable>
  );
}
