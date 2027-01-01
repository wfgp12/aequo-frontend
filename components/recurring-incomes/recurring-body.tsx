import { t } from '@/lib/domain/texts';
import { AddButton } from '@/components/cards/list-screen';
import { NoteBox } from '@/components/common/note-box';
import { IncomeRow } from '@/components/recurring-incomes/income-row';
import { IncomeSheet } from '@/components/recurring-incomes/income-sheet';
import { TodayDialog } from '@/components/recurring-incomes/today-dialog';
import { Text } from '@/components/ui/text';
import type { RecurringView } from '@/lib/hooks/use-recurring-view';

/** Lo que va bajo el título: la nota, las filas con su interruptor y "agregar". */
export function RecurringBody({ view }: { view: RecurringView }) {
  const { items, toggle, setOpen } = view;
  return (
    <>
      <NoteBox title={t('whatTheyAre')}>{t('recurringIntro')}</NoteBox>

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
