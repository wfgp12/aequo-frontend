import { listCategories, type TransactionType } from '@/lib/api/categories';
import { categoriesLoadFailure } from '@/lib/domain/categories';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { useCallback } from 'react';

/** Las categorías de un tipo, en el orden del backend; al cambiar de tipo no se ven las del anterior. */
export function useCategories(type: TransactionType) {
  const load = useCallback(() => listCategories(type), [type]);
  return useRemoteResource(type, load, categoriesLoadFailure);
}
