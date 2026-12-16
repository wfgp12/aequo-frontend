import { t } from '@/lib/domain/texts';
import { FixedChargeSheet } from '@/components/cards/fixed-charge-sheet';
import { AddButton, ListRow, ListScreen } from '@/components/cards/list-screen';
import { Text } from '@/components/ui/text';
import type { FixedCharge } from '@/lib/api/cards';
import { perMonthText } from '@/lib/domain/cards';
import { useFixedCharges } from '@/lib/hooks/use-cards';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

/** Una sección de la lista ("ACTIVOS ESTE MES"): no se pinta si no tiene cargos. */
function Section({
  title,
  charges,
  onSelect,
}: {
  title: string;
  charges: FixedCharge[];
  onSelect: (charge: FixedCharge) => void;
}) {
  if (charges.length === 0) return null;
  return (
    <>
      <Text variant="muted" className="mt-2 text-xs font-semibold">
        {title}
      </Text>
      {charges.map((charge) => (
        <ListRow
          key={charge.id}
          title={charge.description}
          detail={perMonthText(charge.value)}
          onPress={() => onSelect(charge)}
        />
      ))}
    </>
  );
}

/**
 * Cargos fijos de una tarjeta (wireframe "Cargos fijos de tarjeta" de Figma): lo que la tarjeta cobra cada mes,
 * separado en activos e inactivos. El nombre de la tarjeta llega como parámetro de la ruta.
 */
export default function FixedCharges() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { loading, items, failure, reload } = useFixedCharges(id);
  // 'nuevo' abre el formulario vacío; un cargo, el de editarlo
  const [sheet, setSheet] = useState<FixedCharge | 'new' | null>(null);

  return (
    <ListScreen
      title={name || t('fixedCharges')}
      subtitle={name ? t('fixedCharges') : undefined}
      loadingLabel={t('loadingFixedCharges')}
      loading={loading}
      failure={failure}
      onRetry={reload}
      sheet={
        sheet ? (
          <FixedChargeSheet
            key={sheet === 'new' ? 'new' : sheet.id}
            cardId={id}
            charge={sheet === 'new' ? null : sheet}
            onClose={() => setSheet(null)}
            onChanged={reload}
          />
        ) : null
      }
    >
      {items.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          {t('noFixedCharges')}
        </Text>
      ) : (
        <>
          <Section
            title={t('activeSection')}
            charges={items.filter((c) => c.active)}
            onSelect={setSheet}
          />
          <Section
            title={t('inactiveSection')}
            charges={items.filter((c) => !c.active)}
            onSelect={setSheet}
          />
        </>
      )}
      <AddButton text={t('addFixedCharge')} onPress={() => setSheet('new')} />
    </ListScreen>
  );
}
