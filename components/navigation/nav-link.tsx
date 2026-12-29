import { Link, usePathname, type Href } from 'expo-router';
import { cloneElement, type ReactElement } from 'react';
import type { PressableProps } from 'react-native';

type LinkedProps = {
  children: ReactElement<PressableProps>;
  onClick?: PressableProps['onPress'];
  onPress?: PressableProps['onPress'];
};

/**
 * En la web `Link` entrega su manejador como `onClick`, pero `Pressable` lo reemplaza por el suyo y el
 * navegador recargaría toda la app: se le pasa como `onPress`, que sí se llama con el clic.
 */
function PressFromClick({ children, onClick, onPress, ...link }: LinkedProps) {
  return cloneElement(children, { ...link, onPress: onClick ?? onPress });
}

type Props = {
  href: Href;
  replace?: boolean;
  onPress?: () => void;
  children: ReactElement<PressableProps>;
};

/**
 * Enlace de navegación que, estando ya en su destino, no vuelve a abrirlo.
 * No se usa `preventDefault` en `Link`: Expo Router no lo respeta con los eventos sintéticos.
 */
export function NavLink({ href, replace, onPress, children }: Props) {
  const pathname = usePathname();
  if (pathname === href) return cloneElement(children, { role: 'link', onPress });
  return (
    <Link href={href} replace={replace} onPress={onPress} asChild>
      <PressFromClick>{children}</PressFromClick>
    </Link>
  );
}
