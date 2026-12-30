/** Deja solo los dígitos de un texto. */
export function digitsOnly(text: string) {
  return text.replace(/\D/g, '');
}

/** Pesos con separador de miles, como en el diseño ("45.000"). El cálculo viene del backend; aquí solo se presenta. */
export function formatPesos(value: number) {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Con sus centavos, como se ven en un campo de valor: "1.500,75", "45.000,00". */
export function formatCents(value: number) {
  const [pesos, cents] = value.toFixed(2).split('.');
  return `${formatPesos(Number(pesos))},${cents}`;
}

/** Lo que escribió el usuario, en los resúmenes y avisos: "1.500,75", y sin centavos si son cero. */
export const formatAmount = (value: number) => formatCents(value).replace(/,00$/, '');

/** "$ 1.500,75" o "$ 45.000" */
export const exactPesos = (value: number) => `$ ${formatAmount(value)}`;

/** "$ 250.000" o "-$ 250.000": se redondea al peso solo al mostrar y un cero nunca lleva signo. */
export function signedPesos(value: number) {
  const rounded = Math.round(value);
  return `${rounded < 0 ? '-' : ''}$ ${formatPesos(Math.abs(rounded))}`;
}
