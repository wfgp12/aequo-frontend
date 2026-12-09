import '@/global.css';

import { NAV_THEME } from '@/lib/utilidades/theme';
import { SessionProvider, useSession } from '@/lib/sesion/session';
import { PortalHost } from '@rn-primitives/portal';
import { Stack } from 'expo-router';
import { ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { ActivityIndicator, View } from 'react-native';

export { ErrorBoundary } from 'expo-router';

function Navegacion() {
  const { estado } = useSession();

  // Mientras se lee la sesión guardada, un indicador de carga evita mostrar el login por un instante (RNF-02)
  if (estado === 'cargando') {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={estado === 'activa'}>
        <Stack.Screen name="index" />
        <Stack.Screen name="perfil" />
        <Stack.Screen name="categorias" />
        <Stack.Screen name="registrar" options={{ presentation: 'modal' }} />
        <Stack.Screen name="movimientos" />
        <Stack.Screen name="reportes" />
        <Stack.Screen name="meta-de-ahorro" />
        <Stack.Screen name="tarjetas/index" />
        <Stack.Screen name="tarjetas/[id]/index" />
        <Stack.Screen name="tarjetas/[id]/cargos" />
        <Stack.Screen name="avance-en-efectivo" />
        <Stack.Screen name="prestamos/index" />
        <Stack.Screen name="prestamos/[id]" />
        <Stack.Screen name="registrar-prestamo" />
      </Stack.Protected>
      {/* Solo desarrollo: revisión visual de las gráficas, sin sesión (paquete 3.2.1) */}
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="dev-graficas" />
      </Stack.Protected>
      <Stack.Protected guard={estado === 'sin-sesion'}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const { colorScheme } = useColorScheme();

  return (
    <ThemeProvider value={NAV_THEME[colorScheme ?? 'light']}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <SessionProvider>
        <Navegacion />
      </SessionProvider>
      <PortalHost />
    </ThemeProvider>
  );
}
