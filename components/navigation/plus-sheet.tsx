import { NavSheet } from '@/components/navigation/nav-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { View } from 'react-native';

type Props = {
  onRegister: (type: 'INCOME' | 'EXPENSE') => void;
  onClose: () => void;
};

/** Hoja del «+»: dos botones separados, uno por tipo (CLAUDE.md 5); el tipo lo fija el botón, no un selector. */
export function PlusSheet({ onRegister, onClose }: Props) {
  return (
    <NavSheet onClose={onClose}>
      <View className="gap-3">
        <Button className="h-[50px] w-full bg-foreground" onPress={() => onRegister('INCOME')}>
          <Text className="font-semibold text-background">{t('addIncome')}</Text>
        </Button>
        <Button
          variant="ghost"
          className="h-[50px] w-full bg-muted"
          onPress={() => onRegister('EXPENSE')}
        >
          <Text className="font-semibold">{t('addExpense')}</Text>
        </Button>
        <Button variant="outline" className="h-[50px] w-full" onPress={onClose}>
          <Text>{t('close')}</Text>
        </Button>
      </View>
    </NavSheet>
  );
}
