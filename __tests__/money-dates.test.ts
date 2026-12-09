import { formatPesos, digitsOnly } from '@/lib/utils/money';
import {
  toIsoDate,
  yesterday,
  fromIsoDate,
  shortDate,
  longDate,
  today,
  monthName,
} from '@/lib/utils/dates';

describe('dinero', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1000, '1.000'],
    [45000, '45.000'],
    [1254700, '1.254.700'],
    [999999999999, '999.999.999.999'],
  ])('formatea %i como %s', (value, expected) => {
    expect(formatPesos(value)).toBe(expected);
  });

  it('redondea al peso al mostrar', () => {
    expect(formatPesos(1250.6)).toBe('1.251');
  });

  it('soloDigitos deja solo los números', () => {
    expect(digitsOnly('$ 45.000,50 COP')).toBe('4500050');
    expect(digitsOnly('abc')).toBe('');
  });
});

describe('fechas', () => {
  const now = new Date(2026, 8, 17, 15, 30); // 17 de septiembre de 2026, hora local

  it('hoy y ayer salen en formato YYYY-MM-DD con la fecha local', () => {
    expect(today(now)).toBe('2026-09-17');
    expect(yesterday(now)).toBe('2026-09-16');
  });

  it('ayer cruza el cambio de mes y de año', () => {
    expect(yesterday(new Date(2026, 9, 1, 8))).toBe('2026-09-30');
    expect(yesterday(new Date(2027, 0, 1, 8))).toBe('2026-12-31');
  });

  it('a la medianoche sigue siendo el mismo día local', () => {
    expect(today(new Date(2026, 8, 17, 0, 0, 1))).toBe('2026-09-17');
    expect(today(new Date(2026, 8, 17, 23, 59, 59))).toBe('2026-09-17');
  });

  it('desdeFechaIso y aFechaIso son inversas', () => {
    expect(toIsoDate(fromIsoDate('2026-02-28'))).toBe('2026-02-28');
    expect(toIsoDate(fromIsoDate('2028-02-29'))).toBe('2028-02-29');
  });

  it('fechaLarga incluye el día de la semana', () => {
    expect(longDate('2026-09-17')).toBe('jueves, 17 de septiembre de 2026');
  });

  it('fechaCorta usa Hoy, Ayer o la fecha completa', () => {
    expect(shortDate('2026-09-17', now)).toBe('Hoy');
    expect(shortDate('2026-09-16', now)).toBe('Ayer');
    expect(shortDate('2026-08-03', now)).toBe('3 de agosto de 2026');
  });

  it('nombreDelMes empieza en enero', () => {
    expect(monthName(0)).toBe('enero');
    expect(monthName(11)).toBe('diciembre');
  });
});
