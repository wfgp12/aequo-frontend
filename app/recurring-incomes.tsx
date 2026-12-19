import { t } from '@/lib/domain/texts';
import { AddButton, ListScreen } from '@/components/cards/list-screen';
import { NoteBox } from '@/components/common/note-box';
import { IncomeRow } from '@/components/recurring-incomes/income-row';
import { IncomeSheet } from '@/components/recurring-incomes/income-sheet';
import { TodayDialog } from '@/components/recurring-incomes/today-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { RecurringIncome } from '@/lib/api/recurring-incomes';
import { useRecurringIncomes } from '@/lib/hooks/use-recurring-incomes';
import { useRecurringToggle } from '@/lib/hooks/use-recurring-toggle';
import { useState } from 'react';
import { View } from 'react-native';

/**
 * "Ingresos recurrentes" (wireframe 09 de Figma): los ingresos que se agregan solos cada mes, con su interruptor para
 * activarlos o desactivarlos. Se agregan y se editan en una hoja. Solo presenta lo que responde el backend, en el
 * orden que él manda; la generación de cada mes la pide la app desde el layout.
 */
export default function RecurringIncomes() {
  const { loading, items, failure, reload } = useRecurringIncomes();
  const toggle = useRecurringToggle(reload);
  // 'new' abre la hoja vacía; un ingreso, la de editarlo
  const [sheet, setSheet] = useState<RecurringIncome | 'new' | null>(null);

  return (
    <ListScreen
      title={t('recurringIncomes')}
      section="/recurring-incomes"
      coveredBySheet={sheet !== null}
      loadingLabel={t('loadingRecurringIncomes')}
      loading={loading}
      failure={failure}
      onRetry={reload}
      sheet={
        sheet ? (
          <IncomeSheet
            key={sheet === 'new' ? 'new' : sheet.id}
            income={sheet === 'new' ? null : sheet}
            onClose={() => setSheet(null)}
            onChanged={reload}
          />
        ) : toggle.asking ? (
          <TodayDialog
            detail={t('todayOnReactivate')}
            onBack={toggle.dismissAsking}
            onConfirm={toggle.confirmAsking}
          />
        ) : null
      }
    >
      <NoteBox title={t('whatTheyAre')}>{t('recurringIntro')}</NoteBox>

      {toggle.notice ? (
        <View className="items-center gap-3 py-2">
          <Text variant="muted" role="alert" className="text-center">
            {toggle.notice.text}
          </Text>
          {toggle.notice.retry ? (
            <Button variant="outline" onPress={toggle.notice.retry}>
              <Text>{t('retry')}</Text>
            </Button>
          ) : null}
        </View>
      ) : null}

      {items.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          {t('noRecurringIncomes')}
        </Text>
      ) : (
        items.map((income) => (
          <IncomeRow
            key={income.id}
            income={income}
            busy={toggle.busy(income.id)}
            onOpen={() => setSheet(income)}
            onToggle={() => toggle.toggle(income)}
          />
        ))
      )}
      <AddButton text={t('addRecurringIncome')} onPress={() => setSheet('new')} />
    </ListScreen>
  );
}
