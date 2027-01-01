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
import {
  createDebtPayment,
  type RegisteredDebtPayment,
  type DebtWithFigures,
  type DebtWithLoans,
} from '@/lib/api/debts';
import { MAX_DESCRIPTION, type PaymentMethod } from '@/lib/api/transactions';
import {
  isDebtStale,
  parseDebtPayment,
  saveDebtPaymentErrorMessage,
  pesosLabel,
  isDebtPaymentRejected,
} from '@/lib/domain/debts';
import { NON_CREDIT_METHODS } from '@/lib/domain/payment-methods';
import { today } from '@/lib/utils/dates';
import { exactPesos } from '@/lib/utils/money';
import { useSaveRecord } from '@/lib/hooks/use-save-record';
import { useRef, useState } from 'react';
import { View } from 'react-native';

type Props = {
  debt: DebtWithFigures & Partial<Pick<DebtWithLoans, 'loans'>>;
  onClose: () => void;
  /** Algo cambió en el servidor (se registró el abono o se descubrió que la deuda ya no admite abonos). */
  onChanged: () => void;
};

/**
 * Hoja "Pago de deuda": monto, fecha, método de pago y una nota opcional. Al guardar muestra la confirmación con lo que todavía se
 * debe (el saldo que dio el backend); al cerrarla, el detalle vuelve a pedir la deuda y sus abonos.
 */
export function DebtPaymentSheet({ debt, onClose, onChanged }: Props) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [note, setNote] = useState('');
  const { saving, error, saved, doubt, replayed, save, setNotice } =
    useSaveRecord<RegisteredDebtPayment>({
      form: `debt-payment:${debt.id}`,
      discardsKey: isDebtPaymentRejected,
      onLeave: onChanged,
      retry: submit,
    });
  // El servidor dijo que la deuda ya está pagada o ya no existe: el detalle de atrás debe ponerse al día al cerrar
  const stale = useRef(false);

  // Cualquier cambio en el formulario deja de mostrar el aviso anterior
  const change =
    <T,>(setter: (value: T) => void) =>
    (next: T) => {
      setter(next);
      setNotice(null);
    };

  function submit() {
    const parsed = parseDebtPayment({ amount, date, note, method }, debt.loans);
    if ('error' in parsed) return setNotice(parsed.error);
    const { data } = parsed;
    return save(
      data,
      (key) =>
        createDebtPayment(debt.id, data, key).catch((e: unknown) => {
          if (isDebtStale(e)) stale.current = true;
          throw e;
        }),
      saveDebtPaymentErrorMessage,
    );
  }

  function finish() {
    onChanged();
    onClose();
  }

  function close() {
    // Con el guardado en vuelo no se puede salir: si se guarda, el usuario tiene que ver la confirmación
    if (saving) return;
    if (stale.current) onChanged();
    onClose();
  }

  if (replayed) {
    const review = <SeeTransactions onClose={onClose} />;
    return <ReplayedSheet title={t('debtPaymentTitle')} onClose={onClose} review={review} />;
  }

  if (saved) {
    const { payment, debt: created } = saved;
    return (
      <SheetFrame title={t('debtPaymentTitle')} onClose={finish}>
        <View className="py-6">
          <Confirmation
            message={t('debtPaymentSaved')(exactPesos(payment.amount), created.creditor)}
            note={
              created.settled
                ? t('debtSettled')(created.creditor)
                : t('stillOweDebt')(pesosLabel(created.balance))
            }
            onClose={finish}
          />
        </View>
      </SheetFrame>
    );
  }

  const notice = (at: 'top' | 'bottom') => (
    <DoubtNotice show={doubt === at} text={t('maybeSavedTransaction')} review onClose={close} />
  );

  return (
    <FormSheet
      doubt={notice('bottom')}
      title={t('debtPaymentTitle')}
      onClose={close}
      notice={error}
      saving={saving}
      saveText={t('saveDebtPayment')}
      onSave={() => {
        void submit();
      }}
    >
      {notice('top')}
      <Text
        variant="muted"
        className="mt-2"
      >{`${debt.creditor} · ${t('leftToPayLabel')(pesosLabel(debt.balance))}`}</Text>
      <Field label={t('paymentAmount')}>
        <AmountField value={amount} onChange={change(setAmount)} className={FIELD_STYLE} />
      </Field>
      <Field label={t('date')}>
        <DateSelector date={date} onChange={change(setDate)} />
      </Field>
      <Field label={t('paymentMethod')}>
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
