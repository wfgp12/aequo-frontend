import { SummaryBox, type SummaryRow } from '@/components/register/summary-box';
import { Text } from '@/components/ui/text';
import { cardSummaryRows, INSTALLMENT_NOTE, type CardChoice } from '@/lib/domain/cards';
import { categoryName } from '@/lib/domain/categories';
import { t } from '@/lib/domain/texts';
import { PAYMENT_METHOD_LABEL } from '@/lib/domain/transactions';
import { shortDate } from '@/lib/utils/dates';
import { formatPesos } from '@/lib/utils/money';
import type { Category } from '@/lib/api/categories';
import type { PaymentMethodOption } from '@/lib/domain/payment-methods';
import { View } from 'react-native';

// Lo que aún no se ha elegido
const NOTHING_YET = '—';

type Props = {
  value: string;
  category: Category | null;
  method: PaymentMethodOption['value'] | null;
  date: string;
  /** Con "Tarjeta crédito": la elección y la cuota que el backend estimó para ella (null si aún no llega). */
  choice: CardChoice | null;
};

/** El "Resumen" del formulario de escritorio: se llena mientras el usuario elige; lo que falta se ve como "—". */
export function FormSummary({ value, category, method, date, choice }: Props) {
  const details: SummaryRow[] = choice ? cardSummaryRows(choice) : [];

  return (
    <View className="gap-2">
      <SummaryBox
        rows={[
          {
            label: t('amount'),
            value: value === '' ? NOTHING_YET : `$ ${formatPesos(Number(value))}`,
          },
          { label: t('category'), value: category ? categoryName(category) : NOTHING_YET },
          { label: t('method'), value: method ? PAYMENT_METHOD_LABEL[method] : NOTHING_YET },
          ...details,
          { label: t('date'), value: shortDate(date) },
        ]}
      />
      {details.length > 0 ? (
        <Text variant="muted" className="text-xs">
          {INSTALLMENT_NOTE}
        </Text>
      ) : null}
    </View>
  );
}
