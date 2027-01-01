// El campo de valor se llena por la derecha y los dos últimos dígitos son los centavos
// (criteria/20-amount-cents.md, issue #165). Adentro guarda solo esas cifras; el valor con formato lo anuncia y lo
// dibuja la app (criteria/24-amount-field-flicker.md, issue #180).
import { fireEvent, screen } from '@testing-library/react-native';

/** Lo que se teclea para escribir esos pesos sin centavos: «45000» son las teclas «4500000». */
export const keys = (pesos: string) => (/^\d+$/.test(pesos) ? `${pesos}00` : pesos);

/** Lo que se ve en un campo de valor vacío (su ayuda). */
export const EMPTY_AMOUNT = '$ 0,00';

/** El tope del backend, como se ve. */
export const CAP = '$ 999.999.999.999,00';

type Element = ReturnType<typeof screen.getByLabelText>;
type Field = () => Element;

/** El monto con formato que ese campo muestra y anuncia; '' si está vacío. */
export const shownAmount = (field: Element): string => field.props.accessibilityValue?.text ?? '';

/** Las cifras que guarda por dentro un campo que muestra `shown`: «$ 0,05» guarda «5»; «$ 0,00», «0». */
export const digitsOf = (shown: string) =>
  shown === '' ? '' : String(Number(shown.replace(/\D/g, '')));

/** Ese campo muestra y anuncia `shown`, y por dentro guarda solo sus cifras. */
export function expectAmount(field: Element, shown: string) {
  expect({ anuncia: shownAmount(field), guarda: field.props.value }).toEqual({
    anuncia: shown,
    guarda: digitsOf(shown),
  });
}

/** Lo que guarda por dentro un campo con ese texto: si es un monto, sus cifras; si no, el mismo texto. */
export const storedFor = (text: string) => (text.startsWith('$ ') ? digitsOf(text) : text);

type Drawn = string | { props: Record<string, unknown>; children: Drawn[] | null } | Drawn[] | null;

const textsOf = (node: Drawn): string[] => {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(textsOf);
  return node ? textsOf(node.children) : [];
};

/** Los montos que anuncian los campos de valor que hay bajo `node`. */
const announced = (node: Drawn): string[] => {
  if (!node || typeof node === 'string') return [];
  if (Array.isArray(node)) return node.flatMap(announced);
  const value = node.props.accessibilityValue as { text?: string } | undefined;
  return [...(value?.text === undefined ? [] : [value.text]), ...announced(node.children)];
};

const hiddenFromReader = ({ props }: Exclude<Drawn, string | Drawn[] | null>) =>
  !!props['aria-hidden'] ||
  !!props.accessibilityElementsHidden ||
  props.importantForAccessibility === 'no-hide-descendants';

/**
 * Los textos de la pantalla, en orden, sin el monto que un campo de valor dibuja encima: es el contenido del campo
 * (antes iba dentro de él), oculto para el lector porque el campo ya lo anuncia (CA-RF06-213). Lo demás que esté
 * oculto para el lector sí cuenta.
 */
export function textsWithoutDrawnAmounts(): string[] {
  const tree = screen.toJSON() as Drawn;
  const amounts = announced(tree);
  const visit = (node: Drawn): string[] => {
    if (typeof node === 'string') return [node];
    if (Array.isArray(node)) return node.flatMap(visit);
    if (!node || (hiddenFromReader(node) && amounts.includes(textsOf(node).join('')))) return [];
    return visit(node.children);
  };
  return visit(tree);
}

/** Escribe el tope y una cifra más, que no entra (CA-RF06-181). */
export async function expectCap(field: Field) {
  await fireEvent.changeText(field(), '99999999999900');
  expectAmount(field(), CAP);
  await typeKeys(field, '1');
  expectAmount(field(), CAP);
}

/** Tecla a tecla: cada una se agrega a lo que el campo tiene por dentro. */
export async function typeKeys(field: Field, typed: string) {
  for (const key of typed) await fireEvent.changeText(field(), `${field().props.value}${key}`);
}

/** Borra la última cifra, como con la tecla de borrar. */
export const eraseLast = (field: Field) =>
  fireEvent.changeText(field(), String(field().props.value).slice(0, -1));
