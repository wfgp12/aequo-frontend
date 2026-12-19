import { t } from '@/lib/domain/texts';
import { ListState, ScreenFrame } from '@/components/cards/list-screen';
import { SavingShield } from '@/components/common/saving-shield';
import { ContributionForm } from '@/components/contributions/contribution-form';
import { SummarySection } from '@/components/contributions/summary-section';
import { Text } from '@/components/ui/text';
import { useContributionSettings, useContributionsSummary } from '@/lib/hooks/use-contributions';
import { currentMonth } from '@/lib/utils/dates';
import { useState } from 'react';

/**
 * "Seguridad social" (wireframe 10 de Figma): el interruptor y los porcentajes de salud, pensión y ARL con su base de
 * cotización, y debajo el resumen del mes con lo que se descontó. Todo viene calculado del backend; el mes empieza
 * en el actual y se puede cambiar sin tope.
 */
export default function Contributions() {
  const settings = useContributionSettings();
  const [month, setMonth] = useState(() => currentMonth());
  const summary = useContributionsSummary(month);
  const [saving, setSaving] = useState(false);

  return (
    <ScreenFrame title={t('socialSecurity')} section="/contributions" backDisabled={saving}>
      <Text variant="muted">{t('contributionsIntro')}</Text>

      <ListState
        loadingLabel={t('loadingSettings')}
        loading={settings.loading}
        failure={settings.failure}
        onRetry={settings.reload}
      >
        {settings.data ? (
          <ContributionForm
            settings={settings.data}
            onSaved={summary.reload}
            onSavingChange={setSaving}
          />
        ) : null}
      </ListState>

      <SummarySection month={month} onMonthChange={setMonth} summary={summary} />
      {saving ? <SavingShield /> : null}
    </ScreenFrame>
  );
}
