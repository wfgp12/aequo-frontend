import { t } from '@/lib/domain/texts';
import { AddButton } from '@/components/cards/list-screen';
import { NoteBox } from '@/components/common/note-box';
import { IncomeRow } from '@/components/recurring-incomes/income-row';
import { IncomeSheet } from '@/components/recurring-incomes/income-sheet';
import { TodayDialog } from '@/components/recurring-incomes/today-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { RecurringView } from '@/lib/hooks/use-recurring-view';
import { View } from 'react-native';

/** Lo que va bajo el título: la nota, el aviso de un cambio fallido, las filas con su interruptor y "agregar". */
export function RecurringBody({ view }: { view: RecurringView }) {
  const { items, toggle, setOpen } = view;
  return (
    <>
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
            onOpen={() => setOpen(income)}
            onToggle={() => toggle.toggle(income)}
          />
        ))
      )}
      <AddButton text={t('addRecurringIncome')} onPress={() => setOpen('new')} />
    </>
  );
}

/** El formulario "Ingreso recurrente" (hoja en móvil, panel lateral en escritorio) o nada si no hay uno abierto. */
export function RecurringForm({ view }: { view: RecurringView }) {
  const { open, setOpen, reload } = view;
  if (!open) return null;
  const income = open === 'new' ? null : open;
  return (
    <IncomeSheet
      key={income?.id ?? 'new'}
      income={income}
      onClose={() => setOpen(null)}
      onChanged={reload}
    />
  );
}

/** El aviso "hoy es el día" al reactivar un ingreso: siempre es una ventana modal. */
export function RecurringDialog({ view }: { view: RecurringView }) {
  const { toggle } = view;
  if (!toggle.asking) return null;
  return (
    <TodayDialog
      detail={t('todayOnReactivate')}
      onBack={toggle.dismissAsking}
      onConfirm={toggle.confirmAsking}
    />
  );
}
