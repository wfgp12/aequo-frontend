// react-native-web no traduce `accessibilityState`: cada estado se declara además con su atributo web
// (CA-RNF06-12 a 17). `aria-pressed` es el de un botón que se queda elegido; Android e iOS usan `selected`.
export const pressedState = (on: boolean) => ({
  accessibilityState: { selected: on },
  'aria-pressed': on,
});
