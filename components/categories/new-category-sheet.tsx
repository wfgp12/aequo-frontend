import { t } from '@/lib/domain/texts';
import { CategorySheet } from '@/components/categories/category-sheet';
import { createCategory, type Category, type TransactionType } from '@/lib/api/categories';
import { parseCategoryName, saveCategoryErrorMessage } from '@/lib/domain/categories';
import { isKeyReused, isApiStatus } from '@/lib/domain/errors';
import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';

type Props = {
  type: TransactionType;
  onClose: () => void;
  variant?: 'sheet' | 'panel';
  /** La categoría que devolvió el backend (puede venir normalizada). */
  onCreated: (category: Category) => void;
};

/** Hoja "Nueva categoría": el tipo lo fija el selector desde el que se abre, solo se pide el nombre. */
export function NewCategorySheet({ type, onClose, onCreated, variant }: Props) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón
  const inFlight = useRef(false);
  // Clave de la acción en curso: se reutiliza al reintentar y se renueva si cambia el nombre
  const attempt = useRef<{ name: string; key: string } | null>(null);

  async function save() {
    if (inFlight.current) return;
    const parsed = parseCategoryName(name);
    if ('error' in parsed) return setError(parsed.error);
    const cleaned = parsed.data.name;
    if (attempt.current?.name !== cleaned) attempt.current = { name: cleaned, key: randomUUID() };
    inFlight.current = true;
    setError(null);
    setSaving(true);
    try {
      onCreated(await createCategory({ name: cleaned, type }, attempt.current.key));
    } catch (e) {
      if (isKeyReused(e)) attempt.current = null;
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      if (!isApiStatus(e, 401)) setError(saveCategoryErrorMessage(e));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <CategorySheet
      variant={variant}
      title={t('newCategory')}
      type={type}
      name={name}
      onChangeName={(t) => {
        setName(t);
        setError(null);
      }}
      notice={error}
      saving={saving}
      onSave={() => {
        void save();
      }}
      onClose={onClose}
    />
  );
}
