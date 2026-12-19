import { isDesktop, isInVisibleBar, type SectionPath } from '@/lib/domain/navigation';
import { useWindowDimensions } from 'react-native';

/**
 * La flecha «Volver» se oculta en las pantallas que la barra de navegación visible ya enlaza (D2). `section` es la
 * ruta de la pantalla si es una entrada de la barra; los detalles y formularios no la pasan y conservan la flecha.
 */
export function useShowBack(section?: SectionPath) {
  const { width } = useWindowDimensions();
  return section === undefined || !isInVisibleBar(section, isDesktop(width));
}
