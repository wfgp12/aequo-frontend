import { t } from '@/lib/domain/texts';
import { ListRow, ListScreen } from '@/components/cards/list-screen';
import { PurchaseSheet } from '@/components/cards/purchase-sheet';
import { Text } from '@/components/ui/text';
import type { CreditPurchase } from '@/lib/api/cards';
import { purchaseDescription, purchaseDetailText } from '@/lib/domain/cards';
import { useCardPurchases } from '@/lib/hooks/use-cards';
import { signedPesos } from '@/lib/utils/money';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

/** La marca de avance, salvo que la descripción del sistema ya lo diga. */
const advanceMark = ({ type, description }: CreditPurchase) =>
  type === 'CASH_ADVANCE' && description !== 'Avance en efectivo' ? t('cashAdvance') : undefined;

/**
 * Compras y avances de una tarjeta, en el orden del backend; tocar uno abre su edición. El nombre de la tarjeta llega
 * como parámetro de la ruta.
 */
export default function CardPurchases() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { loading, items, failure, reload } = useCardPurchases(id);
  const [editing, setEditing] = useState<CreditPurchase | null>(null);

  return (
    <ListScreen
      title={name || t('purchasesAndAdvances')}
      subtitle={name ? t('purchasesAndAdvances') : undefined}
      loadingLabel={t('loadingPurchases')}
      loading={loading}
      failure={failure}
      onRetry={reload}
      sheet={
        editing ? (
          <PurchaseSheet
            key={editing.id}
            cardId={id}
            purchase={editing}
            onClose={() => setEditing(null)}
            onChanged={reload}
          />
        ) : null
      }
    >
      {items.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          {t('noCardPurchases')}
        </Text>
      ) : (
        items.map((purchase) => (
          <ListRow
            key={purchase.id}
            title={purchaseDescription(purchase.description)}
            detail={purchaseDetailText(purchase)}
            right={signedPesos(purchase.value)}
            note={advanceMark(purchase)}
            onPress={() => setEditing(purchase)}
          />
        ))
      )}
    </ListScreen>
  );
}
