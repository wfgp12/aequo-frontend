import { getContributionSettings, getContributionsSummary } from '@/lib/api/contributions';
import { settingsLoadFailure, summaryLoadFailure } from '@/lib/domain/contributions';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { useCallback } from 'react';

/** La configuración de aportes del usuario. */
export const useContributionSettings = () =>
  useRemoteResource('settings', getContributionSettings, settingsLoadFailure);

/** El resumen de un mes; al cambiar de mes no se ven las cifras del anterior y una respuesta tardía no pisa a la última. */
export function useContributionsSummary(month: string) {
  const load = useCallback(() => getContributionsSummary(month), [month]);
  return useRemoteResource(month, load, summaryLoadFailure);
}
