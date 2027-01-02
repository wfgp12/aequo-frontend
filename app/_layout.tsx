import '@/global.css';

import { useRecurringGeneration } from '@/lib/hooks/use-recurring-generation';
import { SharedMonthProvider } from '@/lib/hooks/use-shared-month';
import { FeedbackProvider } from '@/components/common/feedback';
import { AppShell } from '@/components/navigation/app-shell';
import { Text } from '@/components/ui/text';
import { pageTitle } from '@/lib/domain/navigation';
import { useTabTitle } from '@/lib/hooks/use-tab-title';
import { LANGUAGE } from '@/lib/utils/language';
import { NAV_THEME } from '@/lib/utils/theme';
import { SessionProvider, useSession } from '@/lib/session/session';
import { PortalHost } from '@rn-primitives/portal';
import { Stack, usePathname } from 'expo-router';
import { ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { ActivityIndicator, View } from 'react-native';

export { ErrorBoundary } from 'expo-router';

// La web declara su idioma (lector de pantalla, traductor del navegador); en Android e iOS no hay `document`
if (typeof document !== 'undefined') document.documentElement.lang = LANGUAGE;

function Navigation() {
  const { status } = useSession();
  // Los ingresos recurrentes los agrega la app: el servidor no tiene tareas programadas (RF-44)
  useRecurringGeneration(status === 'active');

  const pathname = usePathname();
  useTabTitle(status === 'loading' ? '' : pageTitle(pathname));

  // Mientras se lee la sesión guardada se evita mostrar el login por un instante. La marca va en el HTML
  // exportado, así se pinta antes de que termine de bajar el JavaScript (RNF-02)
  if (status === 'loading') {
    return (
      <View role="main" className="flex-1 items-center justify-center gap-4 bg-background">
        <Text variant="h1">Aequo</Text>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <SharedMonthProvider active={status === 'active'}>
      <AppShell active={status === 'active'}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={status === 'active'}>
            <Stack.Screen name="index" />
            <Stack.Screen name="profile" />
            <Stack.Screen name="categories" />
            {/* Sin deslizar para cerrar (iOS): se saldría sin el aviso de datos sin guardar */}
            <Stack.Screen
              name="new-transaction"
              options={{ presentation: 'modal', gestureEnabled: false }}
            />
            <Stack.Screen name="transactions" />
            <Stack.Screen name="reports" />
            <Stack.Screen name="savings-goal" />
            <Stack.Screen name="cards/index" />
            <Stack.Screen name="cards/[id]/index" />
            <Stack.Screen name="cards/[id]/charges" />
            <Stack.Screen name="cards/[id]/purchases" />
            <Stack.Screen name="cash-advance" options={{ gestureEnabled: false }} />
            <Stack.Screen name="loans/index" />
            <Stack.Screen name="loans/[id]" />
            <Stack.Screen name="new-loan" options={{ gestureEnabled: false }} />
            <Stack.Screen name="budget" />
            <Stack.Screen name="budget-limits" />
            <Stack.Screen name="recurring-incomes" />
            <Stack.Screen name="contributions" />
          </Stack.Protected>
          <Stack.Protected guard={status === 'signed-out'}>
            <Stack.Screen name="login" />
          </Stack.Protected>
        </Stack>
      </AppShell>
    </SharedMonthProvider>
  );
}

export default function RootLayout() {
  const { colorScheme } = useColorScheme();

  return (
    <ThemeProvider value={NAV_THEME[colorScheme ?? 'light']}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <SessionProvider>
        <FeedbackProvider>
          <Navigation />
        </FeedbackProvider>
      </SessionProvider>
      <PortalHost />
    </ThemeProvider>
  );
}
