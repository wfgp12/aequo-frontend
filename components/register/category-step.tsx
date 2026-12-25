import { t } from '@/lib/domain/texts';
import { CategoryList } from '@/components/categories/category-list';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Category, TransactionType } from '@/lib/api/categories';
import { View } from 'react-native';

type Props = {
  type: TransactionType;
  /** La ya elegida, si se vuelve a este paso. */
  selectedItem?: string | null;
  onSelect: (category: Category) => void;
  onBack: () => void;
};

/** Paso 2: "¿En qué categoría?". Muestra el selector de categorías y avanza al tocar una. */
export function CategoryStep({ type, selectedItem, onSelect, onBack }: Props) {
  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">{t('whichCategory')}</Text>
      <View className="mt-3 flex-1">
        <CategoryList type={type} selectedItem={selectedItem} onSelect={onSelect} byUsage />
      </View>
      <Button variant="outline" className="h-[50px] w-full" onPress={onBack}>
        <Text className="font-semibold">{t('back')}</Text>
      </Button>
    </View>
  );
}
