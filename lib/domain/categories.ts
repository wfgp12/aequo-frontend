import { t } from '@/lib/domain/texts';
import { LANGUAGE } from '@/lib/utils/language';
import type { Category, SystemKey, TransactionType } from '@/lib/api/categories';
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

const ENGLISH_NAMES: Record<SystemKey, string> = {
  FOOD: 'Food',
  TRANSPORT: 'Transport',
  HOME: 'Home',
  HEALTH: 'Health',
  OTHER_EXPENSES: 'Other expenses',
  OTHER_INCOME: 'Other income',
  SALARY: 'Salary',
};

/**
 * El nombre que se muestra. En inglés las generales se traducen por `systemKey`; las propias, las claves que la app
 * no conoce y todo en español se ven como las manda el backend. Al guardar se envía siempre `name`.
 */
export function categoryName({ name, systemKey }: Pick<Category, 'name' | 'systemKey'>) {
  return (LANGUAGE === 'en' && systemKey && ENGLISH_NAMES[systemKey]) || name;
}

export function parseCategoryName(name: string): ParseResult<{ name: string }> {
  const cleaned = name.trim();
  if (cleaned === '') return { error: t('categoryNameRequired') };
  if (cleaned.length > MAX_NAME) return { error: t('categoryNameTooLong') };
  return { data: { name: cleaned } };
}

export function saveCategoryErrorMessage(e: unknown) {
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('categoría');
  if (isCase(e, 409, 'CATEGORY_ALREADY_EXISTS')) return t('categoryExists');
  return changeErrorMessage(e, t('saveCategoryFailed'));
}

export const deleteCategoryErrorMessage = (e: unknown) =>
  changeErrorMessage(e, 'No pudimos eliminar la categoría. Inténtalo de nuevo en unos minutos.');

export const categoriesLoadFailure = (e: unknown) => ({
  message: failureMessage(e, t('categoriesLoadFailed')),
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
