import { act } from '@testing-library/react-native';
import { useEffect, useState } from 'react';

// `expo-router` simulado para las pruebas del detalle de la tarjeta y de "Mis tarjetas"
// (criteria/05-detalle-de-tarjeta.md, "Convención de las pruebas"): `useRouter` (`back`, `push`),
// `useLocalSearchParams` y `useFocusEffect`, que ejecuta el efecto al montar la pantalla y permite volver a
// dispararlo con `returnOnFocus()` para simular "volver a la pantalla". No son pruebas: Jest solo corre los
// archivos *.test.ts(x). Cada archivo de prueba lo instala con:
//   jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());

export const router = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn() };

export const params: Record<string, string | undefined> = {};

/** Los parámetros de la ruta de la pantalla que se va a mostrar (por ejemplo `{ id, name }`). */
export function setRouteParams(newItem: Record<string, string | undefined>) {
  Object.keys(params).forEach((key) => delete params[key]);
  Object.assign(params, newItem);
}

const screens = new Set<() => void>();

/** Como el de `expo-router`: el efecto corre al montar y cada vez que la pantalla recupera el foco. */
export function useFocusEffectMock(effect: () => void | (() => void)) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const recoverFocus = () => setTime((v) => v + 1);
    screens.add(recoverFocus);
    return () => {
      screens.delete(recoverFocus);
    };
  }, []);
  // Igual que el real: si el efecto cambia en cada render (no está memorizado), se repite en cada render
  useEffect(() => effect(), [effect, time]);
}

/** Las pantallas montadas recuperan el foco (el usuario vuelve a ellas desde otra pantalla). */
export const returnOnFocus = () =>
  act(async () => {
    screens.forEach((recoverFocus) => recoverFocus());
  });

export const expoRouterMock = () => ({
  useRouter: () => router,
  useLocalSearchParams: () => params,
  useFocusEffect: useFocusEffectMock,
  usePathname: () => '/',
});

export function resetRouter() {
  Object.values(router).forEach((f) => f.mockReset());
  setRouteParams({});
}
