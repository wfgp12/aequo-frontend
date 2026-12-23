import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { ActivityIndicator, View } from 'react-native';

type Props = {
  /** El aviso de lo que falló al guardar, sobre los botones. */
  error: string | null;
  saving: boolean;
  canSave: boolean;
  onSave: () => void;
  onCancel: () => void;
};

/** "Guardar" y "Cancelar" del formulario de escritorio, con el aviso de error encima. */
export function FormActions({ error, saving, canSave, onSave, onCancel }: Props) {
  return (
    <View className="gap-3">
      {error ? (
        <Text variant="muted" role="alert" className="text-center text-xs text-destructive">
          {error}
        </Text>
      ) : null}
      <View className="flex-row gap-3">
        <Button
          className="h-[50px] flex-1"
          accessibilityLabel={t('save')}
          disabled={!canSave}
          accessibilityState={{ busy: saving }}
          onPress={onSave}
        >
          {saving ? <ActivityIndicator /> : <Text className="font-semibold">{t('save')}</Text>}
        </Button>
        <Button variant="outline" className="h-[50px] flex-1" disabled={saving} onPress={onCancel}>
          <Text className="font-semibold">{t('cancel')}</Text>
        </Button>
      </View>
    </View>
  );
}
