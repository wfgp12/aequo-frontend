import { t } from '@/lib/domain/texts';
import { CategorySheet } from '@/components/categories/category-sheet';
import { IconPicker } from '@/components/categories/icon-picker';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  deleteCategory,
  renameCategory,
  type Category,
  type CategoryIconKey,
} from '@/lib/api/categories';
import {
  deleteCategoryNotice,
  iconKey,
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

/** Hoja "Editar categoría" de una categoría propia: cambia el nombre o el ícono, o la elimina, con confirmación. */
export function EditCategorySheet({ category, onClose, onChanged, variant }: Props) {
  const [name, setName] = useState(category.name);
  const [icon, setIcon] = useState(() => iconKey(category.icon));
  const [confirming, setConfirming] = useState(false);

  const { notice, saving, clearNotice, save } = useSaveSheet<{
    name: string;
    icon: CategoryIconKey;
  }>({
    parse: () => {
      const parsed = parseCategoryName(name);
      return 'error' in parsed ? parsed : { data: { name: parsed.data.name, icon } };
    },
    edit: {
      // Solo viaja lo que cambió
      changes: (data) => ({
        ...(data.name === category.name ? {} : { name: data.name }),
        ...(data.icon === iconKey(category.icon) ? {} : { icon: data.icon }),
      }),
      submit: (changes) => renameCategory(category.id, changes),
    },
    // Esta hoja solo edita: para crear está "Nueva categoría"
    create: () => Promise.resolve(),
    savedText: t('categorySavedToast'),
    errorMessage: (e) =>
      isCase(e, 404, 'CATEGORY_NOT_FOUND')
        ? t('categoryDoesNotExist')
        : saveCategoryErrorMessage(e),
    onChanged,
    onClose,
  });

  return (
    <CategorySheet
      variant={variant}
      title={t('editCategory')}
      type={category.type}
      name={name}
      onChangeName={(text) => {
        setName(text);
        clearNotice();
      }}
      picker={
        <IconPicker
          value={icon}
          onChange={(key) => {
            setIcon(key);
            clearNotice();
          }}
        />
      }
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
      {confirming ? (
        <DeleteDialog
          title={t('deleteCategoryQuestion')(category.name)}
          detail={deleteCategoryNotice(category.type, category.entries)}
          deleteItem={() => deleteCategory(category.id)}
          doneText={t('categoryDeletedToast')}
          errorMessage={deleteCategoryErrorMessage}
          onCancel={() => setConfirming(false)}
          onDeleted={() => {
            onChanged();
            onClose();
          }}
        />
      ) : null}
    </CategorySheet>
  );
}
