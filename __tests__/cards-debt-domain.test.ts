import { cardDaysText, cardDebtLoadFailure, cardFields, parseCard } from '@/lib/domain/cards';
import { dayAndMonth } from '@/lib/utils/dates';
import { VISA, withDebtData } from './helpers/cards-data';

// Las reglas del cupo, los días y la deuda de una tarjeta, directas, sin la pantalla (criteria/05-card-debt.md,
// CA-RF48-F06 a F11, F14, F18 y F24). El idioma es el español.

const EMPTY_FIELDS = cardFields(null);
const written = (extra: Partial<ReturnType<typeof cardFields>> = {}) => ({
  ...EMPTY_FIELDS,
  alias: 'Visa',
  rate: '29,21',
  ...extra,
});
const DAY_NOTICE = 'El día debe estar entre 1 y 31.';

describe('cardDaysText', () => {
  it.each([
    [15, 28, 'Corte 15 · Pago 28'],
    [1, 31, 'Corte 1 · Pago 31'],
    [5, null, 'Corte 5'],
    [null, 20, 'Pago 20'],
    [null, null, ''],
  ])('CA-RF48-F14 con corte %s y pago %s dice «%s»', (cutoffDay, paymentDay, expected) => {
    expect(cardDaysText({ cutoffDay, paymentDay })).toBe(expected);
  });
});

describe('cardFields', () => {
  it('CA-RF48-F06 una tarjeta nueva abre todo vacío', () => {
    expect(EMPTY_FIELDS).toEqual({
      alias: '',
      rate: '',
      singleInstallment: false,
      creditLimit: '',
      cutoffDay: '',
      paymentDay: '',
    });
  });

  it('CA-RF48-F09 una tarjeta con cupo y días los abre como texto', () => {
    const fields = cardFields(
      withDebtData(VISA, { creditLimit: 2500000, cutoffDay: 15, paymentDay: 28 }),
    );

    expect(fields).toMatchObject({ creditLimit: '2500000', cutoffDay: '15', paymentDay: '28' });
  });

  it.each([
    [1500000.5, '1500000.5'],
    [1500000.4, '1500000.4'],
    [0, '0'],
    [null, ''],
  ])('CA-RF48-F09 un cupo guardado de %s se abre como «%s»', (creditLimit, expected) => {
    expect(cardFields(withDebtData(VISA, { creditLimit })).creditLimit).toBe(expected);
  });

  it('CA-RF48-F09 los días en null se abren vacíos', () => {
    expect(cardFields(withDebtData(VISA, { cutoffDay: null, paymentDay: null }))).toMatchObject({
      cutoffDay: '',
      paymentDay: '',
    });
  });
});

describe('parseCard', () => {
  it('CA-RF48-F07 sin cupo ni días el cuerpo es el de siempre: alias, tasa y cuota única', () => {
    const result = parseCard(written(), EMPTY_FIELDS);

    expect(result).toEqual({
      data: { name: 'Visa', effectiveAnnualRate: 0.2921, interestFreeSingleInstallment: false },
    });
  });

  it('CA-RF48-F07 el cupo y los días llenados viajan como número', () => {
    const result = parseCard(
      written({ creditLimit: '2500000', cutoffDay: '15', paymentDay: '28' }),
      EMPTY_FIELDS,
    );

    expect(result).toEqual({
      data: {
        name: 'Visa',
        effectiveAnnualRate: 0.2921,
        interestFreeSingleInstallment: false,
        creditLimit: 2500000,
        cutoffDay: 15,
        paymentDay: 28,
      },
    });
  });

  it('CA-RF48-F10 lo que no cambió no viaja, aunque el cupo guardado tuviera decimales', () => {
    const initial = cardFields(
      withDebtData(VISA, { creditLimit: 1500000.5, cutoffDay: 15, paymentDay: 28 }),
    );

    const result = parseCard({ ...initial, alias: 'Visa Oro' }, initial);

    expect(result).toEqual({
      data: {
        name: 'Visa Oro',
        effectiveAnnualRate: 0.2921,
        interestFreeSingleInstallment: true,
      },
    });
  });

  it.each([
    ['creditLimit', '3000000', 3000000],
    ['cutoffDay', '20', 20],
    ['paymentDay', '10', 10],
  ] as const)('CA-RF48-F10 si cambia solo %s viaja ese como número', (field, text, expected) => {
    const initial = cardFields(
      withDebtData(VISA, { creditLimit: 2500000, cutoffDay: 15, paymentDay: 28 }),
    );

    const result = parseCard({ ...initial, [field]: text }, initial);

    expect(result).toMatchObject({ data: { [field]: expected } });
    const keys = Object.keys((result as { data: object }).data);
    expect(keys.filter((key) => ['creditLimit', 'cutoffDay', 'paymentDay'].includes(key))).toEqual([
      field,
    ]);
  });

  it.each(['creditLimit', 'cutoffDay', 'paymentDay'] as const)(
    'CA-RF48-F11 vaciar %s que tenía dato envía null y nada de los demás',
    (field) => {
      const initial = cardFields(
        withDebtData(VISA, { creditLimit: 2500000, cutoffDay: 15, paymentDay: 28 }),
      );

      const result = parseCard({ ...initial, [field]: '' }, initial);

      expect(result).toMatchObject({ data: { [field]: null } });
      const keys = Object.keys((result as { data: object }).data);
      expect(
        keys.filter((key) => ['creditLimit', 'cutoffDay', 'paymentDay'].includes(key)),
      ).toEqual([field]);
    },
  );

  it('CA-RF48-F11 un cupo guardado en 0: vaciarlo envía null, dejarlo no envía nada y escribir 0 sobre vacío envía 0', () => {
    const saved = cardFields(withDebtData(VISA, { creditLimit: 0 }));

    expect(parseCard({ ...saved, creditLimit: '' }, saved)).toMatchObject({
      data: { creditLimit: null },
    });
    expect(parseCard(saved, saved)).not.toHaveProperty('data.creditLimit');
    expect(parseCard(written({ creditLimit: '0' }), EMPTY_FIELDS)).toMatchObject({
      data: { creditLimit: 0 },
    });
  });

  it.each(['0', '32', '99'])(
    'CA-RF48-F08 el día %s da el aviso y no hay datos (corte o pago)',
    (day) => {
      expect(parseCard(written({ cutoffDay: day }), EMPTY_FIELDS)).toEqual({ error: DAY_NOTICE });
      expect(parseCard(written({ paymentDay: day }), EMPTY_FIELDS)).toEqual({ error: DAY_NOTICE });
    },
  );

  it.each(['1', '9', '31'])('CA-RF48-F08 el día %s es válido', (day) => {
    expect(parseCard(written({ cutoffDay: day, paymentDay: day }), EMPTY_FIELDS)).toMatchObject({
      data: { cutoffDay: Number(day), paymentDay: Number(day) },
    });
  });

  it('CA-RF48-F08 un día en 0 que ya venía guardado también se avisa (no se envía lo inválido)', () => {
    const odd = { ...EMPTY_FIELDS, cutoffDay: '0' };

    expect(parseCard(written({ cutoffDay: '0' }), odd)).toEqual({ error: DAY_NOTICE });
  });

  it('CA-RF24-F25 el alias y la tasa se siguen validando antes que los días', () => {
    expect(parseCard(written({ alias: '  ', cutoffDay: '40' }), EMPTY_FIELDS)).toEqual({
      error: expect.not.stringContaining('día'),
    });
    expect(parseCard(written({ rate: '', cutoffDay: '40' }), EMPTY_FIELDS)).toEqual({
      error: expect.not.stringContaining('día'),
    });
  });
});

describe('cardDebtLoadFailure', () => {
  it('CA-RF48-F18 da el aviso corto y con reintento, sin texto técnico', () => {
    expect(cardDebtLoadFailure()).toEqual({
      message: 'No pudimos cargar tu deuda en tarjetas.',
      retry: true,
    });
  });
});

describe('dayAndMonth', () => {
  it.each([
    ['2026-10-28', '28 de octubre'],
    ['2027-01-05', '5 de enero'],
    ['2026-03-01', '1 de marzo'],
    ['2026-12-31', '31 de diciembre'],
  ])('CA-RF48-F24 %s se dice «%s», sin año ni cero a la izquierda', (iso, expected) => {
    expect(dayAndMonth(iso)).toBe(expected);
  });
});
