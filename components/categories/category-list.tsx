import { pressedState } from '@/lib/utils/a11y';
import { Input } from '@/components/ui/input';
import { categoriesLoadFailure, categoryName } from '@/lib/domain/categories';
import { t } from '@/lib/domain/texts';
import { NewCategorySheet } from '@/components/categories/new-category-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { listCategories, type Category, type TransactionType } from '@/lib/api/categories';
import { cn } from '@/lib/utils/utils';
import { useEffect, useState } from 'react';
import { Pressable } from '@/components/ui/lock';
import { ActivityIndicator, View } from 'react-native';

// Búsqueda sin distinguir mayúsculas ni tildes: "alimentacion" encuentra "Alimentación"
const normalizeText = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

type Props = {
  type: TransactionType;
  /** Id de la categoría elegida, si ya hay una (se resalta). */
  selectedItem?: string | null;
  onSelect: (category: Category) => void;
  /** En el registro, las más usadas primero. */
  byUsage?: boolean;
  /** Se tocó «Reintentar»: quien también pide las categorías puede volver a pedirlas. */
  onRetry?: () => void;
};

/** Selector de categorías: busca, lista las del backend para el tipo (generales y personales) y avisa al tocar una. */
export function CategoryList({ type, selectedItem, onSelect, byUsage, onRetry }: Props) {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let current = true;
    listCategories(type)
      .then((c) => {
        if (current) setCategories(c);
      })
      .catch((e: unknown) => {
        // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
        if (current) setError(categoriesLoadFailure(e).message);
      });
    return () => {
      current = false;
    };
  }, [type, attempt]);

  function retry() {
    setError(null);
    setCategories(null);
    setAttempt((n) => n + 1);
    onRetry?.();
  }

  if (error) {
    return (
      <View className="items-center justify-center gap-4 py-6">
        <Text variant="muted" role="alert" className="text-center">
          {error}
        </Text>
        <Button variant="outline" onPress={retry}>
          <Text>{t('retry')}</Text>
        </Button>
      </View>
    );
  }

  if (categories === null) {
    return (
      <View className="items-center justify-center py-6">
        <ActivityIndicator accessibilityLabel={t('loadingCategories')} />
      </View>
    );
  }

  // `sort` es estable: en empate queda el orden del backend
  const ordered = byUsage
    ? [...categories].sort((a, b) => b.usageCount - a.usageCount)
    : categories;
  const visible = ordered.filter((c) =>
    normalizeText(categoryName(c)).includes(normalizeText(search.trim())),
  );

  return (
    <View>
      <Input
        value={search}
        onChangeText={setSearch}
        placeholder={t('searchCategory')}
        accessibilityLabel={t('searchCategory')}
        className="h-11 rounded-lg bg-muted px-3 text-foreground"
      />
      <View className="mt-3 gap-2">
        {visible.length === 0 ? (
          <Text variant="muted" className="mt-6 text-center">
            {t('noCategoriesFound')}
          </Text>
        ) : (
          visible.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={categoryName(c)}
              {...pressedState(c.id === selectedItem)}
              onPress={() => onSelect(c)}
              className={cn(
                'h-12 flex-row items-center gap-3 rounded-lg border border-border bg-card px-3',
                c.id === selectedItem && 'border-foreground',
              )}
            >
              <View className="size-5 rounded-full bg-muted dark:bg-muted-foreground/25" />
              <Text className="flex-1">{categoryName(c)}</Text>
              {c.isDefault ? null : (
                <Text variant="muted" className="rounded-full bg-muted px-2 py-0.5 text-[10px]">
                  {t('personal')}
                </Text>
              )}
              {c.id === selectedItem ? (
                <View testID="selected-mark">
                  <Icon name="check" size={20} />
                </View>
              ) : null}
            </Pressable>
          ))
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('addCategory')}
        onPress={() => setCreating(true)}
        className="mt-2 h-12 flex-row items-center rounded-lg border border-dashed border-border px-3"
      >
        <Text className="font-semibold">{t('addCategoryButton')}</Text>
      </Pressable>
      {creating ? (
        <NewCategorySheet
          type={type}
          onClose={() => setCreating(false)}
          onCreated={(created) => {
            // La lista local crece sin volver a pedirla al backend
            setCategories((currentItems) => [...(currentItems ?? []), created]);
            setCreating(false);
            onSelect(created);
          }}
        />
      ) : null}
    </View>
  );
}
