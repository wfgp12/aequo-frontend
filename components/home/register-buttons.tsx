import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { useSingleTap } from '@/lib/hooks/use-single-tap';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

/**
 * «+ Ingreso» y «− Egreso»: dos botones separados, el tipo lo fija el botón (CLAUDE.md 5). Solo en móvil: en
 * escritorio los trae la barra lateral.
 */
export function RegisterButtons() {
  const router = useRouter();
  const singleTap = useSingleTap();
  const register = (type: 'INCOME' | 'EXPENSE') =>
    singleTap(() => router.push({ pathname: '/new-transaction', params: { type } }));

  return (
    <View className="flex-row gap-3">
      <Button
        className="h-12 flex-1 bg-foreground"
        accessibilityLabel={t('income')}
        onPress={() => register('INCOME')}
      >
        <Text className="font-semibold text-background">{`+ ${t('income')}`}</Text>
      </Button>
      <Button
        variant="ghost"
        className="h-12 flex-1 bg-muted"
        accessibilityLabel={t('expense')}
        onPress={() => register('EXPENSE')}
      >
        <Text className="font-semibold">{`− ${t('expense')}`}</Text>
      </Button>
    </View>
  );
}
