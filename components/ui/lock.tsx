import { cn } from '@/lib/utils/utils';
import { createContext, useContext, useEffect, type ComponentProps, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable as NativePressable } from 'react-native';

// Mientras algo se guarda no se puede tocar ni cambiar nada: los controles de la app leen este bloqueo (CA-RF06-162)
const LockContext = createContext(false);
const ReportContext = createContext<((locked: boolean) => void) | null>(null);

export const useLocked = () => useContext(LockContext);

/** Para que lo de al lado de un panel sepa que el panel está guardando y se bloquee con él (CA-RF06-163). */
export const LockReport = ReportContext.Provider;

/** Con `locked`, deshabilita todo lo que contiene y detiene el «atrás» de Android. */
export function Lock({ locked, children }: { locked: boolean; children: ReactNode }) {
  const outer = useLocked();
  const report = useContext(ReportContext);

  useEffect(() => {
    if (!locked || !report) return;
    report(true);
    return () => report(false);
  }, [locked, report]);

  useEffect(() => {
    if (!locked || Platform.OS === 'web') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [locked]);

  return <LockContext.Provider value={outer || locked}>{children}</LockContext.Provider>;
}

/** El `Pressable` de la app: dentro de un bloqueo queda deshabilitado y se ve así. */
export function Pressable({
  disabled,
  className,
  ...props
}: ComponentProps<typeof NativePressable>) {
  const locked = useLocked();
  return (
    <NativePressable
      {...props}
      disabled={locked || disabled}
      className={cn(locked && 'opacity-50', className)}
    />
  );
}
