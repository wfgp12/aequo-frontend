import { t } from '@/lib/domain/texts';
import { LANGUAGE } from '@/lib/utils/language';
import type { SystemKey, TransactionType } from '@/lib/api/categories';
import type { CategorySpending } from '@/lib/api/reports';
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

// El español es el que manda el backend: sirve para reconocer una descripción que quedó guardada con él
const GENERAL_NAMES: Record<SystemKey, { es: string; en: string }> = {
  FOOD: { es: 'Alimentación', en: 'Food' },
  TRANSPORT: { es: 'Transporte', en: 'Transport' },
  HOME: { es: 'Hogar', en: 'Home' },
  HEALTH: { es: 'Salud', en: 'Health' },
  OTHER_EXPENSES: { es: 'Otros egresos', en: 'Other expenses' },
  OTHER_INCOME: { es: 'Otros ingresos', en: 'Other income' },
  SALARY: { es: 'Salario', en: 'Salary' },
};

/**
 * El nombre que se muestra. En inglés las generales se traducen por `systemKey`; las propias, las claves que la app
 * no conoce y todo en español se ven como las manda el backend. Al guardar se envía siempre `name`.
 */
export function categoryName({ name, systemKey }: { name: string; systemKey?: SystemKey | null }) {
  return (LANGUAGE === 'en' && systemKey && GENERAL_NAMES[systemKey]?.en) || name;
}

/** El nombre de un gasto de los reportes, donde `categoryId: null` es lo que no tiene categoría. */
export const spendingName = (
  spending: Pick<CategorySpending, 'categoryId' | 'name' | 'systemKey'>,
) => (spending.categoryId === null ? t('noCategory') : categoryName(spending));

/** Un texto que es exactamente el nombre de una categoría general (la descripción por defecto de una compra). */
export function translatedGeneralName(text: string) {
  const general = Object.values(GENERAL_NAMES).find(({ es }) => es === text);
  return LANGUAGE === 'en' && general ? general.en : text;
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
  changeErrorMessage(e, t('deleteCategoryFailed'));

export const categoriesLoadFailure = (e: unknown) => ({
  message: failureMessage(e, t('categoriesLoadFailed')),
  retry: true,
});

/**
 * Qué pasa con lo anotado al eliminar: pasa a la categoría "Otros" del mismo tipo. Con 0 no se dice "no tiene
 * movimientos" porque el conteo no incluye las compras con tarjeta.
 */
export const deleteCategoryNotice = (type: TransactionType, transactions: number) =>
  t('deleteCategoryNotice')(type, transactions);
