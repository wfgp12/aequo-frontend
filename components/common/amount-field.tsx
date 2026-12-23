import { t } from '@/lib/domain/texts';
import { formatPesos, digitsOnly } from '@/lib/utils/money';
import { cn } from '@/lib/utils/utils';
import { TextInput } from 'react-native';

// Tope del backend: 999.999.999.999 pesos (12 dígitos)
const MAX_DIGITS = 12;

type Props = {
  /** Monto en pesos, solo dígitos. */
  value: string;
  onChange: (digits: string) => void;
  className?: string;
  autoFocus?: boolean;
  editable?: boolean;
  /** Lo que anuncia el lector de pantalla; por defecto, el monto en pesos. */
  label?: string;
  /** La ayuda cuando está vacío; en un monto opcional va en blanco para no parecer un cero. */
  placeholder?: string;
};

/**
 * Campo de monto en pesos: muestra "$ 45.000" y guarda solo los dígitos (sin ceros a la izquierda, con tope). Un
 * valor que llega como "0" (un cero guardado) se muestra como "$ 0"; vacío muestra la ayuda.
 */
export function AmountField({
  value,
  onChange,
  className,
  autoFocus,
  editable = true,
  label = t('amountInPesos'),
  placeholder = '$ 0',
}: Props) {
  const type = (text: string) => {
    const digits = digitsOnly(text);
    // Teclear otro cero sobre un cero guardado no lo borra
    const keepsZero = value === '0' && /^0+$/.test(digits);
    onChange(keepsZero ? '0' : digits.replace(/^0+/, '').slice(0, MAX_DIGITS));
  };

  return (
    <TextInput
      value={value === '' ? '' : `$ ${formatPesos(Number(value))}`}
      onChangeText={type}
      placeholder={placeholder}
      placeholderTextColor="#757B81"
      keyboardType="number-pad"
      inputMode="numeric"
      autoFocus={autoFocus}
      editable={editable}
      accessibilityLabel={label}
      className={cn('text-foreground outline-none', className)}
    />
  );
}
