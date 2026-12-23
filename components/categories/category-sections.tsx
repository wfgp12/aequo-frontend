import { t } from '@/lib/domain/texts';
import { AddButton, ListRow } from '@/components/cards/list-screen';
import { Text } from '@/components/ui/text';
import type { Category, TransactionType } from '@/lib/api/categories';
import { categoryName } from '@/lib/domain/categories';
import { View } from 'react-native';

type Props = {
  type: TransactionType;
  categories: Category[];
  /** Solo las propias se pueden tocar. */
  onEdit: (category: Category) => void;
  onNew: () => void;
  /** En escritorio el botón de la cabecera reemplaza al botón punteado del final de la lista. */
  showAdd?: boolean;
};

const Title = ({ children }: { children: string }) => (
  <Text variant="muted" role="heading" className="mt-2 text-xs font-semibold">
    {children}
  </Text>
);

/** "TUS CATEGORÍAS" (tocables) y "GENERALES" (de Aequo, solo lectura), en el orden que manda el backend. */
export function CategorySections({ type, categories, onEdit, onNew, showAdd = true }: Props) {
  const own = categories.filter((c) => !c.isDefault);

  return (
    <>
      <Title>{t('ownSection')}</Title>
      {own.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          {t('noOwnCategories')}
        </Text>
      ) : (
        own.map((c) => (
          <ListRow
            key={c.id}
            title={c.name}
            detail={t('transactionCount')(c.entries)}
            withArrow
            onPress={() => onEdit(c)}
          />
        ))
      )}
      {showAdd ? (
        <AddButton
          text={t(type === 'INCOME' ? 'newIncomeCategory' : 'newExpenseCategory')}
          onPress={onNew}
        />
      ) : null}

      <Title>{t('generalSection')}</Title>
      {categories
        .filter((c) => c.isDefault)
        .map((c) => (
          <View
            key={c.id}
            className="min-h-14 justify-center rounded-xl border border-border bg-card px-4 py-2"
          >
            <Text>{categoryName(c)}</Text>
          </View>
        ))}
      <Text variant="muted" className="text-center text-xs">
        {t('generalNote')}
      </Text>
    </>
  );
}
