import { MoreSheet } from '@/components/navigation/more-sheet';
import { PlusSheet } from '@/components/navigation/plus-sheet';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { selectedTab, TABS } from '@/lib/domain/navigation';
import { t } from '@/lib/domain/texts';
import { useSingleTap } from '@/lib/hooks/use-single-tap';
import { cn } from '@/lib/utils/utils';
import { usePathname, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function Tab({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      aria-selected={selected}
      onPress={onPress}
      className="min-h-14 flex-1 items-center justify-center gap-0.5"
    >
      <Icon name={icon} size={22} tone={selected ? 'foreground' : 'muted'} />
      <Text className={cn('text-xs', selected ? 'font-semibold' : 'text-muted-foreground')}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Barra inferior de móvil: Inicio, Movim., «+» (abre la hoja de registro), Reportes y Más (abre la hoja «Más»). */
export function BottomBar() {
  const router = useRouter();
  const pathname = usePathname();
  const singleTap = useSingleTap();
  const { bottom } = useSafeAreaInsets();
  const [sheet, setSheet] = useState<'plus' | 'more' | null>(null);
  const selected = selectedTab(pathname);
  const close = () => setSheet(null);

  function register(type: 'INCOME' | 'EXPENSE') {
    singleTap(() => {
      close();
      router.push({ pathname: '/new-transaction', params: { type } });
    });
  }

  const [home, activity, reports] = TABS;
  // ponytail: las secciones se reemplazan y no se apilan; el botón físico de Android no recorre secciones
  const tab = ({ path, label, icon }: (typeof TABS)[number]) => (
    <Tab
      key={path}
      label={label}
      icon={icon}
      selected={selected === path}
      // Estando ya en esa vista, tocarla otra vez no la vuelve a cargar
      onPress={() => {
        if (pathname !== path) router.replace(path);
      }}
    />
  );

  return (
    <View
      className="flex-row items-center border-t border-border bg-background px-2"
      style={{ paddingBottom: bottom }}
    >
      <View accessibilityRole="tablist" className="flex-[2] flex-row">
        {tab(home)}
        {tab(activity)}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('registerTransaction')}
        onPress={() => setSheet('plus')}
        className="mx-2 size-14 items-center justify-center rounded-full bg-foreground"
      >
        <Icon name="plus" size={28} tone="inverse" />
      </Pressable>
      <View accessibilityRole="tablist" className="flex-[2] flex-row">
        {tab(reports)}
        <Tab
          label={t('navMore')}
          icon="more"
          selected={selected === 'more'}
          onPress={() => setSheet('more')}
        />
      </View>

      {sheet === 'plus' ? <PlusSheet onRegister={register} onClose={close} /> : null}
      {sheet === 'more' ? <MoreSheet onClose={close} /> : null}
    </View>
  );
}
