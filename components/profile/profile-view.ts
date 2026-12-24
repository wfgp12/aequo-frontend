import type { User } from '@/lib/api/auth';
import type { ReactNode } from 'react';

/** Lo que la pantalla de perfil le pasa a cada diseño (móvil o escritorio): la lógica queda en la pantalla. */
export type ProfileViewProps = {
  user: User | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSignOut: () => void;
  /** Abre el diálogo de confirmar la eliminación de la cuenta. */
  onDelete: () => void;
  /** El diálogo de eliminar la cuenta, si está abierto: siempre es una ventana modal. */
  dialog: ReactNode;
  /** Entró con el usuario de prueba: sin Google y sin eliminar la cuenta. */
  testSession?: boolean;
};
