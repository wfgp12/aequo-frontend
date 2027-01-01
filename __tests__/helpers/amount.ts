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
