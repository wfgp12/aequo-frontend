import { Input } from '@/components/ui/input';
import { t } from '@/lib/domain/texts';
import { formatCents, digitsOnly } from '@/lib/utils/money';
import { cn } from '@/lib/utils/utils';
import { useState } from 'react';
import type { TextInputProps } from 'react-native';

// Tope del backend: 999.999.999.999 pesos, contado en centavos
const MAX_CENTS = 999_999_999_999_00;

type Props = {
  /** Monto en pesos ("45000", "1500.75"); vacío si no hay nada escrito. */
  value: string;
  onChange: (value: string) => void;
  className?: string;
  style?: TextInputProps['style'];
  autoFocus?: boolean;
  editable?: boolean;
  /** Lo que anuncia el lector de pantalla; por defecto, el monto en pesos. */
  label?: string;
  /** La ayuda cuando está vacío; en un monto opcional va en blanco para no parecer un cero. */
  placeholder?: string;
};

/**
 * Campo de monto en pesos: muestra "$ 45.000,00" y cada cifra entra por la derecha como centavo; el punto y la coma
 * no cuentan. Un valor que llega como "0" (un cero guardado) se muestra como "$ 0,00"; vacío muestra la ayuda.
 */
export function AmountField({
  value,
  onChange,
  className,
  style,
  autoFocus,
  editable = true,
  label = t('amountInPesos'),
  placeholder = '$ 0,00',
}: Props) {
  const [caret, setCaret] = useState<{ start: number; end?: number }>();
  const shown = value === '' ? '' : `$ ${formatCents(Number(value))}`;
  // El cursor vuelve siempre al final para que las cifras entren por la derecha; seleccionar un tramo sí se puede
  const selection =
    caret && caret.start !== caret.end ? undefined : { start: shown.length, end: shown.length };

  const type = (text: string) => {
    const digits = digitsOnly(text);
    const cents = Number(digits);
    // La cifra que haría pasar del tope no entra
    if (cents > MAX_CENTS) return;
    // Teclear ceros sobre un cero guardado no lo borra; borrar uno ("$ 0,0") sí lo vacía
    const zero = value === '0' && digits.length >= 3 ? '0' : '';
    onChange(cents > 0 ? String(cents / 100) : zero);
  };

  return (
    <Input
      value={shown}
      onChangeText={type}
      selection={selection}
      onSelectionChange={(e) => setCaret(e.nativeEvent.selection)}
      placeholder={placeholder}
      keyboardType="number-pad"
      inputMode="numeric"
      autoFocus={autoFocus}
      editable={editable}
      accessibilityLabel={label}
      className={cn('text-foreground outline-none', className)}
      style={style}
    />
  );
}
