import { KeyboardAvoider } from '@/components/common/keyboard-avoider';
import { CashAdvanceFlow } from '@/components/register/cash-advance-flow';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

/**
 * Avance en efectivo (wireframe "Registro — Avance en efectivo", de Figma): dinero que se saca con una tarjeta y se
 * paga en cuotas. Se entra desde "Mis tarjetas" y, al terminar, se vuelve a ella.
 */
export default function CashAdvance() {
  const router = useRouter();

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/cards');
  }

  return (
    <View className="flex-1 bg-background px-5 pb-6 pt-12">
      <KeyboardAvoider>
        <View className="w-full max-w-[420px] flex-1 self-center">
          <CashAdvanceFlow onClose={close} />
        </View>
      </KeyboardAvoider>
    </View>
  );
}
