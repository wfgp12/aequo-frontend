import type { PurchaseData } from '@/lib/api/cards';
import type { Category, TransactionType } from '@/lib/api/categories';
import { ApiError } from '@/lib/api/client';
import type { NewTransaction } from '@/lib/api/transactions';
import type { CardChoice } from '@/lib/domain/cards';
import { isKeyReused } from '@/lib/domain/errors';
import type { PaymentMethodOption } from '@/lib/domain/payment-methods';
import { t } from '@/lib/domain/texts';
import { today } from '@/lib/utils/dates';

// El borrador del registro: lo escrito y no guardado, y el envío del que todavía no se sabe el final.

export type Step = 'amount' | 'category' | 'method' | 'card' | 'installments' | 'date' | 'note';

export type TransactionData = {
  value: string;
  category: Category | null;
  method: PaymentMethodOption['value'] | null;
  date: string;
  description: string;
  choice: CardChoice;
};

/** El último envío sin éxito confirmado: con él, reintentar lo mismo no duplica. */
export type Attempt = {
  key: string;
  /** Lo enviado, como texto; null si esa clave ya no sirve. */
  request: string | null;
  firstSentAt: number;
  /** Puede que ya se haya guardado. */
  unconfirmed: boolean;
  /** La duda es de una clave anterior: con esta el backend no tiene nada guardado. */
  otherKeyDoubt?: boolean;
  /** Fue una compra con tarjeta: cambia dónde se manda a revisar. */
  purchase: boolean;
  /** La tarjeta de esa compra. */
  cardId?: string;
};

/** El aviso de que puede estar guardado. */
export const doubtText = ({ purchase }: Attempt) =>
  t(purchase ? 'maybeSavedPurchase' : 'maybeSavedTransaction');

// El backend recuerda la clave 24 horas: se deja de reutilizar una hora antes
const KEY_LIFETIME_MS = 23 * 3600_000;

export const isKeyExpired = (firstSentAt: number, now: number) =>
  now - firstSentAt >= KEY_LIFETIME_MS;

/** Sin un rechazo claro del backend, puede que el registro ya exista. */
export const isUnconfirmedFailure = (e: unknown) =>
  !(e instanceof ApiError) || e.status >= 500 || e.status === 409 || isKeyReused(e);

/**
 * La clave se conserva, contando desde el primer envío hasta que caduca, mientras se envíe lo mismo o el backend pueda
 * tenerla guardada: cambiar un dato no puede crear un segundo registro sin avisar.
 */
export function nextAttempt(
  previous: Attempt | null,
  request: string,
  cardId: string | undefined,
  now: number,
  newKey: () => string,
): Attempt {
  const alive =
    previous && previous.request !== null && !isKeyExpired(previous.firstSentAt, now)
      ? previous
      : null;
  // Puede estar ocupada: lo que hay que revisar es su primer envío
  const held = alive?.unconfirmed && !alive.otherKeyDoubt ? alive : null;
  const reused = held ?? (alive?.request === request ? alive : null);
  // Mientras está en camino cuenta como sin confirmar: la app puede recargarse antes de la respuesta
  return {
    key: reused?.key ?? newKey(),
    request,
    firstSentAt: reused?.firstSentAt ?? now,
    unconfirmed: true,
    purchase: held ? held.purchase : cardId !== undefined,
    cardId: held ? held.cardId : cardId,
  };
}

/** Un rechazo posterior no borra la duda sobre un envío anterior sin confirmar. */
export function failedAttempt(attempt: Attempt, previous: Attempt | null, e: unknown): Attempt {
  const unconfirmed = isUnconfirmedFailure(e);
  const doubtful = previous?.unconfirmed ? previous : null;
  // Tras un rechazo claro el aviso sigue hablando del envío dudoso
  const inherited = unconfirmed ? null : doubtful;
  const { purchase, cardId } = inherited ?? attempt;
  return {
    ...attempt,
    request: isKeyReused(e) ? null : attempt.request,
    unconfirmed: unconfirmed || doubtful !== null,
    otherKeyDoubt:
      inherited !== null && (inherited.key !== attempt.key || Boolean(inherited.otherKeyDoubt)),
    purchase,
    cardId,
  };
}

export type SaveRequest =
  { transaction: NewTransaction } | { cardId: string; purchase: PurchaseData };

/** El método del último registro y, si fue con tarjeta y todavía existe, la tarjeta. */
export type Proposal = { paymentMethod: TransactionData['method']; card: CardChoice['card'] };

/** El registro con la propuesta puesta; el mismo objeto si no hay nada que proponer. */
export function withProposal(data: TransactionData, proposal: Proposal | null): TransactionData {
  if (data.method || !proposal?.paymentMethod) return data;
  const choice = { ...data.choice, card: data.choice.card ?? proposal.card };
  return { ...data, method: proposal.paymentMethod, choice };
}

/** Lo que se envía al guardar; null mientras falte algo (sin un valor mayor que cero no se envía nada). */
export function requestFor(
  type: TransactionType,
  { value, category, method, date, description, choice }: TransactionData,
): SaveRequest | null {
  if (!(Number(value) > 0) || !category || !method) return null;
  const note = description.trim();
  if (method === 'CREDIT_CARD') {
    if (!choice.card) return null;
    // Sin nota, la descripción es la categoría: el backend exige una
    const purchase: PurchaseData = {
      description: note || category.name,
      categoryId: category.id,
      value: Number(value),
      installments: Number(choice.installments),
      firstPayment: choice.firstPayment,
      date,
    };
    return { cardId: choice.card.id, purchase };
  }
  return {
    transaction: {
      type,
      amount: Number(value),
      date,
      categoryId: category.id,
      paymentMethod: method,
      // Sin nota no viaja la propiedad `description`
      ...(note ? { description: note } : {}),
    },
  };
}

/** Con algo escrito o elegido hay borrador, y cancelar pregunta antes. */
export const hasInput = (
  { value, category, method, date, description, choice }: TransactionData,
  firstDate: string,
) =>
  [Number(value) > 0, category, method, date !== firstDate, description, choice.card].some(Boolean);

/** El primer paso sin completar; el resumen si están todos. */
export function resumeStep(
  { value, category, method, choice }: TransactionData,
  done: Step[],
): Step {
  const withCard = method === 'CREDIT_CARD';
  const missing: [Step, boolean][] = [
    ['amount', !(Number(value) > 0 && done.includes('amount'))],
    ['category', !category],
    ['method', !method],
    ['card', withCard && !choice.card],
    ['installments', withCard && !done.includes('installments')],
    ['date', !done.includes('date')],
  ];
  return missing.find(([, pending]) => pending)?.[0] ?? 'note';
}

/** La cuota estimada no se guarda: al recuperar se le vuelve a pedir al backend. */
export function encodeForm(data: TransactionData, done: Step[], firstDate: string) {
  // «Hoy» (por defecto o tocado) sigue siendo hoy cuando se recupere
  const isToday = data.date === firstDate || data.date === today();
  return JSON.stringify({
    data: { ...data, choice: { ...data.choice, preview: null } },
    isToday,
    done,
  });
}

// Lo guardado puede estar dañado: entonces es como si no hubiera nada
function parse<T>(text: string | null): T | null {
  try {
    return JSON.parse(text ?? 'null') as T | null;
  } catch {
    return null;
  }
}

export function decodeForm(text: string | null, attempt: Attempt | null) {
  const form = parse<{ data?: TransactionData; isToday?: boolean; done?: Step[] }>(text);
  if (!form?.data?.choice || !Array.isArray(form.done)) return null;
  // Con un envío sin confirmar se conserva la fecha enviada: reintentar sin cambios es el mismo envío
  const date = form.isToday && !attempt?.unconfirmed ? today() : form.data.date;
  return { data: { ...form.data, date }, done: form.done };
}

export function decodeAttempt(text: string | null) {
  const attempt = parse<Attempt>(text);
  return typeof attempt?.key === 'string' ? attempt : null;
}
