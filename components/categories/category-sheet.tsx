import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { TransactionType } from '@/lib/api/categories';
import type { ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, TextInput, View } from 'react-native';

type Props = {
  title: string;
  /** Se muestra, pero no se puede cambiar. */
  type: TransactionType;
  name: string;
  onChangeName: (name: string) => void;
  notice: string | null;
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
  /** Botones que van después de "Guardar" (solo al editar). */
  children?: ReactNode;
};

/** La hoja de una categoría (nueva o existente): ✕, tipo fijo, nombre, aviso y "Guardar". */
export function CategorySheet({
  title,
  type,
  name,
  onChangeName,
  notice,
  saving,
  onSave,
  onClose,
  children,
}: Props) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/50">
        <View
          accessibilityViewIsModal
          className="w-full max-w-[420px] self-center rounded-t-3xl bg-background px-5 pb-6 pt-4"
        >
          <View className="flex-row items-center justify-between">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              onPress={onClose}
              hitSlop={12}
            >
              <Text className="text-xl">✕</Text>
            </Pressable>
            <Text className="text-lg font-semibold">{title}</Text>
            <View className="w-5" />
          </View>

          <Text variant="muted" className="mb-1 mt-4 text-xs font-semibold">
            Tipo
          </Text>
          <Text className="h-12 rounded-lg bg-muted px-3 py-3">
            {type === 'INCOME' ? 'Ingreso' : 'Egreso'}
          </Text>

          <Text variant="muted" className="mb-1 mt-4 text-xs font-semibold">
            Nombre
          </Text>
          <TextInput
            value={name}
            onChangeText={onChangeName}
            placeholder="Ej. Mascotas"
            placeholderTextColor="#757B81"
            accessibilityLabel="Nombre"
            className="h-12 rounded-lg border border-border bg-card px-3 text-foreground"
          />

          {notice ? (
            <Text
              variant="muted"
              role="alert"
              className="mt-4 text-center text-xs text-destructive"
            >
              {notice}
            </Text>
          ) : null}

          <Button className="mt-4 h-[50px] w-full" disabled={saving} onPress={onSave}>
            {saving ? <ActivityIndicator /> : <Text className="font-semibold">Guardar</Text>}
          </Button>
          {children}
        </View>
      </View>
    </Modal>
  );
}
