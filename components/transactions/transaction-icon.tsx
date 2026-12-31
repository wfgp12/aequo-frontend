import { Icon } from '@/components/ui/icon';
import type { ListedTransaction } from '@/lib/api/transactions';
import { iconKey } from '@/lib/domain/categories';
import { cn } from '@/lib/utils/utils';
import { View } from 'react-native';

/** El círculo de un movimiento (amarillo el ingreso, gris el egreso) con el ícono de su categoría dentro. */
export function TransactionIcon({ item }: { item: ListedTransaction }) {
  const income = item.type === 'INCOME';
  return (
    <View
      className={cn(
        'size-9 items-center justify-center rounded-full',
        income ? 'bg-primary' : 'bg-muted dark:bg-muted-foreground/25',
      )}
    >
      <Icon
        // El pago de tarjeta no tiene categoría, pero sí se sabe qué es
        name={
          item.flowType === 'CARD_PAYMENT' ? 'cards' : `category-${iconKey(item.category?.icon)}`
        }
        size={18}
        // Sobre amarillo, el trazo oscuro en los dos temas
        tone={income ? 'ink' : 'foreground'}
      />
    </View>
  );
}
