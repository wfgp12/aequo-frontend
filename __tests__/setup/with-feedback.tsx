import type { ComponentType, ReactNode } from 'react';

type Options = { wrapper?: ComponentType<{ children: ReactNode }> } | undefined;

/**
 * Suma `FeedbackProvider` por fuera de lo que cada prueba pinte. Mientras el módulo no exista, las opciones quedan
 * como venían: solo fallan las pruebas que esperan un aviso o una ventana.
 *
 * Cuando exista el módulo, el `try/catch` se quita: si falla al cargar, que falle la prueba.
 */
export function withFeedback(options: Options) {
  let Provider: ComponentType<{ children: ReactNode }>;
  try {
    Provider = require('@/components/common/feedback').FeedbackProvider;
  } catch {
    return options;
  }
  const Outer = options?.wrapper;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider>{Outer ? <Outer>{children}</Outer> : children}</Provider>
  );
  return { ...options, wrapper };
}
