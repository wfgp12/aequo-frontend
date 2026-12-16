import { KNOWN_CODES, recommendationText } from '@/lib/domain/recommendations';
import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Recommendation } from '@/lib/api/recommendations';
import { ActivityIndicator, View } from 'react-native';

type Props = {
  loading: boolean;
  recommendations: Recommendation[];
  error: string | null;
  onRetry: () => void;
};

/** Recomendaciones de ahorro del mes (RF-46): en español con el texto del backend; en inglés las arma la app. */
export function SavingsRecommendations({ loading, recommendations, error, onRetry }: Props) {
  if (loading)
    return (
      <View className="items-center py-4">
        <ActivityIndicator accessibilityLabel={t('loadingRecommendations')} />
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
          accessibilityLabel={t('retryRecommendations')}
          onPress={onRetry}
        >
          <Text>{t('retry')}</Text>
        </Button>
      </View>
    );

  const visible = recommendations.filter((r) => KNOWN_CODES.includes(r.code));
  if (visible.length === 0) return null;

  return (
    <View className="gap-2">
      <Text role="heading" className="text-lg font-semibold">
        {t('recommendationsTitle')}
      </Text>
      {visible.map((r) => (
        <View key={r.code} className="rounded-xl border border-border bg-card p-4">
          <Text>{recommendationText(r)}</Text>
        </View>
      ))}
    </View>
  );
}
