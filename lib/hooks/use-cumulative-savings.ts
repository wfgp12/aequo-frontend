import { getCumulativeSavings } from '@/lib/api/savings';
import { failureMessage } from '@/lib/domain/errors';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { useCallback } from 'react';

function cumulativeFailure(e: unknown) {
  return {
    message: failureMessage(
      e,
      'No pudimos cargar tu ahorro anotado. Inténtalo de nuevo en unos minutos.',
    ),
    retry: true,
  };
}

/** El ahorro anotado hasta un mes. Al `reload` se siguen viendo las cifras anteriores mientras llegan las nuevas. */
export function useCumulativeSavings(month: string) {
  const load = useCallback(() => getCumulativeSavings(month), [month]);
  return useRemoteResource(month, load, cumulativeFailure);
}
