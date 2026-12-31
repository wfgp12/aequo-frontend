import type { ListedTransaction } from '@/lib/api/transactions';
import { dayHeading, formatDdMmYyyy } from '@/lib/utils/dates';
import {
  groupByDay,
  signedAmount,
  transactionSubtitle,
  transactionTitle,
} from '@/lib/domain/transactions';

function transaction(partial: Partial<ListedTransaction> = {}): ListedTransaction {
  return {
    id: 't1',
    type: 'EXPENSE',
    amount: 45000,
    date: '2026-09-17',
    categoryId: 'c1',
    category: {
      id: 'c1',
      name: 'Alimentación',
      type: 'EXPENSE',
      isDefault: true,
      systemKey: 'FOOD',
      icon: 'TAG' as const,
    },
    paymentMethod: 'DEBIT',
    description: 'Almuerzo',
    flowType: 'REGULAR',
    createdAt: '2026-09-17T15:00:00.000Z',
    ...partial,
  };
}

describe('textos de una fila', () => {
  it('CA-RF06-01 el egreso lleva signo menos y el ingreso signo más, con punto de miles', () => {
    expect(signedAmount(transaction())).toBe('− $ 45.000');
    expect(signedAmount(transaction({ type: 'INCOME', amount: 3400000 }))).toBe('+ $ 3.400.000');
    expect(signedAmount(transaction({ amount: 500 }))).toBe('− $ 500');
  });

  it('CA-RF06-01 con nota, la nota es el título y "Categoría · Método" el detalle', () => {
    expect(transactionTitle(transaction())).toBe('Almuerzo');
    expect(transactionSubtitle(transaction())).toBe('Alimentación · Tarjeta débito');
  });

  it('CA-RF06-02 sin nota, la categoría es el título y el detalle solo trae el método', () => {
    const withoutNote = transaction({ description: '', paymentMethod: 'CASH' });

    expect(transactionTitle(withoutNote)).toBe('Alimentación');
    expect(transactionSubtitle(withoutNote)).toBe('Efectivo');
  });

  it('CA-RF06-03 cada método de pago se lee con su nombre cotidiano', () => {
    const details = (paymentMethod: ListedTransaction['paymentMethod']) =>
      transactionSubtitle(transaction({ paymentMethod }));

    expect(details('CASH')).toBe('Alimentación · Efectivo');
    expect(details('DEBIT')).toBe('Alimentación · Tarjeta débito');
    expect(details('TRANSFER')).toBe('Alimentación · Transferencia');
    expect(details('CREDIT_CARD')).toBe('Alimentación · Tarjeta crédito');
  });

  it('CA-RF06-04 los montos se redondean al peso al mostrarlos', () => {
    expect(signedAmount(transaction({ amount: 45000.6 }))).toBe('− $ 45.001');
    expect(signedAmount(transaction({ amount: 45000.4 }))).toBe('− $ 45.000');
  });

  it('CA-RF06-06 sin nota ni categoría el título es "Sin categoría" y el detalle solo el método', () => {
    const orphan = transaction({ description: '', category: null, paymentMethod: 'CASH' });

    expect(transactionTitle(orphan)).toBe('Sin categoría');
    expect(transactionSubtitle(orphan)).toBe('Efectivo');
  });

  it('CA-RF06-06 con nota pero sin categoría, el detalle solo trae el método', () => {
    const withoutCategory = transaction({ category: null });

    expect(transactionTitle(withoutCategory)).toBe('Almuerzo');
    expect(transactionSubtitle(withoutCategory)).toBe('Tarjeta débito');
  });
});

describe('agrupación por día', () => {
  it('CA-RF06-05 agrupa los movimientos del mismo día y respeta el orden recibido', () => {
    const items = [
      transaction({ id: 'a', date: '2026-09-17' }),
      transaction({ id: 'b', date: '2026-09-17' }),
      transaction({ id: 'c', date: '2026-09-16' }),
      transaction({ id: 'd', date: '2026-09-14' }),
    ];

    const sections = groupByDay(items);

    expect(sections.map((s) => s.date)).toEqual(['2026-09-17', '2026-09-16', '2026-09-14']);
    expect(sections.map((s) => s.data.map((m) => m.id))).toEqual([['a', 'b'], ['c'], ['d']]);
  });

  it('CA-RF06-05 sin movimientos no hay secciones', () => {
    expect(groupByDay([])).toEqual([]);
  });

  it('CA-RF06-05 un día que reaparece tras otro no se reordena', () => {
    const sections = groupByDay([
      transaction({ id: 'a', date: '2026-09-17' }),
      transaction({ id: 'b', date: '2026-09-16' }),
      transaction({ id: 'c', date: '2026-09-17' }),
    ]);

    expect(sections.map((s) => s.date)).toEqual(['2026-09-17', '2026-09-16', '2026-09-17']);
  });
});

describe('fechas de la lista', () => {
  const now = new Date(2026, 8, 17, 15, 30);

  it('CA-RF06-05 los encabezados de día dicen hoy, ayer o solo el día de la semana', () => {
    expect(dayHeading('2026-09-17', now)).toBe('HOY · JUEVES 17 SEP');
    expect(dayHeading('2026-09-16', now)).toBe('AYER · MIÉRCOLES 16 SEP');
    expect(dayHeading('2026-09-14', now)).toBe('LUNES 14 SEP');
  });

  it('CA-RF09-01 los filtros muestran la fecha como dd/mm/aaaa', () => {
    expect(formatDdMmYyyy('2026-09-07')).toBe('07/09/2026');
  });
});
