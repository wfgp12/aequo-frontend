import type { ComponentProps } from 'react';
import { TextInput } from 'react-native';

/** El campo de texto de la app: lo que es común a todos los campos se corrige aquí. */
export function Input(props: ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      placeholderTextColor="#757B81"
      // iOS reutiliza la vista de otro campo y el placeholder hereda su altura de línea: queda más abajo que el cursor.
      // Con esta prop se vuelve a calcular (facebook/react-native#59132).
      lineBreakModeIOS="tail"
      {...props}
    />
  );
}
