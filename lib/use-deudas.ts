import { listarDeudas } from '@/lib/api/deudas';
import { fallosDePrestamos } from '@/lib/deudas';
import { useListaRemota } from '@/lib/use-lista-remota';

/** Las deudas del usuario; con `alEnfocar` se piden de nuevo al volver a la pantalla. */
export const useDeudas = (alEnfocar = false) =>
  useListaRemota(listarDeudas, fallosDePrestamos, alEnfocar);
