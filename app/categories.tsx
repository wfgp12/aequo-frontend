import { t } from '@/lib/domain/texts';
import { EditCategorySheet } from '@/components/categories/edit-category-sheet';
import { NewCategorySheet } from '@/components/categories/new-category-sheet';
import { CategorySections } from '@/components/categories/category-sections';
import { PillSelector } from '@/components/common/pill-selector';
import { ListScreen } from '@/components/cards/list-screen';
import type { Category, TransactionType } from '@/lib/api/categories';
import { useCategories } from '@/lib/hooks/use-categories';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { isDesktop } from '@/lib/domain/navigation';
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';

const TYPES: { value: TransactionType; label: string }[] = [
  { value: 'EXPENSE', label: t('expensePlural') },
  { value: 'INCOME', label: t('incomePlural') },
];

/**
 * "Mis categorías" (wireframe de Figma, sección 04): ve las categorías propias y las generales por tipo, y crea,
 * renombra o elimina las propias. Tras cada cambio se pide la lista otra vez: el orden y los conteos son del servidor.
 */
export default function Categories() {
  const desktop = isDesktop(useWindowDimensions().width);
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const { loading, data, failure, reload } = useCategories(type);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);

  const openNew = () => {
    setEditing(null);
    setCreating(true);
  };
  const openEdit = (category: Category) => {
    setCreating(false);
    setEditing(category);
  };
  const variant = desktop ? 'panel' : 'sheet';
  const form = creating ? (
    <NewCategorySheet
      type={type}
      variant={variant}
      onClose={() => setCreating(false)}
      onCreated={() => {
        setCreating(false);
        reload();
      }}
    />
  ) : editing ? (
    <EditCategorySheet
      key={editing.id}
      category={editing}
      variant={variant}
      onClose={() => setEditing(null)}
      onChanged={reload}
    />
  ) : null;

  return (
    <ListScreen
      title={t('myCategories')}
      section="/categories"
      header={<PillSelector options={TYPES} value={type} onSelect={setType} />}
      loadingLabel={t('loadingMyCategories')}
      loading={loading}
      failure={failure}
      onRetry={reload}
      wide
      action={
        desktop ? (
          <Button accessibilityLabel={t('newCategory')} onPress={() => openNew()}>
            <Text className="font-semibold">{`+ ${t('newCategory')}`}</Text>
          </Button>
        ) : undefined
      }
      panel={desktop ? form : undefined}
      sheet={desktop ? undefined : form}
    >
      <CategorySections
        type={type}
        categories={data ?? []}
        onEdit={openEdit}
        onNew={openNew}
        showAdd={!desktop}
      />
    </ListScreen>
  );
}
