import { forgetGeneration, generateInBackground } from '@/lib/session/recurring-generation';
import { useEffect } from 'react';
import { AppState } from 'react-native';

/** Con sesión activa pide agregar los ingresos recurrentes al abrir la app y al volver a primer plano. */
export function useRecurringGeneration(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return;
    generateInBackground(true);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') generateInBackground();
    });
    return () => {
      subscription.remove();
      forgetGeneration();
    };
  }, [signedIn]);
}
