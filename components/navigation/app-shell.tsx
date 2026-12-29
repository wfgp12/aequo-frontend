import { BottomBar } from '@/components/navigation/bottom-bar';
import { Sidebar } from '@/components/navigation/sidebar';
import { isDesktop, isKnownRoute, showBottomBar } from '@/lib/domain/navigation';
import { cn } from '@/lib/utils/utils';
import { usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

/**
 * Envoltorio de las pantallas: la barra lateral en escritorio o la inferior en móvil, nunca las dos montadas (D8).
 * Solo con sesión activa y en las rutas de la app (no en el login ni en la pantalla de ruta inexistente). Las pantallas
 * quedan siempre en la misma posición del árbol, así que cambiar el ancho de la ventana no las vuelve a montar.
 */
export function AppShell({ active, children }: { active: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const desktop = isDesktop(width);
  const withNavigation = active && isKnownRoute(pathname);

  return (
    <View className={cn('flex-1 bg-background', desktop && 'flex-row')}>
      {withNavigation && desktop ? <Sidebar /> : null}
      <View role="main" className="flex-1">
        {children}
      </View>
      {withNavigation && !desktop && showBottomBar(pathname) ? <BottomBar /> : null}
    </View>
  );
}
