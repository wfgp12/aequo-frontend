import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';
import { indicatorsLoadFailure } from '@/lib/domain/indicators';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { useCallback } from 'react';

/** Los indicadores de un mes; al cambiar de mes no se ven las cifras del anterior y una respuesta tardía no pisa a la última. */
export function useIndicators(month: string) {
  const load = useCallback(() => getIndicators(month), [month]);
  return useRemoteResource(month, load, indicatorsLoadFailure);
}

/** Lo mismo para un rango de fechas: al cambiar «desde» o «hasta» no se ven las cifras del rango anterior. */
export function useRangeIndicators(from: string, to: string) {
  const load = useCallback(() => getIndicatorsRange(from, to), [from, to]);
  return useRemoteResource(`${from}:${to}`, load, indicatorsLoadFailure);
}
