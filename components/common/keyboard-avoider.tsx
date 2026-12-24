import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

/**
 * En iOS el teclado tapa lo que queda abajo (el numérico, además, no tiene tecla para cerrarlo): esto sube el contenido
 * para que el botón de avanzar o guardar quede a la vista. En Android y web el sistema ya lo resuelve.
 */
export function KeyboardAvoider({
  children,
  // ponytail: margen fijo por lo que las pantallas en hoja de iOS bajan desde arriba; en un modal completo es 0
  offset = 48,
}: {
  children: ReactNode;
  offset?: number;
}) {
  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={offset}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
