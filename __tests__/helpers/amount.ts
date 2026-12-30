// El campo de valor se llena por la derecha y los dos últimos dígitos son los centavos
// (criteria/20-amount-cents.md, issue #165).
import { fireEvent, screen } from '@testing-library/react-native';

/** Lo que se teclea para escribir esos pesos sin centavos: «45000» son las teclas «4500000». */
export const keys = (pesos: string) => (/^\d+$/.test(pesos) ? `${pesos}00` : pesos);

/** Lo que se ve en un campo de valor vacío. */
export const EMPTY_AMOUNT = '$ 0,00';

/** El tope del backend, como se ve. */
export const CAP = '$ 999.999.999.999,00';

/** Escribe el tope y una cifra más, que no entra (CA-RF06-181). */
export async function expectCap(field: () => ReturnType<typeof screen.getByLabelText>) {
  await fireEvent.changeText(field(), '99999999999900');
  expect(field()).toHaveDisplayValue(CAP);
  await fireEvent.changeText(field(), `${CAP}1`);
  expect(field()).toHaveDisplayValue(CAP);
}

type Field = () => ReturnType<typeof screen.getByLabelText>;

/** Tecla a tecla: cada una se agrega a lo que el campo está mostrando. */
export async function typeKeys(field: Field, typed: string) {
  for (const key of typed) await fireEvent.changeText(field(), `${field().props.value}${key}`);
}

/** Borra la última cifra, como con la tecla de borrar. */
export const eraseLast = (field: Field) =>
  fireEvent.changeText(field(), String(field().props.value).slice(0, -1));
