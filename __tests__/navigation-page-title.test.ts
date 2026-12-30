import { renderHook } from '@testing-library/react-native';

import { pageTitle } from '@/lib/domain/navigation';
import { useTabTitle } from '@/lib/hooks/use-tab-title';

// Título de la pestaña del navegador (criteria/17-web-vitals-accesibilidad.md). Pruebas directas, en el
// entorno por defecto de Jest (sin `document`), con uno simulado cuando hace falta.

describe('El título de cada ruta', () => {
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
  ])('CA-RNF05-184 la ruta %s se titula «%s»', (path, title) => {
    expect(pageTitle(path)).toBe(title);
  });

  it('CA-RNF05-184 el registro de un movimiento no lleva título por la ruta: lo pone su pantalla', () => {
    expect(pageTitle('/new-transaction')).toBeUndefined();
  });

  it.each(['/zzz', '/x/charges', '/x/cards/c1', '/x/loans/d1', '/cardsxyz', '/loansx'])(
    'CA-RNF05-184 la ruta que no existe %s se titula «Pantalla no encontrada»',
    (path) => {
      expect(pageTitle(path)).toBe('Pantalla no encontrada');
    },
  );

  it('CA-RNF05-185 el login se titula «Iniciar sesión»', () => {
    expect(pageTitle('/login')).toBe('Iniciar sesión');
  });
});

describe('El título de la pestaña', () => {
  const environment = globalThis as unknown as { document?: { title: string } };

  const withDocument = () => (environment.document = { title: 'anterior' });

  afterEach(() => {
    delete environment.document;
  });

  const render = (page?: string) =>
    renderHook((props: { page?: string }) => useTabTitle(props.page), { initialProps: { page } });

  it('CA-RNF05-184 con pantalla, la pestaña se llama «Pantalla · Aequo»', async () => {
    const tab = withDocument();
    await render('Reportes');
    expect(tab.title).toBe('Reportes · Aequo');
  });

  it('CA-RNF05-186 sin nombre de pantalla (mientras carga), la pestaña se llama «Aequo»', async () => {
    const tab = withDocument();
    await render('');
    expect(tab.title).toBe('Aequo');
  });

  it('CA-RNF05-184 si no le toca poner título, deja el que hay', async () => {
    const tab = withDocument();
    await render(undefined);
    expect(tab.title).toBe('anterior');
  });

  it('CA-RNF05-187 al cambiar de pantalla, el título la sigue', async () => {
    const tab = withDocument();
    const hook = await render('Inicio');
    await hook.rerender({ page: 'Reportes' });
    expect(tab.title).toBe('Reportes · Aequo');
    await hook.rerender({ page: 'Inicio' });
    expect(tab.title).toBe('Inicio · Aequo');
  });

  it('CA-RNF05-184 en Android e iOS, sin pestaña del navegador, no falla', async () => {
    expect(typeof document).toBe('undefined');
    await expect(render('Reportes')).resolves.toBeDefined();
  });
});
