import { Input } from '@/components/ui/input';
import { FeedbackModal } from '@/components/common/feedback';
import { KeyboardAvoider } from '@/components/common/keyboard-avoider';
import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

export const CONFIRMATION_WORD = t('confirmationWord');

type Props = {
  deleting: boolean;
  /** Lo que falló: la pregunta deja su lugar a la ventana de fallo, que lo explica. */
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

// Diálogo "¿Eliminar tu cuenta?" del wireframe de Figma. La eliminación es permanente, así que el botón
// solo se habilita al escribir la palabra exacta. Se monta solo cuando está abierto, y así el campo empieza vacío.
export function DeleteAccountDialog({ deleting, error, onCancel, onConfirm }: Props) {
  const [text, setText] = useState('');
  const enabled = text === CONFIRMATION_WORD && !deleting;

  return (
    <FeedbackModal
      onRequestClose={() => {
        if (!deleting) onCancel();
      }}
    >
      {error ? null : (
        <KeyboardAvoider offset={0}>
          <View className="flex-1 items-center justify-center bg-black/50 px-6">
            <View
              accessibilityViewIsModal
              className="w-full max-w-[312px] rounded-2xl bg-card p-5"
              accessibilityLabel={t('deleteAccountQuestion')}
            >
              <Text className="text-lg font-semibold">{t('deleteAccountQuestion')}</Text>
              <Text variant="muted" className="mt-2">
                {t('deleteAccountDetail')}
              </Text>

              <Text className="mt-4 text-xs font-semibold">{t('typeToConfirm')}</Text>
              <Input
                value={text}
                onChangeText={setText}
                placeholder={CONFIRMATION_WORD}
                accessibilityLabel={t('typeToConfirm')}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!deleting}
                className="mt-2 h-11 rounded-lg border border-input bg-background px-3 text-foreground"
              />

              <View className="mt-4 flex-row gap-3">
                <Button variant="outline" className="flex-1" onPress={onCancel} disabled={deleting}>
                  <Text>{t('cancel')}</Text>
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onPress={onConfirm}
                  disabled={!enabled}
                >
                  {deleting ? <ActivityIndicator /> : <Text>{t('deleteAccount')}</Text>}
                </Button>
              </View>

              <Text variant="muted" className="mt-3 text-xs">
                {t('exactWordNote')}
              </Text>
            </View>
          </View>
        </KeyboardAvoider>
      )}
    </FeedbackModal>
  );
}
