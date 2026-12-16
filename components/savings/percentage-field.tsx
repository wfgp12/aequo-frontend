import { t } from '@/lib/domain/texts';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils/utils';
import { TextInput, View } from 'react-native';

/** Deja solo dígitos y un separador decimal (coma o punto, se muestra siempre coma) con hasta 2 decimales. */
export function normalizePercentage(text: string) {
  const [integer, ...rest] = text
    .replace(/\./g, ',')
    .replace(/[^\d,]/g, '')
    .split(',');
  return rest.length ? `${integer},${rest.join('').slice(0, 2)}` : integer;
}

type Props = {
  /** Porcentaje como texto, con coma decimal ("12,5"). */
  value: string;
  onChange: (text: string) => void;
  className?: string;
  /** Lo que anuncia el lector de pantalla y lo que se lee junto al campo, si no es el porcentaje de los ingresos. */
  label?: string;
  suffix?: string;
};

/** Campo de porcentaje, por defecto de los ingresos: "12,5 % de tus ingresos". Solo guarda texto; el número lo arma quien lo envía. */
export function PercentageField({
  value,
  onChange,
  className,
  label = t('incomePercentage'),
  suffix = t('ofYourIncome'),
}: Props) {
  return (
    <View className={cn('flex-row items-center gap-2', className)}>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(normalizePercentage(t))}
        placeholder="0"
        placeholderTextColor="#757B81"
        keyboardType="decimal-pad"
        accessibilityLabel={label}
        className="flex-1 text-foreground outline-none"
      />
      <Text variant="muted">{suffix}</Text>
    </View>
  );
}
