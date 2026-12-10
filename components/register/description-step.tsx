import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { formatPesos } from '@/lib/utils/money';
import { shortDate } from '@/lib/utils/dates';
import { MAX_DESCRIPTION } from '@/lib/api/transactions';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';

export type FlowSummary = {
  amount: number;
  /** El avance en efectivo no tiene categoría ni método de pago. */
  category?: string;
  method?: string;
  date: string;
};

export type SummaryRow = { label: string; value: string };

type Props = {
  description: string;
  onChange: (text: string) => void;
  summary: FlowSummary;
  /** Filas propias de la tarjeta (tarjeta, cuotas, cuota estimada, primer y último pago), antes de la fecha. */
  details?: SummaryRow[];
  /** Notas al pie del resumen. */
  notices?: string[];
  /** Ejemplo del campo de la nota, si el del gasto no sirve. */
  example?: string;
  saving: boolean;
  error: string | null;
  onBack: () => void;
  onSave: () => void;
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between py-1">
      <Text variant="muted" className="text-xs">
        {label}
      </Text>
      <Text className="text-xs font-semibold">{value}</Text>
    </View>
  );
}

/** Paso 5: nota opcional y resumen para revisar todo antes de guardar. */
export function DescriptionStep({
  description,
  onChange,
  summary,
  details = [],
  notices = [],
  example = t('noteExample'),
  saving,
  error,
  onBack,
  onSave,
}: Props) {
  return (
    <View className="flex-1">
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <Text className="mt-6 text-lg font-semibold">{t('addNoteQuestion')}</Text>
        <Text variant="muted" className="mt-1 text-xs">
          {t('optional')}
        </Text>
        <TextInput
          value={description}
          onChangeText={(t) => onChange(t.slice(0, MAX_DESCRIPTION))}
          placeholder={example}
          placeholderTextColor="#757B81"
          accessibilityLabel={t('note')}
          maxLength={MAX_DESCRIPTION}
          editable={!saving}
          className="mt-2 h-11 rounded-lg border border-input bg-background px-3 text-foreground"
        />

        <View className="mt-4 rounded-xl bg-muted p-3">
          <Text className="text-xs font-semibold">{t('summary')}</Text>
          <Row label={t('amount')} value={`$ ${formatPesos(summary.amount)}`} />
          {summary.category === undefined ? null : (
            <Row label={t('category')} value={summary.category} />
          )}
          {summary.method === undefined ? null : <Row label={t('method')} value={summary.method} />}
          {details.map(({ label, value }) => (
            <Row key={label} label={label} value={value} />
          ))}
          <Row label={t('date')} value={shortDate(summary.date)} />
        </View>
        {notices.map((notice) => (
          <Text key={notice} variant="muted" className="mt-2 text-xs">
            {notice}
          </Text>
        ))}
      </ScrollView>

      <View className="mt-3">
        {error ? (
          <Text variant="muted" role="alert" className="mb-3 text-center text-xs text-destructive">
            {error}
          </Text>
        ) : null}
        <View className="flex-row gap-3">
          <Button variant="outline" className="h-[50px] flex-1" onPress={onBack} disabled={saving}>
            <Text className="font-semibold">{t('back')}</Text>
          </Button>
          <Button className="h-[50px] flex-1" onPress={onSave} disabled={saving}>
            {saving ? <ActivityIndicator /> : <Text className="font-semibold">{t('save')}</Text>}
          </Button>
        </View>
      </View>
    </View>
  );
}
