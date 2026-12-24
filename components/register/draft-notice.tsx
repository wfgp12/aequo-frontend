import { LeaveDialog } from '@/components/register/leave-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { doubtText, type Attempt } from '@/lib/domain/drafts';
import { t } from '@/lib/domain/texts';
import { cn } from '@/lib/utils/utils';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

type Props = {
  /** El registro se abrió con un borrador. */
  recovered: boolean;
  /** El envío sin confirmar que hay que avisar antes de guardar. */
  doubt: Attempt | null;
  disabled: boolean;
  onRestart: () => void;
};

/**
 * Ir a revisar si ya quedó guardado. `replace` cierra el registro y monta la pantalla de nuevo, así pide los datos al
 * servidor; el borrador se queda.
 */
function ReviewLink({ doubt, disabled }: { doubt: Attempt; disabled: boolean }) {
  const router = useRouter();
  // Dos toques seguidos navegan una sola vez
  const followed = useRef(false);

  function follow() {
    if (followed.current) return;
    followed.current = true;
    if (!doubt.purchase) router.replace('/transactions');
    else if (doubt.cardId)
      router.replace({ pathname: '/cards/[id]', params: { id: doubt.cardId } });
    // Un borrador guardado antes de anotar la tarjeta
    else router.replace('/cards');
  }

  return (
    <Pressable
      accessibilityRole="link"
      disabled={disabled}
      onPress={follow}
      className={cn('min-h-11 min-w-11 justify-center self-start', disabled && 'opacity-50')}
    >
      <Text className="text-sm font-semibold underline">
        {t(doubt.purchase ? 'seeCard' : 'seeTransactions')}
      </Text>
    </Pressable>
  );
}

/** Bajo el encabezado: que se recuperó lo escrito, «Empezar de nuevo» y el aviso de que puede estar ya guardado. */
export function DraftNotice({ recovered, doubt, disabled, onRestart }: Props) {
  const [asking, setAsking] = useState(false);
  if (!recovered && !doubt) return null;

  return (
    <View className="mt-4 gap-2 rounded-xl bg-muted p-3">
      {recovered ? (
        <View className="flex-row items-center gap-3">
          <Text className="flex-1 text-sm">{t('draftRecovered')}</Text>
          <Button
            variant="outline"
            className="h-11"
            disabled={disabled}
            onPress={() => setAsking(true)}
          >
            <Text>{t('startOver')}</Text>
          </Button>
        </View>
      ) : null}
      {doubt ? (
        <>
          <Text role="alert" className="text-sm font-semibold">
            {doubtText(doubt)}
          </Text>
          <ReviewLink doubt={doubt} disabled={disabled} />
        </>
      ) : null}
      {asking ? (
        <LeaveDialog
          title={t('startOverQuestion')}
          confirmLabel={t('startOver')}
          onKeep={() => setAsking(false)}
          onLeave={onRestart}
        />
      ) : null}
    </View>
  );
}
