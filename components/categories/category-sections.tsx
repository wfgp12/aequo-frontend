import { AddButton, ListRow } from '@/components/cards/list-screen';
import { Text } from '@/components/ui/text';
import type { Category, TransactionType } from '@/lib/api/categories';
import { transactionCountText } from '@/lib/domain/categories';
import { View } from 'react-native';

type Props = {
  type: TransactionType;
  categories: Category[];
  /** Solo las propias se pueden tocar. */
  onEdit: (category: Category) => void;
  onNew: () => void;
};

const Title = ({ children }: { children: string }) => (
  <Text variant="muted" role="heading" className="mt-2 text-xs font-semibold">
    {children}
  </Text>
);

/** "TUS CATEGORÍAS" (tocables) y "GENERALES" (de Aequo, solo lectura), en el orden que manda el backend. */
export function CategorySections({ type, categories, onEdit, onNew }: Props) {
  const own = categories.filter((c) => !c.isDefault);

  return (
    <>
      <Title>TUS CATEGORÍAS</Title>
      {own.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          Todavía no tienes categorías propias.
        </Text>
      ) : (
        own.map((c) => (
          <ListRow
            key={c.id}
            title={c.name}
            detail={transactionCountText(c.entries)}
            withArrow
            onPress={() => onEdit(c)}
          />
        ))
      )}
      <AddButton
        text={`+ Nueva categoría de ${type === 'INCOME' ? 'ingreso' : 'egreso'}`}
        onPress={onNew}
      />

      <Title>GENERALES</Title>
      {categories
        .filter((c) => c.isDefault)
        .map((c) => (
          <View
            key={c.id}
            className="min-h-14 justify-center rounded-xl border border-border bg-card px-4 py-2"
          >
            <Text>{c.name}</Text>
          </View>
        ))}
      <Text variant="muted" className="text-center text-xs">
        Las categorías generales son de Aequo y no se pueden editar.
      </Text>
    </>
  );
}
