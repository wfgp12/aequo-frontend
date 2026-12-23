import { PillSelector } from '@/components/common/pill-selector';
import { Text } from '@/components/ui/text';
import type { TransactionType } from '@/lib/api/categories';
import { t } from '@/lib/domain/texts';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

const TYPES: { value: TransactionType; label: string }[] = [
  { value: 'INCOME', label: t('sidebarIncome') },
  { value: 'EXPENSE', label: t('sidebarExpense') },
];

type Props = {
  type: TransactionType;
  /** Mientras algo se guarda, cambiar de tipo reiniciaría el formulario a media petición. */
  disabled: boolean;
};

/** Título del formulario de escritorio y las fichas "+ Ingreso" / "− Egreso": la otra abre ese tipo en esta misma ruta. */
export function FormHeader({ type, disabled }: Props) {
  const router = useRouter();

  return (
    <View className="flex-row items-center justify-between gap-4">
      <Text className="text-3xl font-bold">{t('registerTransaction')}</Text>
      <View
        className="w-[240px]"
        style={disabled ? { pointerEvents: 'none' } : undefined}
        accessibilityState={{ disabled }}
      >
        <PillSelector
          options={TYPES}
          value={type}
          onSelect={(next) => {
            if (!disabled && next !== type)
              router.replace({ pathname: '/new-transaction', params: { type: next } });
          }}
        />
      </View>
    </View>
  );
}
