import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { FeedbackModal } from '@/components/common/feedback';
import { ReplayedView } from '@/components/common/replayed-view';
import { SlideUp } from '@/components/common/slide-up';
import { KeyboardAvoider } from '@/components/common/keyboard-avoider';
import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils/utils';
import { createContext, useContext, type ReactNode } from 'react';
import { Lock, Pressable } from '@/components/ui/lock';
import { ActivityIndicator, ScrollView, View, type TextInputProps } from 'react-native';

type FrameProps = {
  title: string;
  onClose: () => void;
  /** Algo se está guardando: no se puede salir ni cambiar nada. */
  locked?: boolean;
  children: ReactNode;
};

type Props = Omit<FrameProps, 'children'> & {
  /** El aviso de posible guardado que va junto a «Guardar». */
  doubt?: ReactNode;
  /** Lo que falta o no es válido antes de enviar (un fallo al guardar sale en su ventana). */
  notice: string | null;
  saving: boolean;
  saveText: string;
  onSave: () => void;
  /** Deshabilita "Guardar" sin mostrar el indicador (por ejemplo, cuando lo que se edita ya no existe). */
  saveDisabled?: boolean;
  /** El aviso no es un error (por ejemplo, "No hay cambios por guardar"): se ve con el color del texto normal. */
  noticeIsNeutral?: boolean;
  /** Los campos del formulario. */
  children: ReactNode;
  /** Botones y notas que van después de "Guardar" (solo al editar). */
  actions?: ReactNode;
};

/** En escritorio, el marco lo pone dentro del panel lateral: las hojas de formulario se pintan como panel, no como modal. */
export const PanelContext = createContext(false);

/** La hoja que se abre sobre una pantalla: el título, "Volver" y el contenido que se desplaza. */
export function SheetFrame({ title, onClose, locked = false, children }: FrameProps) {
  // Los botones quedan deshabilitados por el bloqueo; el «atrás» y tocar fuera se detienen aquí
  const close = () => {
    if (!locked) onClose();
  };
  if (useContext(PanelContext)) {
    return (
      <Lock locked={locked}>
        <View className="rounded-xl border border-border bg-card px-5 pb-6 pt-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-semibold">{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('close')}
              onPress={onClose}
              className="min-h-11 min-w-11 items-center justify-center"
            >
              <Icon name="close" size={20} />
            </Pressable>
          </View>
          {children}
        </View>
      </Lock>
    );
  }
  return (
    <Lock locked={locked}>
      <FeedbackModal onRequestClose={close}>
        <KeyboardAvoider offset={0}>
          <View className="flex-1 justify-end bg-black/50 pt-12">
            <SlideUp onClose={close}>
              <View
                accessibilityViewIsModal
                className="max-h-[720px] w-full shrink max-w-[420px] self-center rounded-t-3xl bg-background px-5 pb-6 pt-4"
              >
                <View className="flex-row items-center justify-between">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('goBack')}
                    onPress={onClose}
                    className="min-h-11 min-w-11 items-center justify-center"
                  >
                    <Icon name="back" />
                  </Pressable>
                  <Text className="text-lg font-semibold">{title}</Text>
                  <View className="w-11" />
                </View>

                {/* El teclado numérico no tiene tecla para cerrarlo: al desplazar la hoja se cierra */}
                <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
                  {children}
                </ScrollView>
              </View>
            </SlideUp>
          </View>
        </KeyboardAvoider>
      </FeedbackModal>
    </Lock>
  );
}

/** La hoja cuando el backend contesta que eso ya estaba guardado: en lugar del formulario, sin «Guardar». */
export function ReplayedSheet({
  title,
  onClose,
  review,
}: {
  title: string;
  onClose: () => void;
  review?: ReactNode;
}) {
  return (
    <SheetFrame title={title} onClose={onClose}>
      <ReplayedView onClose={onClose} review={review} />
    </SheetFrame>
  );
}

/** El aviso y el botón de guardar con su indicador: el final de un formulario dentro de una hoja. */
export function FormFooter({
  notice,
  saving,
  saveText,
  onSave,
  saveDisabled = false,
  noticeIsNeutral = false,
  doubt,
}: Pick<
  Props,
  'notice' | 'saving' | 'saveText' | 'onSave' | 'saveDisabled' | 'noticeIsNeutral' | 'doubt'
>) {
  return (
    <>
      {notice ? (
        <Text
          variant="muted"
          role="alert"
          className={cn(
            'mt-4 text-center text-xs',
            noticeIsNeutral ? 'text-foreground' : 'text-destructive',
          )}
        >
          {notice}
        </Text>
      ) : null}
      {doubt}

      <Button
        className="mt-4 h-[50px] w-full"
        // Sin esto el botón pierde su nombre mientras muestra el indicador de guardado
        accessibilityLabel={saveText}
        disabled={saving || saveDisabled}
        onPress={onSave}
      >
        {saving ? <ActivityIndicator /> : <Text className="font-semibold">{saveText}</Text>}
      </Button>
    </>
  );
}

/** Hoja de formulario sobre la lista: "Volver", los campos, el aviso y el botón de guardar con su indicador. */
export function FormSheet({ title, onClose, children, actions, ...footer }: Props) {
  return (
    <SheetFrame title={title} onClose={onClose} locked={footer.saving}>
      {children}
      <FormFooter {...footer} />
      {actions}
    </SheetFrame>
  );
}

/** Un campo con su etiqueta encima. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="mt-4">
      <Text variant="muted" className="mb-1 text-xs font-semibold">
        {label}
      </Text>
      {children}
    </View>
  );
}

export const FIELD_STYLE = 'h-12 rounded-lg border border-border bg-card px-3';

/** Campo de texto: el lector de pantalla lo anuncia con el nombre de su etiqueta (o con `name`, si es otro). */
export function TextField({
  label,
  name = label,
  value,
  onChange,
  ...props
}: {
  label: string;
  name?: string;
  value: string;
  onChange: (text: string) => void;
} & Pick<TextInputProps, 'placeholder' | 'keyboardType' | 'maxLength'>) {
  return (
    <Field label={label}>
      <Input
        {...props}
        value={value}
        onChangeText={onChange}
        accessibilityLabel={name}
        className={cn(FIELD_STYLE, 'text-foreground')}
      />
    </Field>
  );
}

/** Un campo que se elige en otra vista: una fila que la abre y muestra lo elegido (o su ayuda, en gris). */
export function SelectField({
  label,
  value,
  isPlaceholder,
  expanded,
  onPress,
}: {
  label: string;
  value: string;
  /** Todavía no hay nada elegido: `value` es la ayuda. */
  isPlaceholder?: boolean;
  /** Para el selector que se despliega debajo en vez de abrir otra vista. */
  expanded?: boolean;
  onPress: () => void;
}) {
  return (
    <Field label={label}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        onPress={onPress}
        className="h-12 flex-row items-center justify-between rounded-lg border border-border bg-card px-3"
      >
        <Text className={cn(isPlaceholder && 'text-muted-foreground')}>{value}</Text>
        <Icon name={expanded ? 'up' : 'chevron'} size={20} tone="muted" />
      </Pressable>
    </Field>
  );
}

/** Fila con un interruptor: se anuncia como interruptor con el nombre de la etiqueta y su estado. */
export function SwitchField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View className="mt-4 min-h-14 flex-row items-center justify-between gap-3">
      <Text className="flex-1">{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
      />
    </View>
  );
}
