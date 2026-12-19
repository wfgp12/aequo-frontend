import {
  isDesktop,
  isInVisibleBar,
  isKnownRoute,
  sectionOf,
  selectedTab,
  showBottomBar,
} from '@/lib/domain/navigation';

// Reglas de la navegación (criteria/03-navegacion.md): a qué sección pertenece una ruta, cuáles llevan barra
// inferior, qué pestaña queda marcada y cuándo no hace falta la flecha «Volver». Pruebas directas, sin la app.

const SECTION_PATHS = [
  '/',
  '/transactions',
  '/reports',
  '/categories',
  '/savings-goal',
  '/cards',
  '/loans',
  '/budget',
  '/recurring-incomes',
  '/contributions',
];

const FORMS = ['/new-transaction', '/new-loan', '/cash-advance', '/budget-limits'];

describe('Corte móvil / escritorio', () => {
  it.each([
    [360, false],
    [767, false],
    [768, true],
    [1280, true],
  ])('CA-RNF05-25 con %s px de ancho, escritorio: %s', (width, desktop) => {
    expect(isDesktop(width)).toBe(desktop);
  });
});

describe('A qué sección pertenece una ruta', () => {
  it.each(SECTION_PATHS)('CA-RNF05-27 la ruta %s pertenece a su propia sección', (path) => {
    expect(sectionOf(path)).toBe(path);
  });

  it.each([
    ['/cards/c1', '/cards'],
    ['/cards/c1/charges', '/cards'],
    ['/loans/d1', '/loans'],
    ['/budget/2026-12', '/budget'],
    ['/cards/', '/cards'],
  ])('CA-RNF05-28 la subruta %s pertenece a %s', (path, section) => {
    expect(sectionOf(path)).toBe(section);
  });

  it.each([
    ['/cash-advance', '/cards'],
    ['/cash-advance/x', '/cards'],
    ['/new-loan', '/loans'],
    ['/budget-limits', '/budget'],
  ])('CA-RNF05-28 %s cuelga de la sección %s aunque no empiece por su ruta', (path, section) => {
    expect(sectionOf(path)).toBe(section);
  });

  it.each(['/cardsxyz', '/cards-foo', '/loansx', '/budgetx', '/transactionsx/1'])(
    'CA-RNF05-28 %s solo empieza igual que una sección: no pertenece a ninguna',
    (path) => {
      expect(sectionOf(path)).toBeUndefined();
    },
  );

  it.each(['/x/cards', '/foo/loans', '/a/b/budget'])(
    'CA-RNF05-28 %s termina como una sección pero no empieza por ella: no pertenece a ninguna',
    (path) => {
      expect(sectionOf(path)).toBeUndefined();
    },
  );

  it.each(['/zzz', '/profile', '/new-transaction', '', '//x', '/+not-found'])(
    'CA-RNF05-28 %j no pertenece a ninguna sección (el Inicio solo se posee a sí mismo)',
    (path) => {
      expect(sectionOf(path)).toBeUndefined();
    },
  );

  it('CA-RNF05-27 la raíz solo es el Inicio: ninguna otra ruta cae en él', () => {
    expect(sectionOf('/')).toBe('/');
    expect(sectionOf('/cards')).not.toBe('/');
    expect(sectionOf('/transactions')).not.toBe('/');
  });
});

describe('Rutas conocidas', () => {
  it.each([...SECTION_PATHS, '/cards/c1', '/loans/d1', '/profile', '/new-transaction', ...FORMS])(
    'CA-RNF05-45 %s es una ruta de la app',
    (path) => {
      expect(isKnownRoute(path)).toBe(true);
    },
  );

  it.each(['/zzz', '/+not-found', '', '/profilex', '/new-transactionx', '/x/profile'])(
    'CA-RNF05-45 %j no es una ruta de la app',
    (path) => {
      expect(isKnownRoute(path)).toBe(false);
    },
  );
});

describe('Barra inferior', () => {
  it.each(FORMS)('CA-RNF05-13 %s se abre sin barra inferior', (path) => {
    expect(showBottomBar(path)).toBe(false);
  });

  it.each([...SECTION_PATHS, '/cards/c1', '/cards/c1/charges', '/loans/d1', '/profile'])(
    'CA-RNF05-07 %s lleva la barra inferior',
    (path) => {
      expect(showBottomBar(path)).toBe(true);
    },
  );

  it.each(['/zzz', '/+not-found', ''])(
    'CA-RNF05-45 la ruta desconocida %j no lleva barra inferior',
    (path) => {
      expect(showBottomBar(path)).toBe(false);
    },
  );
});

describe('Pestaña marcada', () => {
  it.each(['/', '/transactions', '/reports'])(
    'CA-RNF05-05 en %s queda marcada su propia pestaña',
    (path) => {
      expect(selectedTab(path)).toBe(path);
    },
  );

  it.each([
    '/cards',
    '/cards/c1',
    '/loans/d1',
    '/budget',
    '/savings-goal',
    '/categories',
    '/recurring-incomes',
    '/contributions',
    '/profile',
    '/new-transaction',
    '/new-loan',
    '/cash-advance',
    '/budget-limits',
  ])('CA-RNF05-07 en %s queda marcada «Más»', (path) => {
    expect(selectedTab(path)).toBe('more');
  });
});

describe('Pantallas que ya tienen su enlace en la barra visible (sin «Volver»)', () => {
  it.each(['/', '/transactions', '/reports'])(
    'CA-RNF05-40 en móvil, %s está en la barra inferior',
    (path) => {
      expect(isInVisibleBar(path, false)).toBe(true);
    },
  );

  it.each(['/cards', '/loans', '/budget', '/categories', '/savings-goal', '/profile', '/cards/c1'])(
    'CA-RNF05-41 en móvil, %s no está en la barra inferior (conserva «Volver»)',
    (path) => {
      expect(isInVisibleBar(path, false)).toBe(false);
    },
  );

  it.each(SECTION_PATHS)('CA-RNF05-40 en escritorio, %s está en la barra lateral', (path) => {
    expect(isInVisibleBar(path, true)).toBe(true);
  });

  it.each(['/profile', '/cards/c1', '/loans/d1', '/new-loan', '/budget-limits', '/zzz'])(
    'CA-RNF05-41 en escritorio, %s no está en la barra lateral (conserva «Volver»)',
    (path) => {
      expect(isInVisibleBar(path, true)).toBe(false);
    },
  );
});
