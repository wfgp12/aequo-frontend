import { t } from '@/lib/domain/texts';
import { ListState } from '@/components/cards/list-screen';
import { MonthSelector } from '@/components/common/month-selector';
import { Text } from '@/components/ui/text';
import type { ContributionsSummary } from '@/lib/api/contributions';
import { fallsShort } from '@/lib/domain/contributions';
import type { LoadFailure } from '@/lib/hooks/use-remote-resource';
import { signedPesos } from '@/lib/utils/money';
import { View } from 'react-native';

type Props = {
  month: string;
  onMonthChange: (month: string) => void;
  /** El resumen de ese mes, tal como lo pide `useContributionsSummary`. */
  summary: {
    data: ContributionsSummary | null;
    loading: boolean;
    failure: LoadFailure | null;
    reload: () => void;
  };
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-11 flex-row items-center justify-between gap-3">
      <Text>{label}</Text>
      <Text className="font-semibold">{value}</Text>
    </View>
  );
}

/**
 * Lo que se descontó de un mes: las cifras son las del backend (la app no suma ni resta) y solo se redondean al peso
 * al mostrarlas. El selector de mes no tiene tope, como el de Presupuesto.
 */
export function SummarySection({ month, onMonthChange, summary }: Props) {
  const { data } = summary;

  return (
    <View className="mt-6 gap-2">
      <MonthSelector month={month} onChange={onMonthChange} />
      <ListState
        loadingLabel={t('loadingSummary')}
        loading={summary.loading}
        failure={summary.failure}
        onRetry={summary.reload}
      >
        {data ? (
          <>
            <View className="rounded-xl border border-border bg-card px-4">
              <Row label={t('ownIncome')} value={signedPesos(data.ownIncome)} />
              <Row label={t('health')} value={signedPesos(data.health)} />
              <Row label={t('pension')} value={signedPesos(data.pension)} />
              <Row label={t('arl')} value={signedPesos(data.arl)} />
              <Row label={t('totalDeducted')} value={signedPesos(data.deducted)} />
              <Row label={t('netIncome')} value={signedPesos(data.netOwnIncome)} />
            </View>
            {data.active ? null : <Text variant="muted">{t('deductionsOff')}</Text>}
            {fallsShort(data) ? <Text variant="muted">{t('incomeTooLow')}</Text> : null}
          </>
        ) : null}
      </ListState>
    </View>
  );
}
