import { t } from '@/lib/domain/texts';
import { CategoryList } from '@/components/categories/category-list';
import { DebtOption } from '@/components/register/debt-option';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Category, TransactionType } from '@/lib/api/categories';
import { ScrollView, View } from 'react-native';

type Props = {
  type: TransactionType;
  /** La ya elegida, si se vuelve a este paso. */
  selectedItem?: string | null;
  onSelect: (category: Category) => void;
  /** Con él, se ofrece registrar un abono o un préstamo en lugar de un movimiento con categoría. */
  onDebt?: () => void;
  onBack: () => void;
};

/** Paso 2: "¿Qué tipo de egreso es?". Muestra el selector de categorías y avanza al tocar una. */
export function CategoryStep({ type, selectedItem, onSelect, onDebt, onBack }: Props) {
  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">
        {t(type === 'EXPENSE' ? 'whatKindOfExpense' : 'whatKindOfIncome')}
      </Text>
      <ScrollView
        className="mt-3 flex-1"
        contentContainerClassName="gap-3"
        keyboardShouldPersistTaps="handled"
      >
        {onDebt ? <DebtOption type={type} onPress={onDebt} /> : null}
        <CategoryList type={type} selectedItem={selectedItem} onSelect={onSelect} byUsage />
      </ScrollView>
      <Button variant="outline" className="mt-3 h-[50px] w-full" onPress={onBack}>
        <Text className="font-semibold">{t('back')}</Text>
      </Button>
    </View>
  );
}
