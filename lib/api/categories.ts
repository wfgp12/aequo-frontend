import { authenticatedRequest } from './authenticated';

export type TransactionType = 'INCOME' | 'EXPENSE';

/** Clave de una categoría general del sistema (el nombre `name` queda como respaldo del idioma). */
export type SystemKey =
  'FOOD' | 'TRANSPORT' | 'HOME' | 'HEALTH' | 'SALARY' | 'OTHER_EXPENSES' | 'OTHER_INCOME';

export type Category = {
  id: string;
  name: string;
  type: TransactionType;
  /** true = categoría general de Aequo (no se edita ni se elimina); false = del usuario. */
  isDefault: boolean;
  /** Solo las generales del sistema traen clave; las del usuario, null. */
  systemKey: SystemKey | null;
  /** Cantidad de movimientos del usuario con esta categoría. */
  entries: number;
  /** Movimientos más compras con tarjeta: con esto se ordenan en el registro. */
  usageCount: number;
};

/**
 * POST /categories: crea una categoría personal (nombre de 1 a 40 letras; un 409 si ya existe una con ese nombre).
 * La clave (UUID) identifica la acción del usuario: un reintento la reutiliza y el backend no crea una segunda categoría.
 */
export function createCategory(
  data: { name: string; type: TransactionType },
  idempotencyKey: string,
) {
  return authenticatedRequest<Category>('/categories', {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** PATCH /categories/:id: cambia el nombre de una categoría propia (un 409 si ya existe una con ese nombre). */
export function renameCategory(id: string, name: string) {
  return authenticatedRequest<Category>(`/categories/${id}`, { method: 'PATCH', body: { name } });
}

/** DELETE /categories/:id (204): sus movimientos pasan a la categoría "Otros" del mismo tipo. */
export function deleteCategory(id: string) {
  return authenticatedRequest<void>(`/categories/${id}`, { method: 'DELETE' });
}

/** GET /categories: las generales y las del usuario, con las generales primero y luego por nombre. */
export async function listCategories(type?: TransactionType) {
  const query = type ? `?type=${type}` : '';
  const { items } = await authenticatedRequest<{ items: Category[] }>(`/categories${query}`);
  return items;
}
