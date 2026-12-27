import { Input } from '@/components/ui/input';
import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { SummaryBox, type SummaryRow } from '@/components/register/summary-box';
import { Text } from '@/components/ui/text';
import { formatPesos } from '@/lib/utils/money';
import { shortDate } from '@/lib/utils/dates';
import { MAX_DESCRIPTION } from '@/lib/api/transactions';
import type { ReactNode } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

export type FlowSummary = {
  amount: number;
  /** El avance en efectivo no tiene categoría ni método de pago. */
  category?: string;
  method?: string;
  date: string;
};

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
  /** El aviso de posible guardado que va junto a «Guardar». */
  doubt?: ReactNode;
  /** Con false, "Guardar" espera (por ejemplo, a que llegue la cuota recalculada). */
  canSave?: boolean;
  /** Con él, las filas propias del resumen llevan a corregir ese dato. */
  onEdit?: (field: 'amount' | 'category' | 'method' | 'date') => void;
  onBack: () => void;
  onSave: () => void;
};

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
  doubt,
  canSave = true,
  onEdit,
  onBack,
  onSave,
}: Props) {
  const edit = (field: 'amount' | 'category' | 'method' | 'date') =>
    onEdit ? () => onEdit(field) : undefined;

  return (
    <View className="flex-1">
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <Text className="mt-6 text-lg font-semibold">{t('addNoteQuestion')}</Text>
        <Text variant="muted" className="mt-1 text-xs">
          {t('optional')}
        </Text>
        <Input
          value={description}
          onChangeText={(t) => onChange(t.slice(0, MAX_DESCRIPTION))}
          placeholder={example}
          accessibilityLabel={t('note')}
          maxLength={MAX_DESCRIPTION}
          editable={!saving}
          className="mt-2 h-11 rounded-lg border border-input bg-background px-3 text-foreground"
        />

        <View className="mt-4">
          <SummaryBox
            disabled={saving}
            rows={[
              {
                label: t('amount'),
                value: `$ ${formatPesos(summary.amount)}`,
                onPress: edit('amount'),
              },
              ...(summary.category === undefined
                ? []
                : [{ label: t('category'), value: summary.category, onPress: edit('category') }]),
              ...(summary.method === undefined
                ? []
                : [{ label: t('method'), value: summary.method, onPress: edit('method') }]),
              ...details,
              { label: t('date'), value: shortDate(summary.date), onPress: edit('date') },
            ]}
          />
        </View>
        {notices.map((notice) => (
          <Text key={notice} variant="muted" className="mt-2 text-xs">
            {notice}
          </Text>
        ))}
      </ScrollView>

      <View className="mt-3 gap-3">
        {error ? (
          <Text variant="muted" role="alert" className="text-center text-xs text-destructive">
            {error}
          </Text>
        ) : null}
        {doubt}
        <View className="flex-row gap-3">
          <Button variant="outline" className="h-[50px] flex-1" onPress={onBack} disabled={saving}>
            <Text className="font-semibold">{t('back')}</Text>
          </Button>
          <Button className="h-[50px] flex-1" onPress={onSave} disabled={saving || !canSave}>
            {saving ? <ActivityIndicator /> : <Text className="font-semibold">{t('save')}</Text>}
          </Button>
        </View>
      </View>
    </View>
  );
}
