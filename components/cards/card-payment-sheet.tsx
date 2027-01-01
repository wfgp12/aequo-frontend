import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import { DoubtNotice, SeeTransactions } from '@/components/common/doubt-notice';
import { Confirmation } from '@/components/register/confirmation';
import { DateSelector } from '@/components/common/date-selector';
import { PillSelector } from '@/components/common/pill-selector';
import {
  Field,
  TextField,
  FIELD_STYLE,
  FormSheet,
  ReplayedSheet,
  SheetFrame,
} from '@/components/cards/form-sheet';
import { Text } from '@/components/ui/text';
import { createCardPayment, type RegisteredCardPayment, type Card } from '@/lib/api/cards';
import { MAX_DESCRIPTION, type PaymentMethod } from '@/lib/api/transactions';
import { exactPesos, signedPesos } from '@/lib/utils/money';
import { isResourceGone } from '@/lib/domain/errors';
import { today, monthInWords } from '@/lib/utils/dates';
import { NON_CREDIT_METHODS } from '@/lib/domain/payment-methods';
import { parseCardPayment, saveCardPaymentErrorMessage, differenceText } from '@/lib/domain/cards';
import { useSaveRecord } from '@/lib/hooks/use-save-record';
import { useState } from 'react';
import { View } from 'react-native';

type Props = {
  card: Card;
  /** El valor con que empieza la hoja, en pesos enteros (solo dígitos); vacío si no hay uno que sugerir. */
  initialValue: string;
  onClose: () => void;
  /** Algo cambió en el servidor (se registró el pago o se descubrió que la tarjeta ya no existe). */
  onChanged: () => void;
};

/** Lo que se pagó y lo que se debía en el mes del pago, tal como lo calculó el backend. */
function PaymentConfirmation({
  payment,
  card,
  onClose,
}: {
  payment: RegisteredCardPayment;
  card: Card;
  onClose: () => void;
}) {
  const { comparison } = payment;
  // El pago puede ser de otro mes que el del detalle: el mes siempre se nombra
  return (
    <SheetFrame title={t('newPayment')} onClose={onClose}>
      <View className="py-6">
        <Confirmation
          message={t('cardPaymentSaved')(exactPesos(payment.value), card.name)}
          onClose={onClose}
        >
          {/* Sin comparación el pago igual quedó guardado: no se pone nada en su lugar */}
          {comparison && (
            <>
              <Text>
                {t('estimateFor')(
                  monthInWords(comparison.month),
                  signedPesos(comparison.estimated),
                )}
              </Text>
              <Text>
                {t('paidInMonth')(monthInWords(comparison.month), signedPesos(comparison.paid))}
              </Text>
              <Text className="font-semibold">{differenceText(comparison.difference)}</Text>
            </>
          )}
        </Confirmation>
      </View>
    </SheetFrame>
  );
}

/**
 * Hoja "Nuevo pago": valor, fecha, cómo se pagó y una nota opcional. Al guardar muestra la confirmación con lo pagado
 * frente a lo estimado del mes del pago; al cerrarla, el detalle vuelve a pedir sus cifras y su lista.
 */
export function CardPaymentSheet({ card, initialValue, onClose, onChanged }: Props) {
  const [value, setValue] = useState(initialValue);
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>('TRANSFER');
  const [note, setNote] = useState('');
  const { saving, error, saved, doubt, replayed, save, setNotice } =
    useSaveRecord<RegisteredCardPayment>({
      form: `card-payment:${card.id}`,
      onLeave: onChanged,
      retry: submit,
    });

  // Cualquier cambio en el formulario deja de mostrar el aviso anterior
  const change =
    <T,>(setter: (value: T) => void) =>
    (next: T) => {
      setter(next);
      setNotice(null);
    };

  function submit() {
    const parsed = parseCardPayment(value, date, method, note);
    if ('error' in parsed) return setNotice(parsed.error);
    const { data } = parsed;
    return save(
      data,
      (key) =>
        createCardPayment(card.id, data, key).catch((e: unknown) => {
          // Si la tarjeta ya no existe, el detalle debe dejar de mostrarla aunque la hoja siga abierta con el aviso
          if (isResourceGone(e)) onChanged();
          throw e;
        }),
      saveCardPaymentErrorMessage,
    );
  }

  if (replayed) {
    const review = <SeeTransactions onClose={onClose} />;
    return <ReplayedSheet title={t('newPayment')} onClose={onClose} review={review} />;
  }

  if (saved) {
    return (
      <PaymentConfirmation
        payment={saved}
        card={card}
        onClose={() => {
          onChanged();
          onClose();
        }}
      />
    );
  }

  const notice = (at: 'top' | 'bottom') => (
    <DoubtNotice show={doubt === at} text={t('maybeSavedTransaction')} review onClose={onClose} />
  );

  return (
    <FormSheet
      doubt={notice('bottom')}
      title={t('newPayment')}
      onClose={onClose}
      notice={error}
      saving={saving}
      saveText={t('savePayment')}
      onSave={() => {
        void submit();
      }}
    >
      {notice('top')}
      <Field label={t('paymentValue')}>
        <AmountField value={value} onChange={change(setValue)} className={FIELD_STYLE} />
      </Field>
      <Field label={t('paymentDate')}>
        <DateSelector date={date} onChange={change(setDate)} />
      </Field>
      <Field label={t('howYouPaid')}>
        <PillSelector options={NON_CREDIT_METHODS} value={method} onSelect={change(setMethod)} />
      </Field>
      <TextField
        label={t('optionalNote')}
        name={t('note')}
        value={note}
        onChange={(text) => change(setNote)(text.slice(0, MAX_DESCRIPTION))}
        maxLength={MAX_DESCRIPTION}
      />
    </FormSheet>
  );
}
