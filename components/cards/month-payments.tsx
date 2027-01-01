import { t } from '@/lib/domain/texts';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import { Text } from '@/components/ui/text';
import { deleteCardPayment, type CardPayment } from '@/lib/api/cards';
import { formatPesos } from '@/lib/utils/money';
import { shortDate, currentMonth, monthInWords } from '@/lib/utils/dates';
import { PAYMENT_METHOD_LABEL, systemDescription } from '@/lib/domain/transactions';
import { deleteCardPaymentErrorMessage } from '@/lib/domain/cards';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

type Props = {
  cardId: string;
  /** YYYY-MM */
  month: string;
  /** Los pagos del mes, en el orden en que los entregó el backend. */
  payments: CardPayment[];
  /** Se eliminó un pago (o ya no existía): las cifras y la lista deben volver a pedirse. */
  onChanged: () => void;
};

const pesosLabel = (value: number) => `$ ${formatPesos(value)}`;

/** Los pagos que registró el usuario en el mes, cada uno con su botón de eliminar (los pagos no se editan). */
export function MonthPayments({ cardId, month, payments, onChanged }: Props) {
  const [toDelete, setToDelete] = useState<CardPayment | null>(null);
  if (payments.length === 0) return null;

  return (
    <>
      <Text className="mt-2 text-lg font-semibold">
        {month === currentMonth()
          ? t('yourPaymentsThisMonth')
          : t('yourPaymentsIn')(monthInWords(month))}
      </Text>
      {payments.map((payment) => {
        const date = shortDate(payment.date);
        const method = PAYMENT_METHOD_LABEL[payment.paymentMethod];
        const description = systemDescription(payment.description);
        return (
          <View
            key={payment.id}
            className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2"
          >
            <View
              accessible
              accessibilityLabel={`${description}, ${pesosLabel(payment.value)}, ${date}, ${method}`}
              className="flex-1"
            >
              <View className="flex-row items-center justify-between gap-2">
                <Text className="flex-1 font-semibold">{description}</Text>
                <Text className="font-semibold">{pesosLabel(payment.value)}</Text>
              </View>
              <Text variant="muted">{`${date} · ${method}`}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('deletePaymentLabel')(pesosLabel(payment.value), date)}
              onPress={() => setToDelete(payment)}
              hitSlop={8}
              className="min-h-11 justify-center"
            >
              <Text className="text-sm font-semibold text-destructive">{t('remove')}</Text>
            </Pressable>
          </View>
        );
      })}

      {toDelete ? (
        <DeleteDialog
          title={t('deleteCardPaymentQuestion')}
          detail={t('deleteCardPaymentDetail')(
            systemDescription(toDelete.description),
            pesosLabel(toDelete.value),
            shortDate(toDelete.date),
          )}
          deleteItem={() => deleteCardPayment(cardId, toDelete.id)}
          doneText={t('cardPaymentDeletedToast')}
          errorMessage={deleteCardPaymentErrorMessage}
          onCancel={() => setToDelete(null)}
          onDeleted={() => {
            setToDelete(null);
            onChanged();
          }}
        />
      ) : null}
    </>
  );
}
