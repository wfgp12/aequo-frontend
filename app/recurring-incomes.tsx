import { t } from '@/lib/domain/texts';
import { ListScreen } from '@/components/cards/list-screen';
import {
  RecurringBody,
  RecurringDialog,
  RecurringForm,
} from '@/components/recurring-incomes/recurring-body';
import { isDesktop } from '@/lib/domain/navigation';
import { useRecurringView } from '@/lib/hooks/use-recurring-view';
import { useWindowDimensions } from 'react-native';

/**
 * "Ingresos recurrentes" (wireframe 09 de Figma): los ingresos que se agregan solos cada mes, con su interruptor para
 * activarlos o desactivarlos. Se agregan y se editan en una hoja (en escritorio, en un panel lateral). Solo presenta lo
 * que responde el backend, en el orden que él manda; la generación de cada mes la pide la app desde el layout.
 */
export default function RecurringIncomes() {
  const desktop = isDesktop(useWindowDimensions().width);
  const view = useRecurringView();
  const form = <RecurringForm view={view} />;
  const dialog = <RecurringDialog view={view} />;

  return (
    <ListScreen
      title={t('recurringIncomes')}
      section="/recurring-incomes"
      wide
      coveredBySheet={view.open !== null}
      loadingLabel={t('loadingRecurringIncomes')}
      loading={view.loading}
      failure={view.failure}
      onRetry={view.reload}
      panel={desktop && view.open ? form : undefined}
      sheet={desktop ? undefined : view.open ? form : dialog}
    >
      <RecurringBody view={view} />
      {desktop ? dialog : null}
    </ListScreen>
  );
}
