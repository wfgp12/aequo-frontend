// Tiene que ir primero (DOM y simulacros de la web)
import {
  all,
  click,
  DESKTOP,
  MOBILE,
  openWeb,
  settle,
  spokenText,
  setupWebApp,
} from './helpers/web-app';
import { router } from 'expo-router';
import { act } from 'react';

// Lo que Lighthouse revisa en la web exportada (criteria/17-web-vitals-accesibilidad.md, issue #158).
setupWebApp();

const text = () => document.body.textContent ?? '';

describe('Mientras se lee la sesión (RNF-02)', () => {
  it.each([
    ['en móvil', MOBILE],
    ['en escritorio', DESKTOP],
  ])(
    'CA-RNF02-01 %s se lee «Aequo» junto al indicador de carga, sin login ni navegación',
    async (_where, width) => {
      await openWeb('/', { width, loading: true });

      expect(all('[role="progressbar"]')).toHaveLength(1);
      expect(text()).toContain('Aequo');
      expect(text()).not.toContain('Continuar con Google');
      expect(text()).not.toContain('Hola, Ana Prueba');
      expect(all('[role="tablist"], a[href]')).toHaveLength(0);
    },
  );
});

describe('Título de la pestaña (RNF-05)', () => {
  it.each([
    ['/', 'Inicio'],
    ['/transactions', 'Movimientos'],
    ['/reports', 'Reportes'],
    ['/categories', 'Mis categorías'],
    ['/savings-goal', 'Meta de ahorro'],
    ['/cards', 'Mis tarjetas'],
    ['/cards/c1', 'Mis tarjetas'],
    ['/cards/c1/charges', 'Cargos fijos'],
    ['/loans', 'Mis préstamos'],
    ['/loans/d1', 'Préstamo'],
    ['/new-loan', 'Nuevo préstamo'],
    ['/cash-advance', 'Avance en efectivo'],
    ['/budget', 'Presupuesto'],
    ['/budget-limits', 'Límites por categoría'],
    ['/recurring-incomes', 'Ingresos recurrentes'],
    ['/contributions', 'Seguridad social'],
    ['/profile', 'Perfil'],
    ['/new-transaction?type=INCOME', 'Registrar ingreso'],
    ['/new-transaction?type=EXPENSE', 'Registrar egreso'],
    ['/no-existe', 'Pantalla no encontrada'],
  ])('CA-RNF05-184 en %s la pestaña se llama «%s · Aequo»', async (url, name) => {
    await openWeb(url);

    expect(document.title).toBe(`${name} · Aequo`);
  });

  it('CA-RNF05-185 sin sesión la pestaña se llama «Iniciar sesión · Aequo»', async () => {
    await openWeb('/login', { signedIn: false });

    expect(document.title).toBe('Iniciar sesión · Aequo');
  });

  it('CA-RNF05-186 mientras se lee la sesión la pestaña se llama «Aequo»', async () => {
    await openWeb('/', { loading: true });

    expect(document.title).toBe('Aequo');
  });

  it('CA-RNF05-187 el título cambia al pasar a otra sección y al volver', async () => {
    await openWeb('/');
    expect(document.title).toBe('Inicio · Aequo');

    await act(async () => router.push('/cards'));
    await settle();
    expect(document.title).toBe('Mis tarjetas · Aequo');

    await act(async () => router.back());
    await settle();
    expect(document.title).toBe('Inicio · Aequo');
  });
});

/** Lo que un `tablist` tiene por hijo para el navegador: elementos con rol o con foco (no lo que hay dentro de una pestaña). */
function foreignChildren(list: Element) {
  const owned = (list.getAttribute('aria-owns') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)!);
  const inside = [...list.querySelectorAll('[role], [tabindex], a[href], button, input')].filter(
    (element) => !element.parentElement!.closest('[role="tab"]'),
  );
  return [...inside, ...owned]
    .filter((element) => !['tab', 'presentation', 'none'].includes(element.getAttribute('role')!))
    .map((element) => element.getAttribute('aria-label') ?? element.getAttribute('role'));
}

/** Pestañas sin una lista de pestañas que las contenga. */
const orphanTabs = () =>
  all('[role="tab"]').filter(
    (tab) =>
      !tab.closest('[role="tablist"]') &&
      !all('[role="tablist"][aria-owns]').some((list) =>
        list.getAttribute('aria-owns')!.split(' ').includes(tab.id),
      ),
  );

describe('Listas de pestañas (RNF-06)', () => {
  it.each(['/', '/reports'])(
    'CA-RNF06-07 en %s las listas de pestañas solo tienen pestañas, y «Registrar movimiento» sigue siendo un botón',
    async (url) => {
      await openWeb(url);

      const lists = all('[role="tablist"]');
      expect(lists.length).toBeGreaterThan(0);
      expect(lists.flatMap(foreignChildren)).toEqual([]);
      expect(orphanTabs()).toEqual([]);
      expect(
        all('[role="tab"]').filter((tab) =>
          /^(Inicio|Movim\.|Reportes|Más)$/.test(tab.getAttribute('aria-label') ?? ''),
        ),
      ).toHaveLength(4);
      expect(
        all(
          '[role="button"][aria-label="Registrar movimiento"], button[aria-label="Registrar movimiento"]',
        ),
      ).toHaveLength(1);
    },
  );
});

describe('Paso del registro (RNF-06)', () => {
  it('CA-RNF06-08 «Paso 1 de 5» está en un elemento con un rol que admite nombre', async () => {
    await openWeb('/new-transaction?type=EXPENSE');

    const steps = all('[aria-label="Paso 1 de 5"]');
    expect(steps).toHaveLength(1);
    expect(['', 'generic', 'presentation', 'none']).not.toContain(
      steps[0].getAttribute('role') ?? '',
    );
  });
});

/** El control con ese comienzo de nombre accesible. */
function control(start: string) {
  const found = all('[role="button"], button').filter((element) =>
    (element.getAttribute('aria-label') ?? element.textContent ?? '').startsWith(start),
  );
  expect(found).toHaveLength(1);
  return found[0];
}

/** El nombre del control y el texto suyo que se ve y llega al lector de pantalla. */
const nameAndText = (element: Element) => ({
  name: element.getAttribute('aria-label') ?? spokenText(element),
  shown: spokenText(element),
});

describe('El nombre de un control contiene lo que se lee en él (RNF-06)', () => {
  it('CA-RNF06-09 el botón de Google se llama «Continuar con Google», sin que la «G» decorativa cuente', async () => {
    await openWeb('/login', { signedIn: false });

    const { name, shown } = nameAndText(control('Continuar con Google'));

    expect(name).toBe('Continuar con Google');
    expect(name).toContain(shown);
  });

  it('CA-RNF06-10 en Movimientos, el filtro «Desde» sin fecha no muestra al lector un texto que no esté en su nombre', async () => {
    await openWeb('/transactions');

    const from = control('Desde');
    const { name, shown } = nameAndText(from);

    expect(from.textContent).toContain('dd/mm/aaaa');
    expect(name).toBe('Desde: sin fecha');
    expect(name).toContain(shown);
  });

  it('CA-RNF06-10 el filtro «Hasta» cumple lo mismo con la fecha de hoy y después de quitarla', async () => {
    await openWeb('/transactions');

    const withDate = nameAndText(control('Hasta'));
    expect(withDate.name).toMatch(/^Hasta: \d{2}\/\d{2}\/\d{4}$/);
    expect(withDate.name).toContain(withDate.shown);

    await click(control('Hasta'));
    await click(control('Quitar'));

    const empty = nameAndText(control('Hasta'));
    expect(empty.name).toBe('Hasta: sin fecha');
    expect(empty.name).toContain(empty.shown);
  });
});

describe('Zona principal de la página (RNF-06)', () => {
  const mains = () =>
    all('main, [role="main"]').filter((main) => !main.closest('[aria-hidden="true"]'));

  it.each([
    ['escritorio', '/', 'Hola, Ana Prueba', DESKTOP],
    ['escritorio', '/transactions', 'Desde', DESKTOP],
    ['escritorio', '/reports', 'Indicadores del mes', DESKTOP],
    ['móvil', '/', 'Hola, Ana Prueba', MOBILE],
    ['móvil', '/reports', 'Indicadores del mes', MOBILE],
  ])(
    'CA-RNF06-11 en %s, %s tiene una sola zona principal con el contenido y sin la navegación',
    async (_where, url, content, width) => {
      await openWeb(url, { width });

      expect(mains()).toHaveLength(1);
      const [main] = mains();
      expect(main.textContent).toContain(content);
      // Ni la barra lateral (su enlace al Perfil) ni la barra inferior (su botón «+»)
      expect(main.textContent).not.toContain('Ver perfil');
      expect(main.querySelector('[aria-label="Registrar movimiento"]')).toBeNull();
    },
  );

  it('CA-RNF06-11 el login también tiene su zona principal', async () => {
    await openWeb('/login', { signedIn: false });

    expect(mains()).toHaveLength(1);
    expect(mains()[0].textContent).toContain('Continuar con Google');
  });
});
