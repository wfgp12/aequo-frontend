import { FlujoPrestamo } from '@/components/registro/flujo-prestamo';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

/**
 * Registro de un préstamo recibido (wireframe "Registro — Préstamo recibido", de Figma). Se entra desde
 * "Mis préstamos" y, al terminar, se vuelve a ella.
 */
export default function RegistrarPrestamo() {
  const router = useRouter();

  function cerrar() {
    if (router.canGoBack()) router.back();
    else router.replace('/prestamos');
  }

  return (
    <View className="flex-1 bg-background px-5 pb-6 pt-12">
      <View className="w-full max-w-[420px] flex-1 self-center">
        <FlujoPrestamo onCerrar={cerrar} />
      </View>
    </View>
  );
}
