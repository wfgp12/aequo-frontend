import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/lock';
import { Text } from '@/components/ui/text';
import type { CategoryIconKey } from '@/lib/api/categories';
import { ICON_KEYS, iconName } from '@/lib/domain/categories';
import { t } from '@/lib/domain/texts';
import { pressedState } from '@/lib/utils/a11y';
import { cn } from '@/lib/utils/utils';
import { View } from 'react-native';

type Props = { value: CategoryIconKey; onChange: (icon: CategoryIconKey) => void };

/** Los íconos que se pueden elegir para una categoría propia. */
export function IconPicker({ value, onChange }: Props) {
  return (
    <>
      <Text variant="muted" className="mb-1 mt-4 text-xs font-semibold">
        {t('icon')}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {ICON_KEYS.map((key) => {
          const chosen = key === value;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={iconName(key)}
              {...pressedState(chosen)}
              onPress={() => onChange(key)}
              className={cn(
                'size-12 items-center justify-center rounded-lg border border-border bg-card',
                chosen && 'border-primary-foreground bg-primary',
              )}
            >
              <Icon name={`category-${key}`} tone={chosen ? 'ink' : 'foreground'} />
            </Pressable>
          );
        })}
      </View>
    </>
  );
}
