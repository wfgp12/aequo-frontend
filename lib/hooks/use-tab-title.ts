import { useEffect } from 'react';

/**
 * Título de la pestaña del navegador, «Pantalla · Aequo»; con `''`, solo «Aequo», y sin valor no cambia nada.
 * En Android e iOS no hay `document`.
 */
export function useTabTitle(page?: string) {
  useEffect(() => {
    if (page === undefined || typeof document === 'undefined') return;
    document.title = page ? `${page} · Aequo` : 'Aequo';
  }, [page]);
}
