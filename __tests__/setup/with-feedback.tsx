import type { ComponentType, ReactNode } from 'react';

type Options = { wrapper?: ComponentType<{ children: ReactNode }> } | undefined;

/** Suma `FeedbackProvider` por fuera de lo que cada prueba pinte. */
export function withFeedback(options: Options) {
  const Provider: ComponentType<{ children: ReactNode }> =
    require('@/components/common/feedback').FeedbackProvider;
  const Outer = options?.wrapper;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider>{Outer ? <Outer>{children}</Outer> : children}</Provider>
  );
  return { ...options, wrapper };
}
