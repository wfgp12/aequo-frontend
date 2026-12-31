import { screen, within } from '@testing-library/react-native';
import { classesOf, drawn } from './jsx-spy';

// Ayudas de las pruebas del icono por categoría (criteria/22-category-icons.md). No son pruebas: Jest solo corre los
// archivos *.test.ts(x). Para mirar clases o trazos, el archivo de prueba simula antes el runtime de JSX (jsx-spy).

export const ICON_KEYS = [
  'TAG',
  'FOOD',
  'TRANSPORT',
  'HOME',
  'HEALTH',
  'SALARY',
  'OTHER_EXPENSES',
  'OTHER_INCOME',
  'PET',
  'GIFT',
  'EDUCATION',
  'TRAVEL',
  'CLOTHING',
  'PHONE',
  'LEISURE',
] as const;

/** El ícono es decorativo (oculto al lector de pantalla): hay que pedirlo aunque esté oculto. */
const HIDDEN = { includeHiddenElements: true };

/** El testID del dibujo de una clave. */
export const iconId = (key: string) => `icon-category-${key}`;

/** Los íconos de categoría (y el de tarjetas) que hay dentro de un elemento. */
export const iconsIn = (element: any): string[] =>
  within(element)
    .queryAllByTestId(/^icon-(category-|cards$)/, HIDDEN)
    .map((icon) => icon.props.testID);

/** Los íconos de la fila que tiene ese texto: los del primer contenedor, subiendo desde él, que tenga alguno. */
export function iconsOfRow(text: string): string[] {
  let node: any = screen.getByText(text).parent;
  while (node && iconsIn(node).length === 0) node = node.parent;
  return node ? iconsIn(node) : [];
}

/** El trazo con el que se dibujó por última vez ese ícono, en mayúsculas. */
export const strokeOf = (testID: string) =>
  String(drawn.filter((p) => p.testID === testID && p.stroke).at(-1)?.stroke).toUpperCase();

/** Las clases del círculo (`rounded-full`) que envuelve ese ícono; vacío si no está dentro de ninguno. */
export function circleOf(testID: string): string[] {
  let node: any = screen.getByTestId(testID, HIDDEN).parent;
  while (node) {
    const { children } = node.props;
    const circle = drawn.find(
      (p) => children && p.children === children && classesOf(p).includes('rounded-full'),
    );
    if (circle) return classesOf(circle);
    node = node.parent;
  }
  return [];
}
