import { Text } from '@/components/ui/text';
import type { MonthInstallment, ProjectedMonth, CardProjection } from '@/lib/api/cards';
import { formatPesos } from '@/lib/utils/money';
import { currentMonth, monthInWords } from '@/lib/utils/dates';
import { INSTALLMENT_NOTE, differenceText } from '@/lib/domain/cards';
import type { ReactNode } from 'react';
import { View } from 'react-native';

// Lo que el backend calcula para una tarjeta en un mes (RF-30 y RF-31). Todo viene hecho: aquí solo se redondea al
// peso al mostrar, sin sumar ni restar nada (RNF-11).

const BALANCE_NOTE = 'Suma las cuotas que faltan, con sus intereses. No incluye los cargos fijos.';
const NO_PAYMENTS =
  'No tienes pagos pendientes con esta tarjeta. Cuando registres compras a cuotas o cargos fijos, los verás aquí.';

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
  const { description, installmentNumber, totalInstallments } = item;
  const single = totalInstallments === 1;
  const phrase = single ? 'pago único' : `cuota ${installmentNumber} de ${totalInstallments}`;
  return (
    <View
      accessible
      accessibilityLabel={`${description}, ${phrase}, ${pesosLabel(item.installment)}`}
      className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2"
    >
      <View className="size-9 rounded-full bg-muted" />
      <Text className="flex-1 font-semibold">
        {`${description} · ${single ? 'pago único' : `cuota ${installmentNumber}/${totalInstallments}`}`}
      </Text>
      <Text className="font-semibold">{pesosLabel(item.installment)}</Text>
    </View>
  );
}

/** Sin cuotas no hay sección. Un backend sin actualizar no manda `details`: se omite en vez de romper la pantalla. */
function InstallmentsSection({ name, details }: { name: string; details?: MonthInstallment[] }) {
  if (!details?.length) return null;
  return (
    <>
      <Text className="mt-2 text-lg font-semibold">{`Cuotas de ${name}`}</Text>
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
      accessibilityLabel={`${name}, total ${pesosLabel(month.total)}`}
      className="min-h-14 justify-center rounded-xl border border-border bg-card px-4 py-2"
    >
      <View className="flex-row items-center justify-between">
        <Text className="font-semibold">{name}</Text>
        <Text className="font-semibold">{pesosLabel(month.total)}</Text>
      </View>
      <Text variant="muted">{`Cuotas ${pesosLabel(month.installments)} · Cargos fijos ${pesosLabel(month.fixedCharges)}`}</Text>
    </View>
  );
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
        {NO_PAYMENTS}
      </Text>
    );
  }

  const thisMonth = projection.month === currentMonth();
  const name = thisMonth ? 'este mes' : monthInWords(projection.month);
  return (
    <>
      <Figure
        caption={thisMonth ? 'Este mes pagas' : `Pagas en ${name}`}
        value={projection.total}
        large
      >
        <Text>{`Cuotas ${pesosLabel(projection.installments)}`}</Text>
        <Text>{`Cargos fijos ${pesosLabel(projection.fixedCharges)}`}</Text>
        <Text variant="muted" className="text-xs">
          {INSTALLMENT_NOTE}
        </Text>
      </Figure>

      {hasForMonth ? (
        <Figure
          caption={thisMonth ? 'Este mes has pagado' : `Has pagado en ${name}`}
          value={projection.paid}
        >
          <Text className="font-semibold">{differenceText(projection.difference)}</Text>
        </Figure>
      ) : null}
      {payments}

      <Figure
        caption={`Te queda por pagar después de ${name}`}
        value={projection.outstandingBalance}
      >
        <Text variant="muted" className="text-xs">
          {BALANCE_NOTE}
        </Text>
      </Figure>

      <InstallmentsSection name={name} details={projection.details} />

      {followingMonths.length ? (
        <>
          <Text className="mt-2 text-lg font-semibold">Próximos meses</Text>
          {followingMonths.map((month) => (
            <MonthRow key={month.month} month={month} />
          ))}
        </>
      ) : null}
    </>
  );
}
