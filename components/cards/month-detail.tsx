import { t } from '@/lib/domain/texts';
import { Text } from '@/components/ui/text';
import type { MonthInstallment, ProjectedMonth, CardProjection } from '@/lib/api/cards';
import { formatPesos } from '@/lib/utils/money';
import { currentMonth, monthInWords } from '@/lib/utils/dates';
import { systemDescription } from '@/lib/domain/transactions';
import { translatedGeneralName } from '@/lib/domain/categories';
import { INSTALLMENT_NOTE, differenceText } from '@/lib/domain/cards';
import type { ReactNode } from 'react';
import { View } from 'react-native';

// Lo que el backend calcula para una tarjeta en un mes (RF-30 y RF-31). Todo viene hecho: aquí solo se redondea al
// peso al mostrar, sin sumar ni restar nada (RNF-11).

const pesosLabel = (value: number) => `$ ${formatPesos(value)}`;

/** Un rótulo con su cifra, que el lector de pantalla lee juntos ("Este mes pagas, $ 346.270"). */
function Figure({
  caption,
  value,
  large,
  children,
}: {
  caption: string;
  value: number;
  large?: boolean;
  children?: ReactNode;
}) {
  return (
    <View className="gap-1 rounded-xl border border-border bg-card p-4">
      <View accessible accessibilityLabel={`${caption}, ${pesosLabel(value)}`}>
        <Text variant="muted">{caption}</Text>
        <Text className={large ? 'text-3xl font-bold' : 'text-2xl font-bold'}>
          {pesosLabel(value)}
        </Text>
      </View>
      {children}
    </View>
  );
}

/** Una compra o avance con cuota en el mes; solo se lee. La descripción se ve completa, sin recortes. */
function InstallmentRow({ item }: { item: MonthInstallment }) {
  const { installmentNumber, totalInstallments } = item;
  // Solo lo que puso el sistema (avance o nombre de una categoría general) se traduce
  const description = translatedGeneralName(systemDescription(item.description));
  const single = totalInstallments === 1;
  const phrase = single
    ? t('singlePayment')
    : t('installmentOf')(installmentNumber, totalInstallments);
  return (
    <View
      accessible
      accessibilityLabel={`${description}, ${phrase}, ${pesosLabel(item.installment)}`}
      className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2"
    >
      <View className="size-9 rounded-full bg-muted dark:bg-muted-foreground/25" />
      <Text className="flex-1 font-semibold">
        {`${description} · ${single ? phrase : t('installmentShort')(installmentNumber, totalInstallments)}`}
      </Text>
      <Text className="font-semibold">{pesosLabel(item.installment)}</Text>
    </View>
  );
}

/** Sin cuotas no hay sección. Un backend sin actualizar no manda `details`: se omite en vez de romper la pantalla. */
function InstallmentsSection({ title, details }: { title: string; details?: MonthInstallment[] }) {
  if (!details?.length) return null;
  return (
    <>
      <Text className="mt-2 text-lg font-semibold">{title}</Text>
      {details.map((item) => (
        <InstallmentRow key={item.purchaseId} item={item} />
      ))}
    </>
  );
}

function MonthRow({ month }: { month: ProjectedMonth }) {
  const name = monthInWords(month.month);
  return (
    <View
      accessible
      accessibilityLabel={t('monthTotal')(name, pesosLabel(month.total))}
      className="min-h-14 justify-center rounded-xl border border-border bg-card px-4 py-2"
    >
      <View className="flex-row items-center justify-between">
        <Text className="font-semibold">{name}</Text>
        <Text className="font-semibold">{pesosLabel(month.total)}</Text>
      </View>
      <Text variant="muted">{`${t('installmentsAmount')(pesosLabel(month.installments))} · ${t('fixedChargesAmount')(pesosLabel(month.fixedCharges))}`}</Text>
    </View>
  );
}

/** Los rótulos del mes elegido: "este mes" o el mes por su nombre. */
function captionsOf(period: string) {
  if (period === currentMonth()) {
    return {
      total: t('youPayThisMonth'),
      paid: t('paidThisMonth'),
      left: t('leftAfterThisMonth'),
      installments: t('installmentsThisMonth'),
    };
  }
  const name = monthInWords(period);
  return {
    total: t('youPayIn')(name),
    paid: t('paidIn')(name),
    left: t('leftAfter')(name),
    installments: t('installmentsIn')(name),
  };
}

/**
 * Lo que se paga en el mes elegido, lo que ya se pagó frente a eso, lo que queda por pagar después, las cuotas del
 * mes compra por compra y los meses siguientes, tal como los entrega el backend (`payments` es la lista de lo pagado, que va bajo sus cifras). Si no hay
 * nada de eso (tarjeta nueva, mes lejano), un texto amable en vez de ceros y tablas vacías.
 */
export function MonthDetail({
  projection,
  payments,
}: {
  projection: CardProjection;
  payments?: ReactNode;
}) {
  // El mes elegido ya está arriba, en "Este mes pagas": nunca se repite como fila de "Próximos meses"
  const followingMonths = projection.projection.filter((m) => m.month !== projection.month);
  // Un mes sin nada que pagar pero con pagos registrados sí se muestra: es dinero que el usuario ya pagó
  const hasForMonth = projection.total !== 0 || projection.paid !== 0;
  if (!hasForMonth && projection.outstandingBalance === 0 && followingMonths.length === 0) {
    return (
      <Text variant="muted" className="py-4 text-center">
        {t('noPendingPayments')}
      </Text>
    );
  }

  const captions = captionsOf(projection.month);
  return (
    <>
      <Figure caption={captions.total} value={projection.total} large>
        <Text>{t('installmentsAmount')(pesosLabel(projection.installments))}</Text>
        <Text>{t('fixedChargesAmount')(pesosLabel(projection.fixedCharges))}</Text>
        <Text variant="muted" className="text-xs">
          {INSTALLMENT_NOTE}
        </Text>
      </Figure>

      {hasForMonth ? (
        <Figure caption={captions.paid} value={projection.paid}>
          <Text className="font-semibold">{differenceText(projection.difference)}</Text>
        </Figure>
      ) : null}
      {payments}

      <Figure caption={captions.left} value={projection.outstandingBalance}>
        <Text variant="muted" className="text-xs">
          {t('balanceNote')}
        </Text>
      </Figure>

      <InstallmentsSection title={captions.installments} details={projection.details} />

      {followingMonths.length ? (
        <>
          <Text className="mt-2 text-lg font-semibold">{t('comingMonths')}</Text>
          {followingMonths.map((month) => (
            <MonthRow key={month.month} month={month} />
          ))}
        </>
      ) : null}
    </>
  );
}
