import { t } from '@/lib/domain/texts';

/** Desde este ancho (en px) la navegación es la barra lateral; por debajo, la barra inferior (D8). */
const DESKTOP_BREAKPOINT = 768;

export const isDesktop = (width: number) => width >= DESKTOP_BREAKPOINT;

/**
 * Las secciones de la barra lateral, en orden. `owns` son las rutas que pertenecen a la sección (con sus
 * subrutas): los detalles y formularios mantienen marcada la sección de su lista.
 */
export const SECTIONS = [
  { path: '/', label: t('navHome'), icon: 'home', owns: ['/'] },
  { path: '/transactions', label: t('transactions'), icon: 'activity', owns: ['/transactions'] },
  { path: '/reports', label: t('reports'), icon: 'reports', owns: ['/reports'] },
  { path: '/categories', label: t('sidebarCategories'), icon: 'categories', owns: ['/categories'] },
  { path: '/savings-goal', label: t('savingsGoal'), icon: 'savings', owns: ['/savings-goal'] },
  { path: '/cards', label: t('cards'), icon: 'cards', owns: ['/cards', '/cash-advance'] },
  { path: '/loans', label: t('loans'), icon: 'loans', owns: ['/loans', '/new-loan'] },
  { path: '/budget', label: t('budget'), icon: 'budget', owns: ['/budget', '/budget-limits'] },
  {
    path: '/recurring-incomes',
    label: t('recurringIncomes'),
    icon: 'recurring',
    owns: ['/recurring-incomes'],
  },
  {
    path: '/contributions',
    label: t('socialSecurity'),
    icon: 'contributions',
    owns: ['/contributions'],
  },
] as const;

/** La ruta de una entrada de la barra lateral. */
export type SectionPath = (typeof SECTIONS)[number]['path'];

/** Las tres secciones que lleva la barra inferior; todo lo demás cuelga de «Más». */
export const TABS = [
  { path: '/', label: t('navHome'), icon: 'home' },
  { path: '/transactions', label: t('navActivity'), icon: 'activity' },
  { path: '/reports', label: t('reports'), icon: 'reports' },
] as const;

/** Formularios: en móvil se abren sin barra inferior (D7). */
const FORMS = ['/new-transaction', '/new-loan', '/cash-advance', '/budget-limits'];

const belongsTo = (root: string, pathname: string) =>
  pathname === root || (root !== '/' && pathname.startsWith(`${root}/`));

/** La entrada de la barra lateral a la que pertenece la ruta (el Perfil y el registro no pertenecen a ninguna). */
export const sectionOf = (pathname: string) =>
  SECTIONS.find((section) => section.owns.some((root) => belongsTo(root, pathname)))?.path;

/** Una ruta de la app: las pantallas no existentes (`+not-found`) no llevan navegación. */
export const isKnownRoute = (pathname: string) =>
  sectionOf(pathname) !== undefined || pathname === '/profile' || pathname === '/new-transaction';

export const showBottomBar = (pathname: string) =>
  isKnownRoute(pathname) && !FORMS.includes(pathname);

/** La pestaña marcada: la de la sección y, para todo lo que sale de la hoja «Más», «Más» (D6). */
export const selectedTab = (pathname: string) =>
  TABS.find((tab) => tab.path === pathname)?.path ?? 'more';

/** La pantalla es una entrada de la barra visible: ya hay un enlace a ella, así que no lleva «Volver» (D2). */
export const isInVisibleBar = (pathname: string, desktop: boolean) =>
  (desktop ? SECTIONS : TABS).some((entry) => entry.path === pathname);

const PAGE_TITLES: Record<string, string> = {
  '/': t('navHome'),
  '/login': t('signInPage'),
  '/transactions': t('transactions'),
  '/reports': t('reports'),
  '/categories': t('myCategories'),
  '/savings-goal': t('savingsGoal'),
  '/cards': t('myCards'),
  '/loans': t('myLoans'),
  '/new-loan': t('newLoanPage'),
  '/cash-advance': t('cashAdvance'),
  '/budget': t('budget'),
  '/budget-limits': t('categoryLimits'),
  '/recurring-incomes': t('recurringIncomes'),
  '/contributions': t('socialSecurity'),
  '/profile': t('profile'),
};

/**
 * El título de la pantalla para la pestaña del navegador. Los detalles llevan el de su sección, sin datos del
 * usuario (D1). El registro de un movimiento no devuelve ninguno: lo pone su pantalla, que sabe si es ingreso.
 */
export function pageTitle(pathname: string) {
  if (pathname === '/new-transaction') return undefined;
  if (pathname.startsWith('/cards/')) {
    if (pathname.endsWith('/purchases')) return t('purchasesAndAdvances');
    return t(pathname.endsWith('/charges') ? 'fixedCharges' : 'myCards');
  }
  if (pathname.startsWith('/loans/')) return t('loan');
  return PAGE_TITLES[pathname] ?? t('notFoundTitle');
}
