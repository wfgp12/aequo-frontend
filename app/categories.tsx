import { t } from '@/lib/domain/texts';
import { EditCategorySheet } from '@/components/categories/edit-category-sheet';
import { NewCategorySheet } from '@/components/categories/new-category-sheet';
import { CategorySections } from '@/components/categories/category-sections';
import { PillSelector } from '@/components/common/pill-selector';
import { ListScreen } from '@/components/cards/list-screen';
import type { Category, TransactionType } from '@/lib/api/categories';
import { useCategories } from '@/lib/hooks/use-categories';
import { useState } from 'react';

const TYPES: { value: TransactionType; label: string }[] = [
  { value: 'EXPENSE', label: t('expensePlural') },
  { value: 'INCOME', label: t('incomePlural') },
];

/**
 * "Mis categorías" (wireframe de Figma, sección 04): ve las categorías propias y las generales por tipo, y crea,
 * renombra o elimina las propias. Tras cada cambio se pide la lista otra vez: el orden y los conteos son del servidor.
 */
export default function Categories() {
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const { loading, data, failure, reload } = useCategories(type);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);

  return (
    <ListScreen
      title={t('myCategories')}
      section="/categories"
      header={<PillSelector options={TYPES} value={type} onSelect={setType} />}
      loadingLabel={t('loadingMyCategories')}
      loading={loading}
      failure={failure}
      onRetry={reload}
      sheet={
        creating ? (
          <NewCategorySheet
            type={type}
            onClose={() => setCreating(false)}
            onCreated={() => {
              setCreating(false);
              reload();
            }}
          />
        ) : editing ? (
          <EditCategorySheet
            category={editing}
            onClose={() => setEditing(null)}
            onChanged={reload}
          />
        ) : null
      }
    >
      <CategorySections
        type={type}
        categories={data ?? []}
        onEdit={setEditing}
        onNew={() => setCreating(true)}
      />
    </ListScreen>
  );
}
