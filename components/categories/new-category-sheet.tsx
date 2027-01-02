import { t } from '@/lib/domain/texts';
import { CategorySheet } from '@/components/categories/category-sheet';
import { IconPicker } from '@/components/categories/icon-picker';
import {
  createCategory,
  type Category,
  type CategoryIconKey,
  type TransactionType,
} from '@/lib/api/categories';
import { parseCategoryName, saveCategoryErrorMessage } from '@/lib/domain/categories';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { useState } from 'react';

type Props = {
  type: TransactionType;
  onClose: () => void;
  variant?: 'sheet' | 'panel';
  /** La categoría que devolvió el backend (puede venir normalizada). */
  onCreated: (category: Category) => void;
};

/** Hoja "Nueva categoría": el tipo lo fija el selector desde el que se abre, se piden el nombre y el ícono. */
export function NewCategorySheet({ type, onClose, onCreated, variant }: Props) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<CategoryIconKey>('TAG');
  const { notice, saving, clearNotice, save } = useSaveSheet<{
    name: string;
    type: TransactionType;
    icon: CategoryIconKey;
  }>({
    parse: () => {
      const parsed = parseCategoryName(name);
      return 'error' in parsed ? parsed : { data: { name: parsed.data.name, type, icon } };
    },
    edit: null,
    // Quien la abrió recibe la categoría y cierra la hoja
    create: async (data, key) => onCreated(await createCategory(data, key)),
    savedText: t('categorySavedToast'),
    errorMessage: saveCategoryErrorMessage,
    onChanged: () => {},
    onClose: () => {},
  });

  return (
    <CategorySheet
      variant={variant}
      title={t('newCategory')}
      type={type}
      name={name}
      onChangeName={(t) => {
        setName(t);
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
    />
  );
}
