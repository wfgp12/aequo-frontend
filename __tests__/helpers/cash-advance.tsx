import CashAdvance from '@/app/cash-advance';
import { getInstallmentPreview, type InstallmentPreview } from '@/lib/api/cards';
import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  installmentOf,
  selectInstallments,
  selectCard,
  writeValue,
  wait,
  toDate,
  toSummary,
  monthNext,
  OPTION,
} from './card-purchase';

// Recorridos de la pantalla del avance en efectivo (criterios/05-compra-con-tarjeta.md, CA-RF28-F). Van aparte de
// las ayudas de la compra porque importan la pantalla `app/cash-advance`.

/** Abre el avance, escribe el valor y espera la lista de tarjetas. */
export async function cashAdvanceToCards(value = '500000') {
  const screenView = await render(<CashAdvance />);
  await writeValue(value);
  await screen.findByRole('button', { name: '+ Agregar tarjeta' });
  return screenView;
}

/** Elige la tarjeta y deja que llegue la primera estimación. */
export async function cashAdvanceToInstallments(option = OPTION.visa, value = '500000') {
  const screenView = await cashAdvanceToCards(value);
  await selectCard(option);
  return screenView;
}

export type OptionsOfCashAdvance = {
  card?: string;
  value?: string;
  /** Cuotas fijas (3, 6 o 12); 1 es la que viene elegida. */
  installments?: 1 | 3 | 6 | 12;
  /** Cuántas veces toca "Mes siguiente" (el primer pago parte de noviembre 2026). */
  months?: number;
  response?: InstallmentPreview;
  yesterday?: boolean;
};

const BY_DEFAULT: Required<OptionsOfCashAdvance> = {
  card: OPTION.visa,
  value: '500000',
  installments: 6,
  months: 1,
  response: installmentOf(89741.0851, '2027-05'),
  yesterday: false,
};

/** Recorre el avance hasta el resumen (por defecto: $ 500.000, Visa, 6 cuotas desde diciembre 2026). */
export async function cashAdvanceToTheSummary(options: OptionsOfCashAdvance = {}) {
  const { card, value, installments, months, response, yesterday } = { ...BY_DEFAULT, ...options };
  jest.mocked(getInstallmentPreview).mockReset().mockResolvedValue(response);
  const screenView = await cashAdvanceToInstallments(card, value);
  if (installments !== 1) await selectInstallments(installments);
  if (months) {
    await monthNext(months);
    await wait(400);
  }
  await toDate();
  if (yesterday) await fireEvent.press(screen.getByRole('button', { name: 'Ayer' }));
  await toSummary();
  return screenView;
}
