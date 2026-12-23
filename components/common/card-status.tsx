import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { failureText } from '@/lib/domain/home';
import { t } from '@/lib/domain/texts';
import type { LoadFailure } from '@/lib/hooks/use-remote-resource';
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

/** De qué tarjeta se trata: de ella salen sus avisos de carga, de error y el nombre de su «Reintentar». */
export type CardKind = 'balance' | 'income' | 'expenses' | 'savings' | 'transactions' | 'debt';

export type Source = { loading: boolean; failure: LoadFailure | null; reload: () => void };

/** Lo que muestra una tarjeta mientras su consulta carga o si falla; cuando ya cargó, su contenido. */
export function CardStatus({
  kind,
  source,
  children,
}: {
  kind: CardKind;
  source: Source;
  children: ReactNode;
}) {
  const texts = t('homeCardTexts')[kind];

  if (source.loading) {
    return (
      <View className="items-center py-4">
        <ActivityIndicator accessibilityLabel={texts.loading} />
      </View>
    );
  }
  if (source.failure) {
    return (
      <View className="items-center gap-3 py-2">
        <Text variant="muted" role="alert" className="text-center">
          {failureText(source.failure, texts.failed)}
        </Text>
        <Button
          variant="outline"
          className="min-h-11"
          accessibilityLabel={texts.retry}
          onPress={source.reload}
        >
          <Text>{t('retry')}</Text>
        </Button>
      </View>
    );
  }
  return <>{children}</>;
}
