import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { FeedbackModal } from '@/components/common/feedback';
import { SlideUp } from '@/components/common/slide-up';
import { KeyboardAvoider } from '@/components/common/keyboard-avoider';
import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { TransactionType } from '@/lib/api/categories';
import type { ReactNode } from 'react';
import { Lock, Pressable } from '@/components/ui/lock';
import { ActivityIndicator, ScrollView, View } from 'react-native';

type Props = {
  title: string;
  /** Se muestra, pero no se puede cambiar. */
  type: TransactionType;
  name: string;
  onChangeName: (name: string) => void;
  /** El selector de ícono, entre el nombre y el aviso. */
  picker?: ReactNode;
  notice: string | null;
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
  /** Botones que van después de "Guardar" (solo al editar). */
  children?: ReactNode;
  /** `sheet` es la hoja modal del móvil; `panel` es el panel lateral de escritorio. */
  variant?: 'sheet' | 'panel';
};

/** La hoja de una categoría (nueva o existente): ✕, tipo fijo, nombre, aviso y "Guardar". */
export function CategorySheet({
  title,
  type,
  name,
  onChangeName,
  picker,
  notice,
  saving,
  onSave,
  onClose,
  children,
  variant = 'sheet',
}: Props) {
  const close = () => {
    if (!saving) onClose();
  };
  const content = (
    <>
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('close')}
          onPress={onClose}
          className="min-h-11 min-w-11 items-center justify-center"
        >
          <Icon name="close" size={20} />
        </Pressable>
        <Text className="text-lg font-semibold">{title}</Text>
        <View className="w-11" />
      </View>

      <Text variant="muted" className="mb-1 mt-4 text-xs font-semibold">
        {t('type')}
      </Text>
      <Text className="h-12 rounded-lg bg-muted px-3 py-3">
        {type === 'INCOME' ? t('income') : t('expense')}
      </Text>

      <Text variant="muted" className="mb-1 mt-4 text-xs font-semibold">
        {t('name')}
      </Text>
      <Input
        value={name}
        onChangeText={onChangeName}
        placeholder={t('categoryExample')}
        accessibilityLabel={t('name')}
        className="h-12 rounded-lg border border-border bg-card px-3 text-foreground"
      />

      {picker}

      {notice ? (
        <Text variant="muted" role="alert" className="mt-4 text-center text-xs text-destructive">
          {notice}
        </Text>
      ) : null}

      <Button className="mt-4 h-[50px] w-full" disabled={saving} onPress={onSave}>
        {saving ? <ActivityIndicator /> : <Text className="font-semibold">{t('save')}</Text>}
      </Button>
      {children}
    </>
  );

  if (variant === 'panel') {
    return (
      <Lock locked={saving}>
        <View className="rounded-xl border border-border bg-card px-5 pb-6 pt-4">{content}</View>
      </Lock>
    );
  }
  return (
    <Lock locked={saving}>
      <FeedbackModal onRequestClose={close}>
        <KeyboardAvoider offset={0}>
          <View className="flex-1 justify-end bg-black/50">
            <SlideUp onClose={close}>
              <View
                accessibilityViewIsModal
                className="w-full max-w-[420px] shrink self-center rounded-t-3xl bg-background"
              >
                <ScrollView
                  contentContainerClassName="px-5 pb-6 pt-4"
                  keyboardShouldPersistTaps="handled"
                >
                  {content}
                </ScrollView>
              </View>
            </SlideUp>
          </View>
        </KeyboardAvoider>
      </FeedbackModal>
    </Lock>
  );
}
