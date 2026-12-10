import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Recommendation } from '@/lib/api/recommendations';
import { ActivityIndicator, View } from 'react-native';

// Los avisos que la app sabe mostrar: un código nuevo del backend se ignora hasta que se agregue aquí
const KNOWN_CODES = [
  'NO_GOAL',
  'EXPENSES_EXCEED_INCOME',
  'GOAL_AT_RISK',
  'CATEGORY_SPIKE',
  'GOAL_MET',
];

type Props = {
  loading: boolean;
  recommendations: Recommendation[];
  error: string | null;
  onRetry: () => void;
};

/** Recomendaciones de ahorro del mes (RF-46): los textos los redacta el backend, aquí solo se muestran. */
export function SavingsRecommendations({ loading, recommendations, error, onRetry }: Props) {
  if (loading)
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
          onPress={onRetry}
        >
          <Text>Reintentar</Text>
        </Button>
      </View>
    );

  const visible = recommendations.filter((r) => KNOWN_CODES.includes(r.code));
  if (visible.length === 0) return null;

  return (
    <View className="gap-2">
      <Text role="heading" className="text-lg font-semibold">
        Recomendaciones para tu ahorro
      </Text>
      {visible.map((r) => (
        <View key={r.code} className="rounded-xl border border-border bg-card p-4">
          <Text>{r.message}</Text>
        </View>
      ))}
    </View>
  );
}
