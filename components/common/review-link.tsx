import { Pressable, useLocked } from '@/components/ui/lock';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils/utils';
import { useRef } from 'react';

/** El enlace para ir a revisar si ya quedó guardado. Dos toques seguidos navegan una sola vez. */
export function ReviewLink({
  label,
  disabled,
  onFollow,
}: {
  label: string;
  disabled?: boolean;
  onFollow: () => void;
}) {
  const followed = useRef(false);
  const locked = useLocked();

  function follow() {
    if (followed.current) return;
    followed.current = true;
    onFollow();
  }

  return (
    <Pressable
      // En la web, un elemento con rol de enlace que no es un <a> no se activa solo con Enter
      onKeyDown={({ nativeEvent }) => {
        if (nativeEvent.key === 'Enter' && !disabled && !locked) follow();
      }}
      accessibilityRole="link"
      disabled={disabled}
      onPress={follow}
      className={cn('min-h-11 min-w-11 justify-center self-start', disabled && 'opacity-50')}
    >
      <Text className="text-sm font-semibold underline">{label}</Text>
    </Pressable>
  );
}
