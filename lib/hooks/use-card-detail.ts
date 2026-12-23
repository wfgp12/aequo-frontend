import { listCardPayments, getProjection, getCard } from '@/lib/api/cards';
import { currentMonth } from '@/lib/utils/dates';
import { cardDetailLoadFailure } from '@/lib/domain/cards';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { useCallback, useState } from 'react';

/**
 * Lo que necesita el detalle de una tarjeta: la tarjeta y, del mes elegido, lo que paga y los pagos que ya registró.
 * El mes empieza en el de hoy. Todo se vuelve a pedir al volver a la pantalla (los cargos fijos y los pagos pueden
 * haber cambiado, y con ellos la deuda). `failure` junta los de las tres consultas; `retry` repite solo la que falló
 * y `reloadAfterPayment` vuelve a pedir todo tras registrar o eliminar un pago.
 */
export function useCardDetail(id: string) {
  const [month, setMonth] = useState(() => currentMonth());
  const loadCard = useCallback(() => getCard(id), [id]);
  const loadProjection = useCallback(() => getProjection(id, month), [id, month]);
  const loadPayments = useCallback(() => listCardPayments(id, month), [id, month]);
  const card = useRemoteResource(id, loadCard, cardDetailLoadFailure, true);
  const projection = useRemoteResource(
    `${id}/${month}`,
    loadProjection,
    cardDetailLoadFailure,
    true,
  );
  const payments = useRemoteResource(`${id}/${month}`, loadPayments, cardDetailLoadFailure, true);

  const failures = [card.failure, projection.failure, payments.failure].filter((f) => f !== null);
  return {
    month,
    changeMonth: setMonth,
    card: card.data,
    projection: projection.data,
    payments: payments.data,
    // Si una dice que la tarjeta ya no existe, eso pesa más que el fallo de las otras
    failure: failures.find((f) => !f.retry) ?? failures[0] ?? null,
    loading: projection.loading || payments.loading || card.retrying,
    retry: () => {
      if (card.failure) card.reload();
      if (projection.failure) projection.reload();
      if (payments.failure) payments.reload();
    },
    reloadCard: card.reload,
    reloadAfterPayment: () => {
      card.reload();
      projection.reload();
      payments.reload();
    },
  };
}
