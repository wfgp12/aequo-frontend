import { cloneElement, type ReactElement } from 'react';
import { expoRouterMock, router } from './router-mock';

// `expo-router` simulado para las pantallas de presupuesto: el de router-mock más `Link`, para que dé igual si la
// pantalla navega con `router.push` o con un `Link`. No es una prueba.
export const budgetRouterMock = () => ({
  ...expoRouterMock(),
  Link: ({ children, href }: { children: ReactElement<{ onPress?: () => void }>; href: unknown }) =>
    cloneElement(children, { onPress: () => router.push(href) }),
});
