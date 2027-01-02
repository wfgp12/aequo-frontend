import { FeedbackHost } from '@/components/common/feedback';
import { KeyboardAvoider } from '@/components/common/keyboard-avoider';
import { TransactionFlow } from '@/components/register/transaction-flow';
import { isDesktop } from '@/lib/domain/navigation';
import { t } from '@/lib/domain/texts';
import { useTabTitle } from '@/lib/hooks/use-tab-title';
import { cn } from '@/lib/utils/utils';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

/**
 * Registro de un movimiento. El tipo lo fija el botón con el que se entra (/new-transaction?type=INCOME|EXPENSE).
 * En móvil es guiado en cinco pasos (wireframe "Registrar egreso", de Figma): valor, categoría, método de pago, fecha y
 * nota con resumen. En escritorio (≥ 768 px) es un solo formulario con todo a la vista (wireframe "Registrar
 * movimiento — Escritorio"). Al cruzar los 768 px lo escrito se conserva; cada vista vuelve a pedir sus listas.
 */
export default function NewTransaction() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type?: string }>();
  const desktop = isDesktop(useWindowDimensions().width);
  // «Registrar otro» empieza un registro nuevo, con su propio estado y su propia clave de idempotencia
  const [round, setRound] = useState(0);

  useTabTitle(t(type === 'INCOME' ? 'addIncome' : 'addExpense'));

  // Sin un tipo válido no se sabe si es ingreso o egreso: se vuelve al inicio en lugar de adivinar
  if (type !== 'INCOME' && type !== 'EXPENSE') return <Redirect href="/" />;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <View className="flex-1 bg-background px-5 pb-6 pt-12">
      <KeyboardAvoider>
        <View
          className={cn('w-full flex-1 self-center', desktop ? 'max-w-[1040px]' : 'max-w-[420px]')}
        >
          {/* Con `key` al cambiar de tipo (replace a la misma ruta) el formulario empieza de cero */}
          <TransactionFlow
            key={`${type}-${round}`}
            type={type}
            desktop={desktop}
            onAgain={() => setRound(round + 1)}
            onClose={close}
          />
        </View>
      </KeyboardAvoider>
      <FeedbackHost />
    </View>
  );
}
