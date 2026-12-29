import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { failureMessage, isApiStatus } from '@/lib/domain/errors';
import { t } from '@/lib/domain/texts';
import { devSessionAvailable } from '@/lib/session/dev-session';
import { useSession } from '@/lib/session/session';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

// Lenguaje cotidiano, sin jerga técnica (RNF-04)
function errorMessage(e: unknown) {
  if (isApiStatus(e, 401)) return t('accountNotVerified');
  return failureMessage(e, t('signInFailed'));
}

// Texto solo de desarrollo: un 404 significa que el backend no tiene activada la sesión de prueba
function devErrorMessage(e: unknown) {
  if (isApiStatus(e, 404)) return t('testSessionUnavailable');
  return errorMessage(e);
}

// Medidas del wireframe "Inicio de sesión" de Figma (360×760): logo de 72 px, botón de 50 px de alto y margen de 28 px.
export default function Login() {
  const { signIn, signInWithDevSession } = useSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>, message: (e: unknown) => string) {
    setError(null);
    setLoading(true);
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-7">
      <View className="w-full max-w-[360px] items-center">
        {/* ponytail: cuadrado de reemplazo del logo, igual que en el wireframe; cambiar por el logo final cuando exista */}
        <View className="size-[72px] rounded-2xl bg-secondary" />
        <Text variant="h1" className="mt-4">
          Aequo
        </Text>
        <Text variant="muted" className="mt-4 text-center">
          {t('tagline')}
        </Text>

        <View className="mt-36 w-full">
          <Button
            variant="outline"
            className="h-[50px] w-full"
            onPress={() => {
              void run(signIn, errorMessage);
            }}
            disabled={loading}
            accessibilityLabel={t('continueWithGoogle')}
          >
            {loading ? (
              <ActivityIndicator />
            ) : (
              <>
                {/* ponytail: la "G" reemplaza al icono de Google del wireframe hasta tener el icono oficial */}
                <View
                  aria-hidden
                  className="size-5 items-center justify-center rounded-full bg-muted"
                >
                  <Text className="text-xs font-bold">G</Text>
                </View>
                <Text className="font-semibold">{t('continueWithGoogle')}</Text>
              </>
            )}
          </Button>
          <Text variant="muted" className="mt-4 text-center text-xs">
            {t('dataNotice')}
          </Text>
        </View>

        {/* No está en el wireframe: solo aparece en desarrollo, para revisar pantallas en Expo Go */}
        {devSessionAvailable() ? (
          <Button
            variant="ghost"
            className="mt-6"
            onPress={() => {
              void run(signInWithDevSession, devErrorMessage);
            }}
            disabled={loading}
          >
            <Text>{t('useTestSession')}</Text>
          </Button>
        ) : null}

        {error ? (
          <Text variant="muted" role="alert" className="mt-4 text-center text-destructive">
            {error}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
