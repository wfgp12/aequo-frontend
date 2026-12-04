import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Recomendacion } from '@/lib/api/recomendaciones';
import { ActivityIndicator, View } from 'react-native';

// Los avisos que la app sabe mostrar: un código nuevo del backend se ignora hasta que se agregue aquí
const CODIGOS_CONOCIDOS = [
  'SIN_META',
  'GASTOS_SUPERAN_INGRESO',
  'META_EN_RIESGO',
  'CATEGORIA_DISPARADA',
  'META_CUBIERTA',
];

type Props = {
  cargando: boolean;
  recomendaciones: Recomendacion[];
  error: string | null;
  onReintentar: () => void;
};

/** Recomendaciones de ahorro del mes (RF-46): los textos los redacta el backend, aquí solo se muestran. */
export function RecomendacionesDeAhorro({ cargando, recomendaciones, error, onReintentar }: Props) {
  if (cargando)
    return (
      <View className="items-center py-4">
        <ActivityIndicator accessibilityLabel="Cargando tus recomendaciones" />
      </View>
    );

  if (error)
    return (
      <View className="items-center gap-3 rounded-xl border border-border bg-card p-4">
        <Text variant="muted" role="alert" className="text-center">
          {error}
        </Text>
        <Button
          variant="outline"
          accessibilityRole="button"
          accessibilityLabel="Reintentar recomendaciones"
          onPress={onReintentar}
        >
          <Text>Reintentar</Text>
        </Button>
      </View>
    );

  const visibles = recomendaciones.filter((r) => CODIGOS_CONOCIDOS.includes(r.codigo));
  if (visibles.length === 0) return null;

  return (
    <View className="gap-2">
      <Text role="heading" className="text-lg font-semibold">
        Recomendaciones para tu ahorro
      </Text>
      {visibles.map((r) => (
        <View key={r.codigo} className="rounded-xl border border-border bg-card p-4">
          <Text>{r.mensaje}</Text>
        </View>
      ))}
    </View>
  );
}
