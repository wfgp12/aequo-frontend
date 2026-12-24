import { KeyboardAvoider } from '@/components/common/keyboard-avoider';
import { LoanFlow } from '@/components/register/loan-flow';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

/**
 * Registro de un préstamo recibido (wireframe "Registro — Préstamo recibido", de Figma). Se entra desde
 * "Mis préstamos" y, al terminar, se vuelve a ella.
 */
export default function NewLoan() {
  const router = useRouter();

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/loans');
  }

  return (
    <View className="flex-1 bg-background px-5 pb-6 pt-12">
      <KeyboardAvoider>
        <View className="w-full max-w-[420px] flex-1 self-center">
          <LoanFlow onClose={close} />
        </View>
      </KeyboardAvoider>
    </View>
  );
}
