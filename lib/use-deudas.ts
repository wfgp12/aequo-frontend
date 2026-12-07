import { consultarDeudas, listarDeudas } from '@/lib/api/deudas';
import { fallosDePrestamos } from '@/lib/deudas';
import { useListaRemota } from '@/lib/use-lista-remota';
import { useRecursoRemoto } from '@/lib/use-recurso-remoto';

/** Las deudas del usuario; con `alEnfocar` se piden de nuevo al volver a la pantalla. */
export const useDeudas = (alEnfocar = false) =>
  useListaRemota(listarDeudas, fallosDePrestamos, alEnfocar);

/** Las deudas con lo que se debe en total (como las dio el backend); se piden de nuevo al volver a la pantalla. */
export const useResumenDeDeudas = () =>
  useRecursoRemoto('', consultarDeudas, fallosDePrestamos, true);
