import { t } from '@/lib/domain/texts';
import { ActualSavings } from '@/components/savings/actual-savings';
import { GoalForm } from '@/components/savings/goal-form';
import { SavingsRecommendations } from '@/components/savings/savings-recommendations';
import { SavingsProgressPanel } from '@/components/savings/savings-progress-panel';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { currentMonth, monthName } from '@/lib/utils/dates';
import { useCumulativeSavings } from '@/lib/hooks/use-cumulative-savings';
import { useMonthGoal } from '@/lib/hooks/use-month-goal';
import { useSavingsProgress } from '@/lib/hooks/use-savings-progress';
import { useRecommendations } from '@/lib/hooks/use-recommendations';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

/**
 * Meta de ahorro (wireframe "Meta de ahorro" de Figma): fija, cambia y quita la meta del mes actual, como monto
 * fijo o como porcentaje de los ingresos. El formulario aparece cuando se sabe si ya hay meta del mes. Debajo, el
 * ahorro que el usuario ha anotado mes a mes.
 */
export default function SavingsGoalScreen() {
  const router = useRouter();
  const month = currentMonth();
  const longMonth = t('monthAndYear')(monthName(Number(month.slice(5, 7)) - 1), month.slice(0, 4));
  const { loading, goal, error, reload } = useMonthGoal(month);
  // Cada carga es independiente: el progreso no espera a la meta ni al revés
  const savingsProgress = useSavingsProgress(month);
  const cumulativeSavings = useCumulativeSavings(month);
  const recommendations = useRecommendations(month);

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <ScrollView
        className="w-full max-w-[420px] flex-1 self-center"
        contentContainerClassName="gap-4 pb-8"
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row items-center gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('goBack')}
            onPress={() => router.back()}
            hitSlop={12}
          >
            <Text className="text-2xl">‹</Text>
          </Pressable>
          <Text className="text-xl font-bold">{t('savingsGoal')}</Text>
        </View>

        <SavingsProgressPanel
          month={month}
          loading={savingsProgress.loading}
          progress={savingsProgress.progress}
          error={savingsProgress.error}
          onRetry={savingsProgress.reload}
        />

        <SavingsRecommendations {...recommendations} onRetry={recommendations.reload} />

        {loading ? (
          <View className="items-center py-10">
            <ActivityIndicator accessibilityLabel={t('loadingGoal')} />
          </View>
        ) : error ? (
          <View className="items-center gap-3 py-6">
            <Text variant="muted" role="alert" className="text-center">
              {error}
            </Text>
            <Button variant="outline" onPress={reload}>
              <Text>{t('retry')}</Text>
            </Button>
          </View>
        ) : (
          <GoalForm
            initialGoal={goal}
            month={month}
            longMonth={longMonth}
            onGoalChanged={() => {
              savingsProgress.reload();
              recommendations.reload();
              // Fijar o quitar la meta pone o saca la fila del mes
              cumulativeSavings.reload();
            }}
          />
        )}

        <ActualSavings {...cumulativeSavings} />
      </ScrollView>
    </View>
  );
}
