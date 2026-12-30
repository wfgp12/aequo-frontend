// Anota las propiedades (entre ellas las clases de NativeWind, que no llegan al árbol nativo) de todo lo que la app
// dibuja, envolviendo el runtime de JSX. No es una prueba. Se usa así en el archivo de prueba:
//   jest.mock('react-native-css-interop/jsx-dev-runtime', () =>
//     require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-dev-runtime')));
// (y lo mismo con `jsx-runtime`).

export const drawn: Record<string, any>[] = ((globalThis as any).drawnProps ??= []);

/** El componente que se escribió en cada elemento (NativeWind lo envuelve y `element.type` ya no lo dice). */
export const typeOf: WeakMap<object, unknown> = ((globalThis as any).drawnTypes ??= new WeakMap());

export function spy(real: Record<string, any>) {
  const wrapped: Record<string, any> = { ...real };
  for (const name of ['jsx', 'jsxs', 'jsxDEV']) {
    const fn = real[name];
    if (!fn) continue;
    wrapped[name] = (type: unknown, props: any, ...rest: unknown[]) => {
      if (props) drawn.push(props);
      const element = fn(type, props, ...rest) as object;
      if (element) typeOf.set(element, type);
      return element;
    };
  }
  return wrapped;
}

export const classesOf = (props: Record<string, any> | undefined): string[] =>
  String(props?.className ?? '')
    .split(/\s+/)
    .filter(Boolean);
