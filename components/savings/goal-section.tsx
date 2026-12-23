import { t } from '@/lib/domain/texts';
import { GoalForm } from '@/components/savings/goal-form';
import { SavingsProgressPanel } from '@/components/savings/savings-progress-panel';
import { SavingsRecommendations } from '@/components/savings/savings-recommendations';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { SavingsPage } from '@/lib/hooks/use-savings-page';
import { monthName } from '@/lib/utils/dates';
import { ActivityIndicator, View } from 'react-native';

/** La meta del mes: el progreso, las recomendaciones y el formulario para fijarla, cambiarla o quitarla. */
export function GoalSection({ page }: { page: SavingsPage }) {
  const { month, goal, progress, cumulative, recommendations } = page;
  const longMonth = t('monthAndYear')(monthName(Number(month.slice(5, 7)) - 1), month.slice(0, 4));

  return (
    <>
      <SavingsProgressPanel
        month={month}
        loading={progress.loading}
        progress={progress.progress}
        error={progress.error}
        onRetry={progress.reload}
      />

      <SavingsRecommendations {...recommendations} onRetry={recommendations.reload} />

      {goal.loading ? (
        <View className="items-center py-10">
          <ActivityIndicator accessibilityLabel={t('loadingGoal')} />
        </View>
      ) : goal.error ? (
        <View className="items-center gap-3 py-6">
          <Text variant="muted" role="alert" className="text-center">
            {goal.error}
          </Text>
          <Button variant="outline" onPress={goal.reload}>
            <Text>{t('retry')}</Text>
          </Button>
        </View>
      ) : (
        <GoalForm
          initialGoal={goal.goal}
          month={month}
          longMonth={longMonth}
          onGoalChanged={() => {
            progress.reload();
            recommendations.reload();
            // Fijar o quitar la meta pone o saca la fila del mes
            cumulative.reload();
          }}
        />
      )}
    </>
  );
}
