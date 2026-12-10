import type { TransactionType } from '@/lib/api/categories';
import {
  isCase,
  changeErrorMessage,
  failureMessage,
  inProgressText,
  hasCode,
} from '@/lib/domain/errors';
import type { ParseResult } from '@/lib/hooks/use-save-sheet';

// Reglas de presentación de las categorías: qué se valida antes de llamar al backend y cómo se le explica cada
// cosa al usuario en lenguaje cotidiano (RNF-04).

const MAX_NAME = 40;

export function parseCategoryName(name: string): ParseResult<{ name: string }> {
  const cleaned = name.trim();
  if (cleaned === '') return { error: 'Escribe un nombre para la categoría.' };
  if (cleaned.length > MAX_NAME) return { error: 'El nombre puede tener hasta 40 letras.' };
  return { data: { name: cleaned } };
}

export function saveCategoryErrorMessage(e: unknown) {
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('categoría');
  if (isCase(e, 409, 'CATEGORY_ALREADY_EXISTS'))
    return 'Ya existe una categoría con ese nombre. Prueba con otro.';
  return changeErrorMessage(
    e,
    'No pudimos guardar la categoría. Revisa el nombre e inténtalo de nuevo.',
  );
}

export const deleteCategoryErrorMessage = (e: unknown) =>
  changeErrorMessage(e, 'No pudimos eliminar la categoría. Inténtalo de nuevo en unos minutos.');

export const categoriesLoadFailure = (e: unknown) => ({
  message: failureMessage(
    e,
    'No pudimos cargar tus categorías. Inténtalo de nuevo en unos minutos.',
  ),
  retry: true,
});

export const transactionCountText = (count: number) =>
  `${count} ${count === 1 ? 'movimiento' : 'movimientos'}`;

/**
 * Qué pasa con lo anotado al eliminar: pasa a la categoría "Otros" del mismo tipo. Con 0 no se dice "no tiene
 * movimientos" porque el conteo no incluye las compras con tarjeta.
 */
export function deleteCategoryNotice(type: TransactionType, transactions: number) {
  const destination = `a la categoría "Otros ${type === 'INCOME' ? 'ingresos' : 'egresos'}".`;
  if (transactions === 0)
    return `Lo que hayas anotado con esta categoría no se borra: pasará ${destination}`;
  if (transactions === 1) return `Su movimiento no se borra: pasará ${destination}`;
  return `Sus ${transactions} movimientos no se borran: pasarán ${destination}`;
}
