import { TarjetaComparacionPeriodos } from '@/components/reportes/tarjeta-comparacion-periodos';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  obtenerReporteComparacion,
  type ReporteComparacion,
  type TipoComparacion,
} from '@/lib/api/reportes';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

// Tarjeta "Comparar meses" (criterios/03-reportes-comparacion.md, CA-RF15-09 a 22 y CA-RF16-04 a 19). El backend se
// simula en el borde del adaptador; el hook se prueba a través de la tarjeta. Hoy es el 17 de septiembre de 2026.
jest.mock('@/lib/api/reportes', () => ({ obtenerReporteComparacion: jest.fn() }));

const obtener = jest.mocked(obtenerReporteComparacion);

const TITULO = 'Comparar meses';
const TEXTO_SERVIDOR = 'No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos.';
const TEXTO_RED = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const TEXTO_VACIO = 'No hay movimientos en estos meses.';
const SUBTITULO = 'Últimos 6 meses hasta septiembre';
const RANGO = { desde: '2026-04', hasta: '2026-09' };

// Datos de ejemplo de los criterios (julio no tiene movimientos, así que no aparece)
const BALANCE: ReporteComparacion = {
  tipo: 'balance',
  desde: '2026-04',
  hasta: '2026-09',
  periodos: [
    { periodo: '2026-06', balance: 2000000 },
    { periodo: '2026-08', balance: -250000 },
    { periodo: '2026-09', balance: 1780197.87 },
  ],
};
const INGRESOS_EGRESOS: ReporteComparacion = {
  tipo: 'ingresos-egresos',
  desde: '2026-04',
  hasta: '2026-09',
  periodos: [
    { periodo: '2026-06', ingresos: 3000000, egresos: 1000000 },
    { periodo: '2026-08', ingresos: 500000, egresos: 750000 },
    { periodo: '2026-09', ingresos: 3000000, egresos: 1219802.13 },
  ],
};
const POR_CATEGORIA: ReporteComparacion = {
  tipo: 'categoria',
  desde: '2026-04',
  hasta: '2026-09',
  periodos: [
    {
      periodo: '2026-06',
      total: 1000000,
      categorias: [{ categoriaId: 'c-hogar', nombre: 'Hogar', total: 1000000, porcentaje: 100 }],
    },
    {
      periodo: '2026-08',
      total: 750000,
      categorias: [
        { categoriaId: 'c-alimentacion', nombre: 'Alimentación', total: 450000, porcentaje: 60 },
        { categoriaId: 'c-transporte', nombre: 'Transporte', total: 300000, porcentaje: 40 },
      ],
    },
    {
      periodo: '2026-09',
      total: 1219802.13,
      categorias: [
        { categoriaId: 'c-alimentacion', nombre: 'Alimentación', total: 719802.13, porcentaje: 59.0097 },
        { categoriaId: 'c-hogar', nombre: 'Hogar', total: 300000, porcentaje: 24.6 },
        { categoriaId: null, nombre: 'Sin categoría', total: 200000, porcentaje: 16.4 },
      ],
    },
  ],
};
const DATOS: Record<TipoComparacion, ReporteComparacion> = {
  balance: BALANCE,
  'ingresos-egresos': INGRESOS_EGRESOS,
  categoria: POR_CATEGORIA,
};
const vacio = (tipo: TipoComparacion): ReporteComparacion => ({ tipo, desde: '2026-04', hasta: '2026-09', periodos: [] });

// Cómo lee cada fila un lector de pantalla (CA-RF16-18)
const FILA = {
  balance: {
    jun: 'Junio 2026, balance $2.000.000',
    ago: 'Agosto 2026, balance -$250.000',
    sep: 'Septiembre 2026, balance $1.780.198',
  },
  ingresosEgresos: {
    jun: 'Junio 2026, ingresos $3.000.000, egresos $1.000.000',
    ago: 'Agosto 2026, ingresos $500.000, egresos $750.000',
    sep: 'Septiembre 2026, ingresos $3.000.000, egresos $1.219.802',
  },
  categoria: {
    jun: 'Junio 2026, total $1.000.000',
    ago: 'Agosto 2026, total $750.000',
    sep: 'Septiembre 2026, total $1.219.802',
  },
};

function pendiente<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: unknown) => void;
  const promesa = new Promise<T>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

const cargando = () => screen.queryByLabelText('Cargando comparación de meses');
const pestana = (nombre: string, selected?: boolean) =>
  screen.getByRole('tab', selected === undefined ? { name: nombre } : { name: nombre, selected });
const fila = (etiqueta: string) => screen.getByLabelText(etiqueta);
const textoDe = (nodo: { props: { children?: unknown } }) => [nodo.props.children].flat().join('');
/** Los nombres de mes ("Junio 2026") que se ven, de arriba abajo. */
const mesesVisibles = () => screen.queryAllByText(/^\S+ \d{4}$/).map(textoDe);
const tocar = (nombre: string) => fireEvent.press(pestana(nombre));
const llamadas = () => obtener.mock.calls;

async function mostrar(mes: string | undefined = '2026-09') {
  return render(<TarjetaComparacionPeriodos mes={mes} />);
}

/** Muestra la tarjeta y deja elegido otro tipo. */
async function mostrarEn(nombre: 'Ingresos y egresos' | 'Por categoría', mes = '2026-09') {
  const vista = await mostrar(mes);
  await screen.findByLabelText(FILA.balance.sep);
  await tocar(nombre);
  return vista;
}

/** Corre `verificar` con la tarjeta cargando, con error, vacía y con datos. */
async function enCadaEstado(verificar: () => void) {
  obtener.mockReturnValueOnce(pendiente<ReporteComparacion>().promesa);
  const cargandoVista = await mostrar();
  verificar();
  await cargandoVista.unmount();

  obtener.mockRejectedValueOnce(new ApiError(500, 'x'));
  const conError = await mostrar();
  await screen.findByRole('alert');
  verificar();
  await conError.unmount();

  obtener.mockResolvedValueOnce(vacio('balance'));
  const sinMovimientos = await mostrar();
  await screen.findByText(TEXTO_VACIO);
  verificar();
  await sinMovimientos.unmount();

  await mostrar();
  await screen.findByLabelText(FILA.balance.sep);
  verificar();
}

beforeEach(() => {
  obtener.mockReset().mockImplementation(async (tipo) => DATOS[tipo]);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('TarjetaComparacionPeriodos: qué pide y qué muestra siempre', () => {
  it('CA-RF15-09 muestra el título y el subtítulo con el mes final, cargando, con error, vacía y con datos', async () => {
    await enCadaEstado(() => {
      expect(screen.getByText(TITULO)).toBeOnTheScreen();
      expect(screen.getByText(SUBTITULO)).toBeOnTheScreen();
    });
  });

  it('CA-RF15-09 con febrero el subtítulo dice febrero, en minúscula y sin año', async () => {
    await mostrar('2026-02');

    await screen.findByLabelText(FILA.balance.sep);
    expect(screen.getByText('Últimos 6 meses hasta febrero')).toBeOnTheScreen();
    expect(screen.queryByText(SUBTITULO)).toBeNull();
  });

  it('CA-RF15-10 con mes pide los seis meses que terminan en él, con el tipo Balance, y hace una sola consulta', async () => {
    await mostrar('2026-09');

    await screen.findByLabelText(FILA.balance.sep);
    expect(llamadas()).toEqual([['balance', RANGO]]);
  });

  it.each([
    ['2026-02', '2025-09'],
    ['2026-12', '2026-07'],
  ])('CA-RF15-10 con mes %s el rango empieza en %s', async (mes, desde) => {
    await mostrar(mes);

    await screen.findByLabelText(FILA.balance.sep);
    expect(llamadas()).toEqual([['balance', { desde, hasta: mes }]]);
  });

  it('CA-RF15-11 sin mes la ventana termina en el mes actual del dispositivo', async () => {
    // Solo se congela la fecha, con una fecha local (no depende de la zona de la máquina)
    jest.useFakeTimers({
      now: new Date(2026, 8, 17, 12),
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });

    await render(<TarjetaComparacionPeriodos />);

    await screen.findByLabelText(FILA.balance.sep);
    expect(llamadas()).toEqual([['balance', RANGO]]);
    expect(screen.getByText(SUBTITULO)).toBeOnTheScreen();
  });

  it('CA-RF16-04 ve tres opciones con Balance seleccionada y sin "Método de pago", en cualquier estado', async () => {
    await enCadaEstado(() => {
      expect(screen.getAllByRole('tab')).toHaveLength(3);
      expect(pestana('Balance', true)).toBeOnTheScreen();
      expect(pestana('Ingresos y egresos', false)).toBeOnTheScreen();
      expect(pestana('Por categoría', false)).toBeOnTheScreen();
      expect(screen.queryByText(/método de pago/i)).toBeNull();
    });
  });

  it('CA-RF15-12 los meses se muestran en el orden del backend, el más antiguo primero', async () => {
    await mostrar();

    await screen.findByLabelText(FILA.balance.sep);
    expect(mesesVisibles()).toEqual(['Junio 2026', 'Agosto 2026', 'Septiembre 2026']);
  });

  it('CA-RF15-12 no reordena: si el backend manda otro orden, se ve ese orden', async () => {
    obtener.mockResolvedValue({
      ...BALANCE,
      periodos: [
        { periodo: '2026-09', balance: 3 },
        { periodo: '2026-06', balance: 1 },
        { periodo: '2026-08', balance: 2 },
      ],
    });

    await mostrar();

    await screen.findByLabelText('Septiembre 2026, balance $3');
    expect(mesesVisibles()).toEqual(['Septiembre 2026', 'Junio 2026', 'Agosto 2026']);
  });

  it('CA-RF15-13 los meses sin movimientos no aparecen y no se rellenan', async () => {
    await mostrar();

    await screen.findByLabelText(FILA.balance.sep);
    expect(mesesVisibles()).toHaveLength(3);
    expect(screen.queryByText('Julio 2026')).toBeNull();
    expect(screen.queryByText('Abril 2026')).toBeNull();
    expect(screen.queryByText('Mayo 2026')).toBeNull();
    expect(screen.queryByText('$0')).toBeNull();
  });

  it('CA-RF15-13 con un solo mes ve esa fila, sin error, sin mensaje especial y sin completar hasta seis', async () => {
    obtener.mockResolvedValue({ ...BALANCE, periodos: [{ periodo: '2026-09', balance: 450000 }] });

    await mostrar();

    await screen.findByLabelText('Septiembre 2026, balance $450.000');
    expect(mesesVisibles()).toEqual(['Septiembre 2026']);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXTO_VACIO)).toBeNull();
  });

  it('CA-RF15-13 si el mes elegido no viene en la respuesta, no se agrega', async () => {
    obtener.mockResolvedValue({ ...BALANCE, periodos: [{ periodo: '2026-06', balance: 2000000 }] });

    await mostrar('2026-09');

    await screen.findByLabelText(FILA.balance.jun);
    expect(mesesVisibles()).toEqual(['Junio 2026']);
    expect(screen.queryByText('Septiembre 2026')).toBeNull();
  });
});

describe('TarjetaComparacionPeriodos: lo que muestra cada tipo', () => {
  it('CA-RF16-05 Balance: una fila por mes con su balance en pesos, redondeado al peso solo al mostrar', async () => {
    await mostrar();

    await screen.findByLabelText(FILA.balance.sep);
    expect(screen.getByText('Junio 2026')).toBeOnTheScreen();
    expect(screen.getByText('$2.000.000')).toBeOnTheScreen();
    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(screen.getByText('-$250.000')).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$1.780.198')).toBeOnTheScreen();
  });

  it('CA-RF16-05 el nombre del mes sale del periodo de cada fila, con el año aunque cruce de año', async () => {
    obtener.mockResolvedValue({
      ...BALANCE,
      periodos: [
        { periodo: '2025-12', balance: 100 },
        { periodo: '2026-01', balance: 200 },
      ],
    });

    await mostrar('2026-01');

    await screen.findByText('Diciembre 2025');
    expect(screen.getByText('Enero 2026')).toBeOnTheScreen();
    expect(mesesVisibles()).toEqual(['Diciembre 2025', 'Enero 2026']);
  });

  it('CA-RF16-06 los montos se escriben en pesos, con el signo delante y sin decimales', async () => {
    obtener.mockResolvedValue({
      ...BALANCE,
      periodos: [
        { periodo: '2026-01', balance: 1500000 },
        { periodo: '2026-02', balance: 0 },
        { periodo: '2026-03', balance: 1234.6 },
        { periodo: '2026-04', balance: -250000 },
        { periodo: '2026-05', balance: -1234.6 },
      ],
    });

    await mostrar();

    await screen.findByText('Enero 2026');
    expect(screen.getByText('$1.500.000')).toBeOnTheScreen();
    expect(screen.getByText('$0')).toBeOnTheScreen();
    expect(screen.getByText('$1.235')).toBeOnTheScreen();
    expect(screen.getByText('-$250.000')).toBeOnTheScreen();
    expect(screen.getByText('-$1.235')).toBeOnTheScreen();
    expect(screen.queryByText(/NaN|undefined/)).toBeNull();
  });

  it('CA-RF16-07 Ingresos y egresos: cada mes con sus dos montos, sin balance ni diferencia ni porcentaje', async () => {
    await mostrarEn('Ingresos y egresos');

    const septiembre = await screen.findByLabelText(FILA.ingresosEgresos.sep);
    const junio = fila(FILA.ingresosEgresos.jun);
    const agosto = fila(FILA.ingresosEgresos.ago);
    for (const [fil, mes, ingresos, egresos] of [
      [junio, 'Junio 2026', '$3.000.000', '$1.000.000'],
      [agosto, 'Agosto 2026', '$500.000', '$750.000'],
      [septiembre, 'Septiembre 2026', '$3.000.000', '$1.219.802'],
    ] as const) {
      const f = within(fil);
      expect(f.getByText(mes)).toBeOnTheScreen();
      expect(f.getByText('Ingresos')).toBeOnTheScreen();
      expect(f.getByText(ingresos)).toBeOnTheScreen();
      expect(f.getByText('Egresos')).toBeOnTheScreen();
      expect(f.getByText(egresos)).toBeOnTheScreen();
      expect(f.queryByText(/balance|diferencia|%/i)).toBeNull();
    }
  });

  it('CA-RF16-08 Por categoría: cada mes con su total y las categorías cerradas', async () => {
    await mostrarEn('Por categoría');

    await screen.findByLabelText(FILA.categoria.sep);
    expect(screen.getByText('Junio 2026')).toBeOnTheScreen();
    expect(screen.getByText('$1.000.000')).toBeOnTheScreen();
    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(screen.getByText('$750.000')).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$1.219.802')).toBeOnTheScreen();
    expect(screen.queryByText('Alimentación')).toBeNull();
    expect(screen.queryByText('Hogar')).toBeNull();
    expect(screen.queryByText('Transporte')).toBeNull();
    expect(screen.queryByText('Sin categoría')).toBeNull();
  });

  it('CA-RF16-09 al tocar un mes se despliegan sus categorías, en el orden del backend, sin porcentajes', async () => {
    await mostrarEn('Por categoría');
    await screen.findByLabelText(FILA.categoria.sep);

    await fireEvent.press(fila(FILA.categoria.sep));

    expect(screen.getByLabelText('Alimentación, $719.802')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hogar, $300.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sin categoría, $200.000')).toBeOnTheScreen();
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
    expect(screen.getByText('$719.802')).toBeOnTheScreen();
    expect(screen.getByText('Sin categoría')).toBeOnTheScreen();
    const nombres = screen.queryAllByText(/^(Alimentación|Hogar|Sin categoría)$/).map(textoDe);
    expect(nombres).toEqual(['Alimentación', 'Hogar', 'Sin categoría']);
    expect(screen.queryByText('Transporte')).toBeNull(); // las de Agosto siguen cerradas
    expect(screen.queryByText(/%|porcentaje/i)).toBeNull();
  });

  it('CA-RF16-10 tocar de nuevo oculta las categorías', async () => {
    await mostrarEn('Por categoría');
    await screen.findByLabelText(FILA.categoria.sep);
    await fireEvent.press(fila(FILA.categoria.sep));
    expect(screen.getByText('Hogar')).toBeOnTheScreen();

    await fireEvent.press(fila(FILA.categoria.sep));

    expect(screen.queryByText('Hogar')).toBeNull();
    expect(screen.queryByText('Alimentación')).toBeNull();
  });

  it('CA-RF16-10 cada mes se abre por separado: abrir uno no cierra el otro', async () => {
    await mostrarEn('Por categoría');
    await screen.findByLabelText(FILA.categoria.sep);

    await fireEvent.press(fila(FILA.categoria.sep));
    await fireEvent.press(fila(FILA.categoria.ago));

    expect(screen.getByLabelText('Hogar, $300.000')).toBeOnTheScreen(); // Septiembre
    expect(screen.getByLabelText('Transporte, $300.000')).toBeOnTheScreen(); // Agosto
    expect(screen.getByLabelText('Alimentación, $450.000')).toBeOnTheScreen(); // Agosto
    expect(screen.getByLabelText('Alimentación, $719.802')).toBeOnTheScreen(); // Septiembre
  });

  it('CA-RF16-11 un mes con movimientos pero sin gastos muestra $0 y, al tocarlo, "Sin gastos este mes."', async () => {
    obtener.mockImplementation(async (tipo) =>
      tipo === 'categoria' ? { ...POR_CATEGORIA, periodos: [{ periodo: '2026-09', total: 0, categorias: [] }] } : BALANCE,
    );
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);
    await tocar('Por categoría');
    await screen.findByLabelText('Septiembre 2026, total $0');

    expect(screen.getByText('$0')).toBeOnTheScreen();
    expect(screen.queryByText('Sin gastos este mes.')).toBeNull();

    await fireEvent.press(fila('Septiembre 2026, total $0'));

    expect(screen.getByText('Sin gastos este mes.')).toBeOnTheScreen();
    expect(screen.queryByText(/NaN/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF16-12 cada tipo muestra lo que manda el backend, aunque no coincida con otro', async () => {
    obtener.mockImplementation(async (tipo) =>
      tipo === 'ingresos-egresos'
        ? { ...INGRESOS_EGRESOS, periodos: [{ periodo: '2026-09', ingresos: 3000000, egresos: 900000 }] }
        : tipo === 'categoria'
          ? {
              ...POR_CATEGORIA,
              periodos: [
                {
                  periodo: '2026-05',
                  total: 200000,
                  categorias: [{ categoriaId: 'c-salud', nombre: 'Salud', total: 200000, porcentaje: 100 }],
                },
                {
                  periodo: '2026-09',
                  total: 1000000,
                  categorias: [{ categoriaId: 'c-hogar', nombre: 'Hogar', total: 1000000, porcentaje: 100 }],
                },
              ],
            }
          : BALANCE,
    );
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);

    await tocar('Ingresos y egresos');

    await screen.findByLabelText('Septiembre 2026, ingresos $3.000.000, egresos $900.000');
    expect(screen.getByText('$900.000')).toBeOnTheScreen();
    expect(screen.queryByText('Mayo 2026')).toBeNull();

    await tocar('Por categoría');

    await screen.findByLabelText('Septiembre 2026, total $1.000.000');
    expect(screen.getByLabelText('Mayo 2026, total $200.000')).toBeOnTheScreen();
    expect(mesesVisibles()).toEqual(['Mayo 2026', 'Septiembre 2026']);
    expect(screen.queryByText(/tarjeta/i)).toBeNull(); // sin nota aclaratoria
  });

  it('CA-RF16-13 cambiar de tipo vuelve a consultar con el mismo rango, con carga y sin mostrar lo del tipo anterior', async () => {
    await mostrar('2026-09');
    await screen.findByLabelText(FILA.balance.sep);
    const siguiente = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(siguiente.promesa);

    await tocar('Ingresos y egresos');

    expect(llamadas()).toEqual([
      ['balance', RANGO],
      ['ingresos-egresos', RANGO],
    ]);
    expect(cargando()).toBeOnTheScreen();
    expect(mesesVisibles()).toEqual([]);
    expect(pestana('Ingresos y egresos', true)).toBeOnTheScreen();

    await act(async () => siguiente.resolver(INGRESOS_EGRESOS));

    expect(await screen.findByLabelText(FILA.ingresosEgresos.sep)).toBeOnTheScreen();
    expect(cargando()).toBeNull();
    expect(pestana('Ingresos y egresos', true)).toBeOnTheScreen();
    expect(pestana('Balance', false)).toBeOnTheScreen();
  });

  it('CA-RF16-13 lo mismo con Por categoría', async () => {
    await mostrar('2026-09');
    await screen.findByLabelText(FILA.balance.sep);

    await tocar('Por categoría');

    expect(llamadas()[1]).toEqual(['categoria', RANGO]);
    expect(await screen.findByLabelText(FILA.categoria.sep)).toBeOnTheScreen();
    expect(pestana('Por categoría', true)).toBeOnTheScreen();
  });

  it('CA-RF16-13 al volver a Balance se pide otra vez y las categorías empiezan cerradas cada vez', async () => {
    await mostrarEn('Por categoría');
    await fireEvent.press(await screen.findByLabelText(FILA.categoria.sep));
    expect(screen.getByText('Hogar')).toBeOnTheScreen();

    await tocar('Balance');
    await screen.findByLabelText(FILA.balance.sep);
    await tocar('Por categoría');
    await screen.findByLabelText(FILA.categoria.sep);

    expect(llamadas().map((c) => c[0])).toEqual(['balance', 'categoria', 'balance', 'categoria']);
    expect(screen.queryByText('Hogar')).toBeNull();
    expect(screen.queryByText('Alimentación')).toBeNull();
  });

  it('CA-RF16-14 tocar el tipo ya elegido no consulta ni vuelve a mostrar la carga', async () => {
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);

    await tocar('Balance');

    expect(llamadas()).toHaveLength(1);
    expect(cargando()).toBeNull();
    expect(screen.getByLabelText(FILA.balance.sep)).toBeOnTheScreen();
  });

  it('CA-RF16-14 tocar Por categoría dos veces seguidas envía una sola solicitud', async () => {
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);
    obtener.mockReturnValueOnce(pendiente<ReporteComparacion>().promesa);

    await tocar('Por categoría');
    await tocar('Por categoría');

    expect(llamadas().map((c) => c[0])).toEqual(['balance', 'categoria']);
  });

  it('CA-RF16-15 si la respuesta de Ingresos y egresos llega después que la de Por categoría, se ignora', async () => {
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);
    const ingresos = pendiente<ReporteComparacion>();
    const categoria = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(ingresos.promesa).mockReturnValueOnce(categoria.promesa);
    await tocar('Ingresos y egresos');
    await tocar('Por categoría');

    await act(async () => categoria.resolver(POR_CATEGORIA));
    await act(async () => ingresos.resolver(INGRESOS_EGRESOS));

    expect(await screen.findByLabelText(FILA.categoria.sep)).toBeOnTheScreen();
    expect(pestana('Por categoría', true)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/ingresos \$/)).toBeNull();
    expect(mesesVisibles()).toEqual(['Junio 2026', 'Agosto 2026', 'Septiembre 2026']);
  });

  it('CA-RF16-15 si la respuesta vieja llega antes que la nueva, no se muestra', async () => {
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);
    const ingresos = pendiente<ReporteComparacion>();
    const categoria = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(ingresos.promesa).mockReturnValueOnce(categoria.promesa);
    await tocar('Ingresos y egresos');
    await tocar('Por categoría');

    await act(async () => ingresos.resolver(INGRESOS_EGRESOS));

    expect(screen.queryByLabelText(/ingresos \$/)).toBeNull();
    expect(mesesVisibles()).toEqual([]);
    expect(cargando()).toBeOnTheScreen();
  });

  it('CA-RF16-15 un error de la consulta vieja no reemplaza lo que se ve', async () => {
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);
    const ingresos = pendiente<ReporteComparacion>();
    const categoria = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(ingresos.promesa).mockReturnValueOnce(categoria.promesa);
    await tocar('Ingresos y egresos');
    await tocar('Por categoría');

    await act(async () => categoria.resolver(POR_CATEGORIA));
    await act(async () => ingresos.rechazar(new ApiError(500, 'x')));

    expect(await screen.findByLabelText(FILA.categoria.sep)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('TarjetaComparacionPeriodos: carga, errores y vacío', () => {
  it('CA-RF15-14 mientras carga muestra título, subtítulo, selector e indicador, sin filas, vacío ni error', async () => {
    obtener.mockReturnValue(pendiente<ReporteComparacion>().promesa);

    await mostrar();

    expect(screen.getByText(TITULO)).toBeOnTheScreen();
    expect(screen.getByText(SUBTITULO)).toBeOnTheScreen();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(cargando()).toBeOnTheScreen();
    expect(mesesVisibles()).toEqual([]);
    expect(screen.queryByText(TEXTO_VACIO)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF15-15 si el servidor falla avisa en lenguaje sencillo y ofrece Reintentar, sin filas', async () => {
    obtener.mockRejectedValue(new ApiError(500, 'Internal server error'));

    await mostrar();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXTO_SERVIDOR);
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(mesesVisibles()).toEqual([]);
    expect(cargando()).toBeNull();
    expect(screen.queryByText(/Internal server error/)).toBeNull();
  });

  it('CA-RF15-15 un 400 tampoco muestra el texto técnico del backend', async () => {
    obtener.mockRejectedValue(new ApiError(400, 'desde no puede ser posterior a hasta'));

    await mostrar();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXTO_SERVIDOR);
    expect(screen.queryByText(/posterior/)).toBeNull();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
  });

  it('CA-RF15-16 sin conexión lo dice y permite reintentar', async () => {
    obtener.mockRejectedValue(new NetworkError());

    await mostrar();

    expect(await screen.findByText(TEXTO_RED)).toBeOnTheScreen();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(screen.queryByText(TEXTO_SERVIDOR)).toBeNull();
  });

  it('CA-RF15-17 "Reintentar" quita el aviso, muestra la carga y vuelve a consultar el mismo tipo y rango', async () => {
    await mostrar('2026-09');
    await screen.findByLabelText(FILA.balance.sep);
    obtener.mockRejectedValueOnce(new NetworkError());
    await tocar('Por categoría');
    await screen.findByText(TEXTO_RED);
    const segunda = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(segunda.promesa);

    await fireEvent.press(screen.getByText('Reintentar'));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXTO_RED)).toBeNull();
    expect(cargando()).toBeOnTheScreen();
    expect(llamadas()).toHaveLength(3);
    expect(llamadas()[2]).toEqual(['categoria', RANGO]);

    await act(async () => segunda.resolver(POR_CATEGORIA));

    expect(await screen.findByLabelText(FILA.categoria.sep)).toBeOnTheScreen();
    expect(cargando()).toBeNull();
  });

  it('CA-RF15-18 dos toques seguidos en "Reintentar" envían una sola solicitud', async () => {
    obtener.mockRejectedValueOnce(new ApiError(500, 'x'));
    obtener.mockReturnValueOnce(pendiente<ReporteComparacion>().promesa);

    await mostrar();
    const boton = await screen.findByText('Reintentar');
    await fireEvent.press(boton);
    await fireEvent.press(boton);

    expect(llamadas()).toHaveLength(2); // la inicial y un solo reintento
  });

  it('CA-RF15-19 un 401 no muestra aviso propio (la app vuelve al login)', async () => {
    obtener.mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));

    await mostrar();

    await act(async () => {});
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByText(TEXTO_SERVIDOR)).toBeNull();
    expect(screen.queryByText('Sesión inválida o vencida')).toBeNull();
  });

  it.each([
    ['Balance', 'balance'],
    ['Ingresos y egresos', 'ingresos-egresos'],
    ['Por categoría', 'categoria'],
  ] as const)('CA-RF15-20 sin movimientos en el tipo %s muestra el aviso sencillo junto a su selector', async (nombre, tipo) => {
    obtener.mockImplementation(async (t) => vacio(t));

    await mostrar();
    if (tipo !== 'balance') {
      await screen.findByText(TEXTO_VACIO);
      await tocar(nombre);
      expect(llamadas()[1][0]).toBe(tipo);
    }

    expect(await screen.findByText(TEXTO_VACIO)).toBeOnTheScreen();
    expect(screen.getByText(TITULO)).toBeOnTheScreen();
    expect(screen.getByText(SUBTITULO)).toBeOnTheScreen();
    expect(pestana(nombre, true)).toBeOnTheScreen();
    expect(mesesVisibles()).toEqual([]);
    expect(screen.queryByText(/NaN|\$/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(cargando()).toBeNull();
  });

  it('CA-RF15-20 el vacío es solo periodos vacío: con meses en cero se muestran las filas', async () => {
    obtener.mockResolvedValue({ ...BALANCE, periodos: [{ periodo: '2026-09', balance: 0 }] });

    await mostrar();

    expect(await screen.findByLabelText('Septiembre 2026, balance $0')).toBeOnTheScreen();
    expect(screen.queryByText(TEXTO_VACIO)).toBeNull();
  });

  it('CA-RF16-16 con error se puede cambiar de tipo: se vuelve a pedir y se ven las filas', async () => {
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);
    obtener.mockRejectedValueOnce(new ApiError(500, 'x'));
    await tocar('Por categoría');
    await screen.findByRole('alert');
    const balance = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(balance.promesa);

    await tocar('Balance');

    expect(screen.queryByRole('alert')).toBeNull();
    expect(cargando()).toBeOnTheScreen();
    expect(llamadas()[2]).toEqual(['balance', RANGO]);

    await act(async () => balance.resolver(BALANCE));

    expect(await screen.findByLabelText(FILA.balance.sep)).toBeOnTheScreen();
    expect(pestana('Balance', true)).toBeOnTheScreen();
  });

  it('CA-RF16-16 con el aviso de vacío también se puede cambiar de tipo', async () => {
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);
    obtener.mockResolvedValueOnce(vacio('categoria'));
    await tocar('Por categoría');
    await screen.findByText(TEXTO_VACIO);

    await tocar('Balance');

    expect(screen.queryByText(TEXTO_VACIO)).toBeNull();
    expect(llamadas()[2]).toEqual(['balance', RANGO]);
    expect(await screen.findByLabelText(FILA.balance.sep)).toBeOnTheScreen();
  });
});

describe('TarjetaComparacionPeriodos: cuando cambia el mes final', () => {
  it('CA-RF15-21 al cambiar el mes pide de nuevo y conserva el tipo, con carga y las categorías cerradas', async () => {
    const { rerender } = await mostrarEn('Por categoría');
    await fireEvent.press(await screen.findByLabelText(FILA.categoria.sep));
    expect(screen.getByText('Hogar')).toBeOnTheScreen();
    const octubre = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(octubre.promesa);

    await rerender(<TarjetaComparacionPeriodos mes="2026-10" />);

    expect(llamadas()).toHaveLength(3);
    expect(llamadas()[2]).toEqual(['categoria', { desde: '2026-05', hasta: '2026-10' }]);
    expect(screen.getByText('Últimos 6 meses hasta octubre')).toBeOnTheScreen();
    expect(cargando()).toBeOnTheScreen();
    expect(mesesVisibles()).toEqual([]);
    expect(pestana('Por categoría', true)).toBeOnTheScreen();

    await act(async () =>
      octubre.resolver({
        ...POR_CATEGORIA,
        periodos: [
          {
            periodo: '2026-10',
            total: 800000,
            categorias: [{ categoriaId: 'c-salud', nombre: 'Salud', total: 800000, porcentaje: 100 }],
          },
        ],
      }),
    );

    expect(await screen.findByLabelText('Octubre 2026, total $800.000')).toBeOnTheScreen();
    expect(cargando()).toBeNull();
    expect(screen.queryByText('Salud')).toBeNull();
    expect(screen.queryByText('Hogar')).toBeNull();
    expect(pestana('Por categoría', true)).toBeOnTheScreen();
  });

  it('CA-RF15-22 si la respuesta de septiembre llega después que la de octubre, se ignora', async () => {
    const septiembre = pendiente<ReporteComparacion>();
    const octubre = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(septiembre.promesa).mockReturnValueOnce(octubre.promesa);
    const { rerender } = await mostrar('2026-09');
    await rerender(<TarjetaComparacionPeriodos mes="2026-10" />);

    await act(async () => octubre.resolver({ ...BALANCE, periodos: [{ periodo: '2026-10', balance: 10 }] }));
    await act(async () => septiembre.resolver({ ...BALANCE, periodos: [{ periodo: '2026-09', balance: 9 }] }));

    expect(await screen.findByLabelText('Octubre 2026, balance $10')).toBeOnTheScreen();
    expect(mesesVisibles()).toEqual(['Octubre 2026']);
  });

  it('CA-RF15-22 si la respuesta de septiembre llega antes de que octubre responda, no se muestra', async () => {
    const septiembre = pendiente<ReporteComparacion>();
    const octubre = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(septiembre.promesa).mockReturnValueOnce(octubre.promesa);
    const { rerender } = await mostrar('2026-09');
    await rerender(<TarjetaComparacionPeriodos mes="2026-10" />);

    await act(async () => septiembre.resolver(BALANCE));

    expect(mesesVisibles()).toEqual([]);
    expect(cargando()).toBeOnTheScreen();
  });

  it('CA-RF15-22 un error de la consulta vieja no reemplaza lo que se ve', async () => {
    const septiembre = pendiente<ReporteComparacion>();
    const octubre = pendiente<ReporteComparacion>();
    obtener.mockReturnValueOnce(septiembre.promesa).mockReturnValueOnce(octubre.promesa);
    const { rerender } = await mostrar('2026-09');
    await rerender(<TarjetaComparacionPeriodos mes="2026-10" />);

    await act(async () => octubre.resolver({ ...BALANCE, periodos: [{ periodo: '2026-10', balance: 10 }] }));
    await act(async () => septiembre.rechazar(new ApiError(500, 'x')));

    expect(await screen.findByLabelText('Octubre 2026, balance $10')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('TarjetaComparacionPeriodos: accesibilidad', () => {
  it('CA-RF16-17 el selector se anuncia como lista de pestañas con tres pestañas y solo una seleccionada', async () => {
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);

    // La lista se busca por su etiqueta (getByRole exige que el contenedor sea "accessible", y eso agruparía las pestañas)
    const lista = screen.getByLabelText('Tipo de comparación');
    expect(lista.props.role ?? lista.props.accessibilityRole).toBe('tablist');
    const pestanas = within(lista).getAllByRole('tab');
    expect(pestanas).toHaveLength(3);
    expect(within(lista).getByRole('tab', { name: 'Balance', selected: true })).toBeOnTheScreen();
    expect(within(lista).getByRole('tab', { name: 'Ingresos y egresos', selected: false })).toBeOnTheScreen();
    expect(within(lista).getByRole('tab', { name: 'Por categoría', selected: false })).toBeOnTheScreen();
  });

  it('CA-RF16-17 al cambiar de tipo la seleccionada cambia y sigue siendo solo una', async () => {
    await mostrar();
    await screen.findByLabelText(FILA.balance.sep);

    await tocar('Ingresos y egresos');

    expect(screen.getAllByRole('tab', { selected: true })).toHaveLength(1);
    expect(pestana('Ingresos y egresos', true)).toBeOnTheScreen();
  });

  it('CA-RF16-18 cada fila de Balance se lee completa como un solo elemento', async () => {
    await mostrar();

    expect(await screen.findByLabelText('Septiembre 2026, balance $1.780.198')).toBeOnTheScreen();
    expect(screen.getByLabelText('Agosto 2026, balance -$250.000')).toBeOnTheScreen();
  });

  it('CA-RF16-18 cada fila de Ingresos y egresos se lee completa', async () => {
    await mostrarEn('Ingresos y egresos');

    expect(
      await screen.findByLabelText('Septiembre 2026, ingresos $3.000.000, egresos $1.219.802'),
    ).toBeOnTheScreen();
  });

  it('CA-RF16-18 cada fila de Por categoría se lee completa y es un botón', async () => {
    await mostrarEn('Por categoría');

    expect(
      await screen.findByRole('button', { name: 'Septiembre 2026, total $1.219.802' }),
    ).toBeOnTheScreen();
  });

  it('CA-RF16-19 la fila de categoría anuncia si está abierta y cada categoría se lee completa', async () => {
    await mostrarEn('Por categoría');
    const cerrada = await screen.findByRole('button', {
      name: 'Septiembre 2026, total $1.219.802',
      expanded: false,
    });

    await fireEvent.press(cerrada);

    expect(
      screen.getByRole('button', { name: 'Septiembre 2026, total $1.219.802', expanded: true }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Alimentación, $719.802')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hogar, $300.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sin categoría, $200.000')).toBeOnTheScreen();
  });
});
