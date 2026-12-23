import { cardDaysText, cardDebtLoadFailure } from '@/lib/domain/cards';
import { dayAndMonth } from '@/lib/utils/dates';

// Los textos de días y fechas de la deuda de las tarjetas, con el dispositivo en inglés (criteria/05-card-debt.md,
// CA-RF48-F29).
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

describe('Deuda de las tarjetas en inglés', () => {
  it.each([
    [15, 28, 'Statement 15 · Payment 28'],
    [5, null, 'Statement 5'],
    [null, 20, 'Payment 20'],
    [null, null, ''],
  ])('CA-RF48-F29 con corte %s y pago %s dice «%s»', (cutoffDay, paymentDay, expected) => {
    expect(cardDaysText({ cutoffDay, paymentDay })).toBe(expected);
  });

  it.each([
    ['2026-10-28', 'October 28'],
    ['2027-01-05', 'January 5'],
  ])('CA-RF48-F29 %s se dice «%s»', (iso, expected) => {
    expect(dayAndMonth(iso)).toBe(expected);
  });

  it('CA-RF48-F29 el aviso del total sale en inglés y con reintento', () => {
    expect(cardDebtLoadFailure()).toEqual({
      message: "We couldn't load your card debt.",
      retry: true,
    });
  });
});
