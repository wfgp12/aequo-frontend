import { currentMonth } from '@/lib/utils/dates';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

type SharedMonth = readonly [month: string, setMonth: (month: string) => void];

const Context = createContext<SharedMonth | null>(null);

/**
 * El mes (YYYY-MM) que comparten el Inicio y Reportes: lo que se elige en uno es lo que ve el otro mientras la app siga
 * abierta. No se guarda; sin sesión activa vuelve al mes actual, para que otra persona no vea el de la anterior.
 */
export function SharedMonthProvider({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const [month, setMonth] = useState(() => currentMonth());

  // Al perder la sesión vuelve al mes actual (se ajusta durante el render, sin un efecto extra)
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (!active) setMonth(currentMonth());
  }

  const value = useMemo<SharedMonth>(() => [month, setMonth], [month]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** El mes compartido; sin proveedor (una pantalla suelta) es un mes propio de la pantalla. */
export function useSharedMonth(): SharedMonth {
  const own = useState(() => currentMonth());
  return useContext(Context) ?? own;
}
