import { ApiError } from '@/lib/api/client';
import type { FixedCharge, Card } from '@/lib/api/cards';

// Datos y servidor en memoria para las pruebas de las pantallas de tarjetas y cargos fijos
// (criteria/05-tarjetas-pantallas.md). Los adaptadores se simulan con estas funciones: así las pruebas solo miran
// lo que ve el usuario, sin importar si la pantalla recarga la lista o la actualiza.

const DATES = { createdAt: '2026-09-17T15:00:00.000Z', updatedAt: '2026-09-17T15:00:00.000Z' };

export const VISA_ID = '66a0b3c4d5e6f70012ab34cd';
export const AMEX_ID = '66a0b3c4d5e6f70012ab34ce';

/** Lo que el backend entrega de cupo, días y deuda (criteria/05-card-debt.md): por defecto, sin cupo ni días ni próximo pago. */
export const NO_DEBT_DATA = {
  creditLimit: null,
  cutoffDay: null,
  paymentDay: null,
  availableCredit: null,
  nextPayment: null,
};

export const VISA: Card = {
  id: VISA_ID,
  name: 'Visa Bancolombia',
  effectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: true,
  ...NO_DEBT_DATA,
  // Con decimales a propósito: se muestra «$ 1.234.568» (redondeado al peso solo al mostrar)
  totalDebt: 1234567.89,
  ...DATES,
};
export const AMEX: Card = {
  id: AMEX_ID,
  name: 'Amex',
  effectiveAnnualRate: 0.2421,
  interestFreeSingleInstallment: false,
  ...NO_DEBT_DATA,
  totalDebt: 650000.4,
  ...DATES,
};

/** Una tarjeta con los datos de cupo, días y deuda que se den (los campos nuevos de `Card`, paquete #131). */
/** La deuda de una tarjeta como se ve en pantalla: redondeada al peso, con puntos de mil («$ 1.234.568»). */
export const shownDebt = (card: Card) =>
  `$ ${Math.round(card.totalDebt)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

export const withDebtData = (card: Card, extra: Record<string, unknown>) =>
  ({ ...card, ...extra }) as Card;

export const NETFLIX: FixedCharge = {
  id: 'cargo-1',
  cardId: VISA_ID,
  description: 'Netflix',
  value: 45000,
  active: true,
  ...DATES,
};
export const SPOTIFY: FixedCharge = {
  id: 'cargo-2',
  cardId: VISA_ID,
  description: 'Spotify',
  value: 25000,
  active: true,
  ...DATES,
};
export const GYM: FixedCharge = {
  id: 'cargo-3',
  cardId: VISA_ID,
  description: 'Gimnasio',
  value: 90000,
  active: false,
  ...DATES,
};

const byName = (a: Card, b: Card) => {
  const x = a.name.trim().toLowerCase();
  const y = b.name.trim().toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
};

/** Servidor de tarjetas en memoria: lo que la pantalla guarda o elimina es lo que la lista vuelve a mostrar. */
export function createServerOfCards(initial: Card[]) {
  const server = {
    items: initial.map((t) => ({ ...t })) as Card[],
    sorted: (): Card[] => [...server.items].sort(byName).map((t) => ({ ...t })),
    listMock: async (): Promise<Card[]> => server.sorted(),
    /** GET /tarjetas/:id: la tarjeta tal como está ahora, o 404 si ya no existe (criteria/05-detalle-de-tarjeta.md). */
    getMock: async (id: string): Promise<Card> => {
      const card = server.items.find((t) => t.id === id);
      if (!card) throw new ApiError(404, 'Tarjeta no encontrada');
      return { ...card };
    },
    createMock: async (
      data: Pick<Card, 'name' | 'effectiveAnnualRate' | 'interestFreeSingleInstallment'>,
    ): Promise<Card> => {
      const newItem: Card = {
        id: `nueva-${server.items.length + 1}`,
        ...NO_DEBT_DATA,
        totalDebt: 0,
        ...data,
        ...DATES,
      };
      server.items.push(newItem);
      return { ...newItem };
    },
    updateMock: async (id: string, changes: Partial<Card>): Promise<Card> => {
      const i = server.items.findIndex((t) => t.id === id);
      server.items[i] = { ...server.items[i], ...changes };
      return { ...server.items[i] };
    },
    deleteMock: async (id: string): Promise<void> => {
      server.items = server.items.filter((t) => t.id !== id);
    },
  };
  return server;
}

/** Servidor de cargos fijos en memoria (los cargos salen en el orden en que se crearon). */
export function createServerOfCharges(initial: FixedCharge[]) {
  const server = {
    items: initial.map((c) => ({ ...c })) as FixedCharge[],
    listMock: async (): Promise<FixedCharge[]> => server.items.map((c) => ({ ...c })),
    createMock: async (
      cardId: string,
      data: Pick<FixedCharge, 'description' | 'value' | 'active'>,
    ): Promise<FixedCharge> => {
      const newItem: FixedCharge = {
        id: `nuevo-${server.items.length + 1}`,
        cardId,
        ...data,
        ...DATES,
      };
      server.items.push(newItem);
      return { ...newItem };
    },
    updateMock: async (
      _cardId: string,
      id: string,
      changes: Partial<FixedCharge>,
    ): Promise<FixedCharge> => {
      const i = server.items.findIndex((c) => c.id === id);
      server.items[i] = { ...server.items[i], ...changes };
      return { ...server.items[i] };
    },
    deleteMock: async (_cardId: string, id: string): Promise<void> => {
      server.items = server.items.filter((c) => c.id !== id);
    },
  };
  return server;
}
