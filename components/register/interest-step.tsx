import { t } from '@/lib/domain/texts';
import { PercentageField } from '@/components/savings/percentage-field';
import { AmountField } from '@/components/common/amount-field';
import { PillSelector } from '@/components/common/pill-selector';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { InterestType } from '@/lib/api/debts';
import { parseInterest, type InterestInput } from '@/lib/domain/debts';
import { View } from 'react-native';

const OPTIONS: { value: InterestType; label: string }[] = [
  { value: 'NO_INTEREST', label: t('noInterest') },
  { value: 'RATE', label: t('everyMonth') },
  { value: 'FIXED_AMOUNT', label: t('fixedValue') },
];

const FIELD = 'h-11 rounded-lg border border-input bg-background px-3';

type Props = {
  interest: InterestInput;
  onChange: (partial: Partial<InterestInput>) => void;
  onNext: () => void;
  onBack: () => void;
};

function Help({ children }: { children: string }) {
  return (
    <Text variant="muted" className="mt-1 text-xs">
      {children}
    </Text>
  );
}

/** Paso "¿Tiene interés?": sin interés, un porcentaje cada mes o un valor fijo en pesos por toda la deuda. */
export function InterestStep({ interest, onChange, onNext, onBack }: Props) {
  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">{t('hasInterest')}</Text>
      <View className="mt-3 flex-1">
        <PillSelector
          options={OPTIONS}
          value={interest.type}
          onSelect={(type) => onChange({ type })}
        />
        {interest.type === 'RATE' ? (
          <View className="mt-4">
            <PercentageField
              value={interest.percentage}
              onChange={(percentage) => onChange({ percentage })}
              label={t('monthlyPercentage')}
              suffix="%"
              className={FIELD}
            />
            <Help>{t('monthlyExample')}</Help>
          </View>
        ) : null}
        {interest.type === 'FIXED_AMOUNT' ? (
          <View className="mt-4">
            <AmountField
              value={interest.fixed}
              onChange={(fixed) => onChange({ fixed })}
              className={FIELD}
            />
            <Help>{t('fixedHelp')}</Help>
          </View>
        ) : null}
      </View>

      <View className="flex-row gap-3">
        <Button variant="outline" className="h-[50px] flex-1" onPress={onBack}>
          <Text className="font-semibold">{t('back')}</Text>
        </Button>
        <Button
          className="h-[50px] flex-1"
          disabled={parseInterest(interest) === null}
          onPress={onNext}
        >
          <Text className="font-semibold">{t('next')}</Text>
        </Button>
      </View>
    </View>
  );
}
