import { t } from '@/lib/domain/texts';
import { MonthSelector } from '@/components/common/month-selector';
import { CardDebt } from '@/components/cards/card-debt';
import { MonthDetail } from '@/components/cards/month-detail';
import { CardPaymentSheet } from '@/components/cards/card-payment-sheet';
import { CardSheet } from '@/components/cards/card-sheet';
import { MonthPayments } from '@/components/cards/month-payments';
import { ListState, ScreenFrame } from '@/components/cards/list-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Card } from '@/lib/api/cards';
import { cardHeader, suggestedPaymentValue } from '@/lib/domain/cards';
import { useCardDetail } from '@/lib/hooks/use-card-detail';
import { useTapLock } from '@/lib/hooks/use-single-tap';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

/** "Registrar un pago", "Editar tarjeta", "Ver compras" y "Ver cargos fijos": solo cuando ya se tienen los datos de la tarjeta. */
function CardActions({
  card,
  onPay,
  onEdit,
}: {
  card: Card;
  onPay: (card: Card) => void;
  onEdit: (card: Card) => void;
}) {
  const router = useRouter();
  // Sin mirar la ruta: la bandera se suelta sola al segundo, cuando ya se está en la lista
  const [once] = useTapLock();
  return (
    <>
      <Button className="min-h-14" onPress={() => onPay(card)}>
        <Text className="font-semibold">{t('addPayment')}</Text>
      </Button>
      <Button variant="outline" className="min-h-14" onPress={() => onEdit(card)}>
        <Text className="font-semibold">{t('editCard')}</Text>
      </Button>
      <Button
        variant="outline"
        className="min-h-14"
        onPress={() =>
          once(() =>
            router.push({
              pathname: '/cards/[id]/purchases',
              params: { id: card.id, name: card.name },
            }),
          )
        }
      >
        <Text className="font-semibold">{t('viewPurchases')}</Text>
      </Button>
      <Button
        variant="outline"
        className="min-h-14"
        onPress={() =>
          router.push({
            pathname: '/cards/[id]/charges',
            params: { id: card.id, name: card.name },
          })
        }
      >
        <Text className="font-semibold">{t('viewFixedCharges')}</Text>
      </Button>
    </>
  );
}

/**
 * Detalle de una tarjeta (wireframe "Detalle de tarjeta" de Figma, solo con lo que da la API): su deuda, lo que paga este mes
 * con su desglose, lo que ya pagó (con la lista de sus pagos), lo que le queda por pagar y los meses siguientes, con
 * selector de mes. Desde aquí se registra un pago, se edita la tarjeta y se va a sus compras y cargos fijos. El nombre llega
 * como parámetro de la ruta para verse al instante.
 */
export default function CardDetail() {
  const router = useRouter();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const {
    month,
    changeMonth,
    card,
    projection,
    payments,
    failure,
    loading,
    retry,
    reloadCard,
    reloadAfterPayment,
  } = useCardDetail(id);
  // Las hojas guardan la tarjeta con que se abrieron: siguen en pantalla aunque el detalle vuelva a pedirla
  const [editing, setEditing] = useState<Card | null>(null);
  // El valor con que empieza la hoja se toma al abrirla: no cambia si las cifras se vuelven a pedir con ella abierta
  const [paying, setPaying] = useState<{ card: Card; initialValue: string } | null>(null);
  // Reintentar no ayuda si la tarjeta ya no existe: no hay nada más que ver ni hacer
  const isResourceGone = failure !== null && !failure.retry;
  const shownCard = isResourceGone ? null : card;

  return (
    <ScreenFrame
      {...cardHeader(card, name)}
      sheet={
        <>
          {editing ? (
            <CardSheet
              key={editing.id}
              card={editing}
              onClose={() => setEditing(null)}
              onChanged={reloadCard}
              onDeleted={() => router.back()}
            />
          ) : null}
          {paying ? (
            <CardPaymentSheet
              card={paying.card}
              initialValue={paying.initialValue}
              onClose={() => setPaying(null)}
              onChanged={reloadAfterPayment}
            />
          ) : null}
        </>
      }
    >
      {shownCard ? <CardDebt card={shownCard} /> : null}
      {isResourceGone ? null : <MonthSelector month={month} onChange={changeMonth} />}

      <ListState
        loadingLabel={t('loadingCard')}
        loading={loading}
        failure={failure}
        onRetry={retry}
      >
        {projection && payments ? (
          <MonthDetail
            projection={projection}
            payments={
              <MonthPayments
                cardId={id}
                month={month}
                payments={payments}
                onChanged={reloadAfterPayment}
              />
            }
          />
        ) : null}
      </ListState>

      {shownCard ? (
        <CardActions
          card={shownCard}
          onPay={(t) => setPaying({ card: t, initialValue: suggestedPaymentValue(projection) })}
          onEdit={setEditing}
        />
      ) : null}
    </ScreenFrame>
  );
}
