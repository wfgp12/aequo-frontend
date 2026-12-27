import { t } from '@/lib/domain/texts';
import {
  Field,
  FIELD_STYLE,
  FormFooter,
  SwitchField,
  TextField,
} from '@/components/cards/form-sheet';
import { AmountField } from '@/components/common/amount-field';
import { NoteBox } from '@/components/common/note-box';
import { Lock } from '@/components/ui/lock';
import { Text } from '@/components/ui/text';
import type { ContributionSettings } from '@/lib/api/contributions';
import { typedPercentage } from '@/lib/domain/contributions';
import { useContributionForm } from '@/lib/hooks/use-contribution-form';

type Props = {
  /** Lo que trajo el backend al abrir la pantalla. */
  settings: ContributionSettings;
  onSaved: () => void;
  onSavingChange: (saving: boolean) => void;
};

/**
 * El interruptor, los tres porcentajes y la base de cotización. Los campos se pueden escribir con el interruptor
 * apagado: se validan igual, porque el backend los valida aunque no estén activos.
 */
export function ContributionForm({ settings, onSaved, onSavingChange }: Props) {
  const { fields, edit, notice, saving, save } = useContributionForm({
    settings,
    onSaved,
    onSavingChange,
  });
  const percentage = (field: 'health' | 'pension' | 'arl') => (text: string) =>
    edit(field)(typedPercentage(text));

  return (
    <Lock locked={saving}>
      <SwitchField
        label={t('deductAutomatically')}
        value={fields.active}
        onChange={edit('active')}
      />
      <TextField
        label={t('healthPercentage')}
        value={fields.health}
        onChange={percentage('health')}
        placeholder="0"
        keyboardType="decimal-pad"
      />
      <TextField
        label={t('pensionPercentage')}
        value={fields.pension}
        onChange={percentage('pension')}
        placeholder="0"
        keyboardType="decimal-pad"
      />
      <TextField
        label={t('arlPercentage')}
        value={fields.arl}
        onChange={percentage('arl')}
        placeholder={t('arlExample')}
        keyboardType="decimal-pad"
      />
      <Field label={t('contributionBase')}>
        <AmountField
          label={t('contributionBase')}
          value={fields.base}
          onChange={edit('base')}
          className={FIELD_STYLE}
        />
      </Field>
      <NoteBox title={t('howItApplies')}>{t('contributionsHow')}</NoteBox>
      <Text variant="muted" className="mt-4 text-xs">
        {t('retroactiveNote')}
      </Text>
      <FormFooter
        notice={notice?.text ?? null}
        noticeIsNeutral={notice?.isError === false}
        saving={saving}
        saveText={t('saveSettings')}
        onSave={() => void save()}
      />
    </Lock>
  );
}
