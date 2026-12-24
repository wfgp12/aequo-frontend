import { Link, usePathname, type Href } from 'expo-router';
import { cloneElement, type ReactElement } from 'react';
import type { PressableProps } from 'react-native';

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
      {children}
    </Link>
  );
}
