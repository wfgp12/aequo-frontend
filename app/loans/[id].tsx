import { t } from '@/lib/domain/texts';
import { DebtDetailRow, DebtSummary } from '@/components/loans/debt-detail';
import { DebtPaymentSheet } from '@/components/loans/debt-payment-sheet';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import { ListScreen } from '@/components/cards/list-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  deleteDebtPayment,
  deleteLoan,
  type DebtPayment,
  type DebtWithLoans,
  type Loan,
} from '@/lib/api/debts';
import {
  deleteDebtPaymentErrorMessage,
  deleteLoanErrorMessage,
  pesosLabel,
  interestText,
  LOAN_GONE_MESSAGE,
  DEBT_SETTLED_MESSAGE,
} from '@/lib/domain/debts';
import { shortDate } from '@/lib/utils/dates';
import { useDebtDetail } from '@/lib/hooks/use-debt-detail';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

/** Lo que hay abierto sobre el detalle: la hoja de abonar o el diálogo de eliminar un préstamo o un abono. */
type Open =
  { type: 'pay' } | { type: 'loan'; loan: Loan } | { type: 'payment'; payment: DebtPayment };

const SECTION = 'mt-2 text-xs font-semibold';

type ContentProps = {
  debt: DebtWithLoans;
  payments: DebtPayment[];
  open: (open: Open) => void;
};

/** Lo que se ve de una deuda ya cargada: condiciones, resumen, abonar, historial y montos prestados. */
function DebtContent({ debt, payments, open }: ContentProps) {
  return (
    <>
      <Text variant="muted">
        {`${interestText(debt.interestType, debt.interestValue)}${debt.settled ? ` · ${t('paidOff')}` : ''}`}
      </Text>
      <DebtSummary debt={debt} />
      {debt.settled ? (
        <Text variant="muted" className="text-center">
          {DEBT_SETTLED_MESSAGE}
        </Text>
      ) : (
        <Button className="h-[50px] w-full" onPress={() => open({ type: 'pay' })}>
          <Text className="font-semibold">{t('addDebtPayment')}</Text>
        </Button>
      )}

      <Text variant="muted" className={SECTION}>
        {t('paymentHistory')}
      </Text>
      {payments.length === 0 ? (
        <Text variant="muted">{t('noDebtPayments')}</Text>
      ) : (
        payments.map((payment) => (
          <DebtDetailRow
            key={payment.id}
            {...payment}
            deleteLabel={t('deleteDebtPaymentLabel')}
            onDelete={() => open({ type: 'payment', payment })}
          />
        ))
      )}

      <Text variant="muted" className={SECTION}>
        {t('borrowedSection')}
      </Text>
      {debt.loans.map((loan) => (
        <DebtDetailRow
          key={loan.id}
          {...loan}
          deleteLabel={t('deleteLoanLabel')}
          onDelete={() => open({ type: 'loan', loan })}
        />
      ))}
    </>
  );
}

/**
 * Detalle de una deuda (wireframes "Detalle" y "Detalle sin interés" de Figma): sus condiciones, el resumen con el
 * saldo, el botón de abonar, el historial de abonos y cada monto prestado, todo tal como lo calculó el backend. No hay
 * consulta de una sola deuda: se busca en la lista, y se pide junto con sus abonos. El nombre llega en la ruta.
 */
export default function DebtDetail() {
  const router = useRouter();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { loading, data, failure, reload } = useDebtDetail(id);
  const [open, setOpen] = useState<Open | null>(null);
  const debt = data?.debt;
  const close = () => setOpen(null);

  function onLoanDeleted() {
    close();
    if (debt?.loans.length !== 1) reload();
    // Sin montos la deuda deja de existir: no hay nada más que ver aquí
    else if (router.canGoBack()) router.back();
    else router.replace('/loans');
  }

  function dialog() {
    if (!debt || !open || open.type === 'pay') return null;
    if (open.type === 'payment') {
      const { payment } = open;
      return (
        <DeleteDialog
          title={t('deleteDebtPaymentQuestion')}
          detail={t('deleteDebtPaymentDetail')(pesosLabel(payment.amount), shortDate(payment.date))}
          deleteItem={() => deleteDebtPayment(debt.id, payment.id)}
          doneText={t('debtPaymentDeletedToast')}
          errorMessage={deleteDebtPaymentErrorMessage}
          onCancel={close}
          onDeleted={() => {
            close();
            reload();
          }}
        />
      );
    }
    const { loan } = open;
    const amount = pesosLabel(loan.amount);
    const date = shortDate(loan.date);
    return (
      <DeleteDialog
        title={t('deleteLoanQuestion')}
        detail={
          debt.loans.length === 1
            ? t('deleteOnlyLoanDetail')(amount, date, debt.creditor)
            : t('deleteLoanDetail')(amount, date)
        }
        deleteItem={() => deleteLoan(debt.id, loan.id)}
        doneText={t('loanDeletedToast')}
        errorMessage={deleteLoanErrorMessage}
        onCancel={close}
        onDeleted={onLoanDeleted}
      />
    );
  }

  return (
    <ListScreen
      title={name || debt?.creditor || t('loan')}
      loadingLabel={t('loadingLoan')}
      loading={loading}
      failure={failure}
      onRetry={reload}
      sheet={
        debt && open?.type === 'pay' ? (
          <DebtPaymentSheet debt={debt} onClose={close} onChanged={reload} />
        ) : (
          dialog()
        )
      }
    >
      {debt && data ? (
        <DebtContent debt={debt} payments={data.payments} open={setOpen} />
      ) : (
        <Text variant="muted" className="py-4 text-center">
          {LOAN_GONE_MESSAGE}
        </Text>
      )}
    </ListScreen>
  );
}
