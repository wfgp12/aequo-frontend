import { TransactionFlow } from '@/components/register/transaction-flow';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

/**
 * Registro guiado en cinco pasos (wireframe "Registrar egreso", de Figma): valor, categoría, método de pago,
 * fecha y nota con resumen. El tipo lo fija el botón con el que se entra (/new-transaction?type=INCOME|EXPENSE).
 */
export default function NewTransaction() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type?: string }>();

  // Sin un tipo válido no se sabe si es ingreso o egreso: se vuelve al inicio en lugar de adivinar
  if (type !== 'INCOME' && type !== 'EXPENSE') return <Redirect href="/" />;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <View className="flex-1 bg-background px-5 pb-6 pt-12">
      <View className="w-full max-w-[420px] flex-1 self-center">
        <TransactionFlow type={type} onClose={close} />
      </View>
    </View>
  );
}
