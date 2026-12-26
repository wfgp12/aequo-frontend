import { BackArrow } from '@/components/common/back-arrow';
import { t } from '@/lib/domain/texts';
import { ActualSavings } from '@/components/savings/actual-savings';
import { GoalSection } from '@/components/savings/goal-section';
import { SavingsDesktop } from '@/components/savings/savings-desktop';
import { Lock, LockReport } from '@/components/ui/lock';
import { Text } from '@/components/ui/text';
import { isDesktop } from '@/lib/domain/navigation';
import { useSavingsPage } from '@/lib/hooks/use-savings-page';
import { currentMonth } from '@/lib/utils/dates';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

/**
 * Meta de ahorro (wireframe "Meta de ahorro" de Figma): fija, cambia y quita la meta del mes actual, como monto
 * fijo o como porcentaje de los ingresos. El formulario aparece cuando se sabe si ya hay meta del mes. Debajo, el
 * ahorro que el usuario ha anotado mes a mes. En escritorio se le suman los ingresos recurrentes (dos columnas).
 */
export default function SavingsGoalScreen() {
  const desktop = isDesktop(useWindowDimensions().width);
  const page = useSavingsPage(currentMonth());
  const [busy, setBusy] = useState(false);

  if (desktop) return <SavingsDesktop page={page} />;

  return (
    <Lock locked={busy}>
      <View className="flex-1 bg-background px-5 pt-12">
        <ScrollView
          className="w-full max-w-[420px] flex-1 self-center"
          contentContainerClassName="gap-4 pb-8"
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row items-center gap-3">
            <BackArrow section="/savings-goal" />
            <Text className="text-xl font-bold">{t('savingsGoal')}</Text>
          </View>

          <LockReport value={setBusy}>
            <GoalSection page={page} />
          </LockReport>

          <ActualSavings {...page.cumulative} />
        </ScrollView>
      </View>
    </Lock>
  );
}
