/** Deja solo los dígitos de un texto: el monto se captura en pesos enteros. */
export function digitsOnly(text: string) {
  return text.replace(/\D/g, '');
}

/** Pesos con separador de miles, como en el diseño ("45.000"). El cálculo viene del backend; aquí solo se presenta. */
export function formatPesos(value: number) {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** "$ 250.000" o "-$ 250.000": se redondea al peso solo al mostrar y un cero nunca lleva signo. */
export function signedPesos(value: number) {
  const rounded = Math.round(value);
  return `${rounded < 0 ? '-' : ''}$ ${formatPesos(Math.abs(rounded))}`;
}
