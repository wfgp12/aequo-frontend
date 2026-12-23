import { t } from '@/lib/domain/texts';
import { CategorySheet } from '@/components/categories/category-sheet';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { deleteCategory, renameCategory, type Category } from '@/lib/api/categories';
import {
  deleteCategoryNotice,
  parseCategoryName,
  deleteCategoryErrorMessage,
  saveCategoryErrorMessage,
} from '@/lib/domain/categories';
import { isCase } from '@/lib/domain/errors';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { useState } from 'react';

type Props = {
  category: Category;
  onClose: () => void;
  variant?: 'sheet' | 'panel';
  /** Algo cambió en el servidor (se guardó, se eliminó o ya no existe): la lista debe volver a cargarse. */
  onChanged: () => void;
};

/** Hoja "Editar categoría" de una categoría propia: cambia el nombre o la elimina, con confirmación. */
export function EditCategorySheet({ category, onClose, onChanged, variant }: Props) {
  const [name, setName] = useState(category.name);
  const [confirming, setConfirming] = useState(false);

  const { notice, saving, clearNotice, save } = useSaveSheet<{ name: string }>({
    parse: () => parseCategoryName(name),
    edit: {
      changes: (data) => (data.name === category.name ? {} : data),
      submit: (changes) => renameCategory(category.id, changes.name!),
    },
    // Esta hoja solo edita: para crear está "Nueva categoría"
    create: () => Promise.resolve(),
    errorMessage: (e) =>
      isCase(e, 404, 'CATEGORY_NOT_FOUND')
        ? t('categoryDoesNotExist')
        : saveCategoryErrorMessage(e),
    onChanged,
    onClose,
  });

  return (
    <>
      <CategorySheet
        variant={variant}
        title={t('editCategory')}
        type={category.type}
        name={name}
        onChangeName={(text) => {
          setName(text);
          clearNotice();
        }}
        notice={notice}
        saving={saving}
        onSave={() => {
          void save();
        }}
        onClose={onClose}
      >
        <Button
          variant="outline"
          className="mt-3 h-[50px] w-full"
          disabled={saving}
          onPress={() => setConfirming(true)}
        >
          <Text className="font-semibold text-destructive">{t('deleteCategory')}</Text>
        </Button>
      </CategorySheet>

      {confirming ? (
        <DeleteDialog
          title={t('deleteCategoryQuestion')(category.name)}
          detail={deleteCategoryNotice(category.type, category.entries)}
          deleteItem={() => deleteCategory(category.id)}
          errorMessage={deleteCategoryErrorMessage}
          onCancel={() => setConfirming(false)}
          onDeleted={() => {
            onChanged();
            onClose();
          }}
        />
      ) : null}
    </>
  );
}
