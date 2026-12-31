import { NavLink } from '@/components/navigation/nav-link';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { sectionOf, SECTIONS } from '@/lib/domain/navigation';
import { t } from '@/lib/domain/texts';
import { useSingleTap } from '@/lib/hooks/use-single-tap';
import { useSession } from '@/lib/session/session';
import { cn } from '@/lib/utils/utils';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

// La barra es grafito en claro y en oscuro. El borde de foco va por fuera, sobre el grafito, para que se vea
// también alrededor de lo amarillo y lo blanco. «Ghost» trae fondos del tema: se pisan también en oscuro.
const FOCUS = 'web:outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-primary';
const HOVER = 'hover:bg-white/10 active:bg-white/20 dark:hover:bg-white/10 dark:active:bg-white/20';
const INCOME =
  'bg-white hover:bg-white/90 active:bg-white/90 dark:hover:bg-white/90 dark:active:bg-white/90';
const EXPENSE =
  'bg-primary hover:bg-primary/90 active:bg-primary/90 dark:hover:bg-primary/90 dark:active:bg-primary/90';
const ON_GRAPHITE = 'text-secondary-foreground group-active:text-secondary-foreground';
const ON_LIGHT = 'font-semibold text-primary-foreground group-active:text-primary-foreground';

/** Barra lateral de escritorio: logo, las diez secciones, los botones de registro y el usuario al pie. */
export function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const singleTap = useSingleTap();
  const { session, signOut } = useSession();
  const user = session?.user;
  const current = sectionOf(pathname);

  function register(type: 'INCOME' | 'EXPENSE') {
    // Ya en el registro, un toque tardío lo reemplaza en lugar de apilar otro
    const open = pathname === '/new-transaction' ? router.replace : router.push;
    singleTap(() => open({ pathname: '/new-transaction', params: { type } }));
  }

  return (
    <View className="w-64 bg-secondary px-3 py-6">
      <Text className="mb-4 px-3 text-xl font-extrabold text-secondary-foreground">Aequo</Text>

      {/* El margen deja sitio al borde de foco, que si no se recorta */}
      <ScrollView className="flex-1" contentContainerClassName="p-0.5">
        {SECTIONS.map(({ path, label, icon }) => {
          const selected = current === path;
          return (
            <NavLink key={path} href={path} replace>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                aria-current={selected ? 'page' : undefined}
                className={cn(
                  'min-h-11 flex-row items-center gap-3 rounded-lg px-3',
                  FOCUS,
                  selected ? 'bg-primary focus-visible:ring-white' : HOVER,
                )}
              >
                <Icon name={icon} size={20} tone={selected ? 'ink' : 'white'} />
                <Text
                  className={
                    selected ? 'font-semibold text-primary-foreground' : 'text-secondary-foreground'
                  }
                >
                  {label}
                </Text>
              </Pressable>
            </NavLink>
          );
        })}
      </ScrollView>

      <View className="gap-2">
        <Button
          variant="ghost"
          className={cn('h-12 w-full', INCOME, FOCUS)}
          onPress={() => register('INCOME')}
        >
          <Text className={ON_LIGHT}>{t('sidebarIncome')}</Text>
        </Button>
        <Button
          variant="ghost"
          className={cn('h-12 w-full', EXPENSE, FOCUS, 'focus-visible:ring-white')}
          onPress={() => register('EXPENSE')}
        >
          <Text className={ON_LIGHT}>{t('sidebarExpense')}</Text>
        </Button>
        <NavLink href="/profile">
          <Pressable className={cn('min-h-14 justify-center rounded-lg px-3', HOVER, FOCUS)}>
            <Text className="font-semibold text-secondary-foreground" numberOfLines={1}>
              {user?.name || user?.email}
            </Text>
            <Text className="text-xs text-secondary-foreground">{t('viewProfile')}</Text>
          </Pressable>
        </NavLink>
        {session?.test ? null : (
          <Button
            variant="ghost"
            className={cn('h-11 w-full', HOVER, FOCUS)}
            onPress={() => void signOut()}
          >
            <Text className={ON_GRAPHITE}>{t('signOut')}</Text>
          </Button>
        )}
      </View>
    </View>
  );
}
