import { LimitSheet } from '@/components/budget/limit-sheet';
import { ObligationSheet } from '@/components/budget/obligation-sheet';
import { CardSheet } from '@/components/cards/card-sheet';
import { FixedChargeSheet } from '@/components/cards/fixed-charge-sheet';
import { MonthPayments } from '@/components/cards/month-payments';
import { PurchaseSheet } from '@/components/cards/purchase-sheet';
import { EditCategorySheet } from '@/components/categories/edit-category-sheet';
import { NewCategorySheet } from '@/components/categories/new-category-sheet';
import { IncomeSheet } from '@/components/recurring-incomes/income-sheet';
import { ActualSavingsSheet } from '@/components/savings/actual-savings-sheet';
import { GoalForm } from '@/components/savings/goal-form';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import {
  createFixedObligation,
  deleteBudget,
  deleteFixedObligation,
  payFixedObligation,
  putBudget,
  undoFixedObligationPayment,
  updateFixedObligation,
} from '@/lib/api/budgets';
import {
  createCard,
  createFixedCharge,
  deleteCard,
  deleteCardPayment,
  deleteFixedCharge,
  deletePurchase,
  updateCard,
  updateFixedCharge,
  updatePurchase,
} from '@/lib/api/cards';
import { createCategory, deleteCategory, renameCategory } from '@/lib/api/categories';
import { putContributionSettings } from '@/lib/api/contributions';
import { deleteDebtPayment, deleteLoan } from '@/lib/api/debts';
import {
  createRecurringIncome,
  deleteRecurringIncome,
  updateRecurringIncome,
} from '@/lib/api/recurring-incomes';
import { createGoal, deleteGoal, saveActualSavings, updateGoal } from '@/lib/api/savings';
import { deleteTransaction, updateTransaction } from '@/lib/api/transactions';
import { deleteAccount } from '@/lib/api/users';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { keys } from './amount';
import { BUDGETS, CATEGORIES, ENERGY, RENT } from './budget-data';
import { NETFLIX, VISA, VISA_ID } from './cards-data';
import { generic, type Failure, type Verb } from './feedback';
import { DAD } from './loans';
import { ADVANCE, FRIDGE } from './purchases';
import { fill } from './recurring';
import { SALARY } from './recurring-data';
import { setRouteParams } from './router-mock';

// Cada acción de guardar, editar y eliminar de la tabla de criteria/26-save-feedback.md. No es una prueba. El archivo
// que lo use simula los adaptadores, `expo-router` y `@/lib/session/session`.

export const handlers = { onClose: jest.fn(), onChanged: jest.fn(), onCreated: jest.fn() };

export const PET = {
  id: 'u-pets',
  name: 'Mascotas',
  type: 'EXPENSE' as const,
  isDefault: false,
  systemKey: null,
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};
export const LUNCH = {
  id: 't-a',
  type: 'EXPENSE' as const,
  amount: 45000,
  date: '2026-09-17',
  categoryId: 'c-food',
  category: CATEGORIES[0],
  paymentMethod: 'DEBIT' as const,
  description: 'Almuerzo',
  flowType: 'REGULAR' as const,
  createdAt: '2026-09-17T15:00:00.000Z',
};
const CARD_PAYMENT = {
  id: 'pago-1',
  cardId: VISA_ID,
  value: 100000,
  date: '2026-11-15',
  paymentMethod: 'TRANSFER' as const,
  description: 'Pago de tarjeta',
  createdAt: '2026-11-15T17:00:00.000Z',
};
export const GOAL = {
  id: 'goal-1',
  goalType: 'FIXED_AMOUNT' as const,
  targetValue: 500000,
  period: '2026-12',
};

export const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole('button', { name }));
const write = (label: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(label), value);
/** El botón que confirma, dentro de la pregunta. */
export const confirmIn = (question: string, name = 'Eliminar') =>
  fireEvent.press(within(screen.getByLabelText(question)).getByRole('button', { name }));

export type Action = {
  name: string;
  /** El adaptador que escribe. */
  write: () => jest.Mock;
  /** Pinta y deja a un toque de enviar (al eliminar, con la pregunta abierta). */
  ready: () => Promise<void>;
  send: () => Promise<unknown>;
  toast: string;
  fail: Failure;
  verb: Verb;
};

const sheet = async (element: ReactElement) => {
  await render(element);
};

// --- Crear: cada una manda su Idempotency-Key ---

export const CREATES: Action[] = [
  {
    name: 'la categoría nueva',
    write: () => jest.mocked(createCategory) as jest.Mock,
    ready: async () => {
      await sheet(<NewCategorySheet type="EXPENSE" {...handlers} />);
      await write('Nombre', 'Mascotas');
    },
    send: () => press('Guardar'),
    toast: 'Categoría guardada',
    fail: generic('No pudimos guardar la categoría. Revisa el nombre e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'la tarjeta nueva',
    write: () => jest.mocked(createCard) as jest.Mock,
    ready: async () => {
      await sheet(<CardSheet card={null} {...handlers} />);
      await write('Alias', 'Nu');
      await write('Tasa de interés E.A.', '28');
    },
    send: () => press('Guardar tarjeta'),
    toast: 'Tarjeta guardada',
    fail: generic('No pudimos guardar tu tarjeta. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el cargo fijo nuevo',
    write: () => jest.mocked(createFixedCharge) as jest.Mock,
    ready: async () => {
      await sheet(<FixedChargeSheet cardId={VISA_ID} charge={null} {...handlers} />);
      await write('Descripción', 'Netflix');
      await write('Monto en pesos', keys('45000'));
    },
    send: () => press('Guardar cargo fijo'),
    toast: 'Cargo fijo guardado',
    fail: generic('No pudimos guardar el cargo fijo. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el gasto fijo nuevo',
    write: () => jest.mocked(createFixedObligation) as jest.Mock,
    ready: async () => {
      await sheet(<ObligationSheet obligation={null} month="2026-12" {...handlers} />);
      await fireEvent.changeText(screen.getByPlaceholderText('Ej: Arriendo'), 'Internet');
      await fireEvent.press(screen.getByText('Elegir categoría'));
      await fireEvent.press(await screen.findByRole('button', { name: 'Servicios' }));
      await write('Monto en pesos', keys('80000'));
    },
    send: () => press('Guardar'),
    toast: 'Gasto fijo guardado',
    fail: generic('No pudimos guardar tu gasto fijo. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el pago del gasto fijo',
    write: () => jest.mocked(payFixedObligation) as jest.Mock,
    ready: async () => {
      await sheet(<ObligationSheet obligation={ENERGY} month="2026-12" {...handlers} />);
      await press('Marcar como pagado');
      await fireEvent.press(screen.getByText('Registrar el pago ahora'));
      await press('Efectivo');
    },
    send: () => press('Guardar pago'),
    toast: 'Pago guardado',
    fail: generic('No pudimos guardar tu pago. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el ingreso recurrente nuevo',
    write: () => jest.mocked(createRecurringIncome) as jest.Mock,
    ready: async () => {
      await sheet(<IncomeSheet income={null} {...handlers} />);
      // El 5 no es hoy en ninguna corrida que importe: sin el aviso de «hoy es el día»
      await fill({ day: new Date().getDate() === 5 ? '6' : '5' });
    },
    send: () => press('Guardar ingreso recurrente'),
    toast: 'Ingreso recurrente guardado',
    fail: generic(
      'No pudimos guardar tu ingreso recurrente. Revisa los datos e inténtalo de nuevo.',
    ),
    verb: 'save',
  },
  {
    name: 'la meta nueva',
    write: () => jest.mocked(createGoal) as jest.Mock,
    ready: async () => {
      await sheet(
        <GoalForm
          initialGoal={null}
          month="2026-12"
          longMonth="diciembre de 2026"
          onGoalChanged={handlers.onChanged}
        />,
      );
      await write('Monto en pesos', keys('500000'));
    },
    send: () => press('Guardar meta'),
    toast: 'Meta guardada.',
    fail: generic('No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo.'),
    verb: 'save',
  },
];

// --- Editar ---

export const EDITS: Action[] = [
  {
    name: 'el movimiento',
    write: () => jest.mocked(updateTransaction) as jest.Mock,
    ready: async () => {
      await sheet(<EditTransactionSheet item={LUNCH} {...handlers} />);
      await fireEvent.changeText(
        screen.getByLabelText(/^(Descripción \(opcional\)|Nota)$/),
        'Almuerzo con Ana',
      );
    },
    send: () => press('Guardar cambios'),
    toast: 'Movimiento guardado',
    fail: generic('No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'la categoría',
    write: () => jest.mocked(renameCategory) as jest.Mock,
    ready: async () => {
      await sheet(<EditCategorySheet category={PET} {...handlers} />);
      await write('Nombre', 'Perros');
    },
    send: () => press('Guardar'),
    toast: 'Categoría guardada',
    fail: generic('No pudimos guardar la categoría. Revisa el nombre e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'la tarjeta',
    write: () => jest.mocked(updateCard) as jest.Mock,
    ready: async () => {
      await sheet(<CardSheet card={VISA} {...handlers} />);
      await write('Alias', 'Visa Oro');
    },
    send: () => press('Guardar tarjeta'),
    toast: 'Tarjeta guardada',
    fail: generic('No pudimos guardar tu tarjeta. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el cargo fijo',
    write: () => jest.mocked(updateFixedCharge) as jest.Mock,
    ready: async () => {
      await sheet(<FixedChargeSheet cardId={VISA_ID} charge={NETFLIX} {...handlers} />);
      await write('Descripción', 'Netflix Premium');
    },
    send: () => press('Guardar cargo fijo'),
    toast: 'Cargo fijo guardado',
    fail: generic('No pudimos guardar el cargo fijo. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'la compra',
    write: () => jest.mocked(updatePurchase) as jest.Mock,
    ready: async () => {
      await sheet(<PurchaseSheet cardId={VISA_ID} purchase={FRIDGE} {...handlers} />);
      await write('Descripción', 'Nevera grande');
    },
    send: () => press('Guardar cambios'),
    toast: 'Compra guardada',
    fail: generic('No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el avance',
    write: () => jest.mocked(updatePurchase) as jest.Mock,
    ready: async () => {
      await sheet(<PurchaseSheet cardId={VISA_ID} purchase={ADVANCE} {...handlers} />);
      await write('Descripción', 'Arreglo de la moto');
    },
    send: () => press('Guardar cambios'),
    toast: 'Avance guardado',
    fail: generic('No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el límite',
    write: () => jest.mocked(putBudget) as jest.Mock,
    ready: async () => {
      await sheet(
        <LimitSheet category={CATEGORIES[0]} budget={BUDGETS[0]} month="2026-12" {...handlers} />,
      );
      await write('Monto en pesos', keys('700000'));
    },
    send: () => press('Guardar'),
    toast: 'Límite guardado',
    fail: generic('No pudimos guardar el límite. Revisa el valor e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el gasto fijo',
    write: () => jest.mocked(updateFixedObligation) as jest.Mock,
    ready: async () => {
      await sheet(<ObligationSheet obligation={ENERGY} month="2026-12" {...handlers} />);
      await fireEvent.changeText(screen.getByPlaceholderText('Ej: Arriendo'), 'Luz');
    },
    send: () => press('Guardar'),
    toast: 'Gasto fijo guardado',
    fail: generic('No pudimos guardar tu gasto fijo. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el ingreso recurrente',
    write: () => jest.mocked(updateRecurringIncome) as jest.Mock,
    ready: async () => {
      await sheet(<IncomeSheet income={SALARY} {...handlers} />);
      await fireEvent.changeText(screen.getByPlaceholderText('Ej: Salario'), 'Sueldo');
    },
    send: () => press('Guardar ingreso recurrente'),
    toast: 'Ingreso recurrente guardado',
    fail: generic(
      'No pudimos guardar tu ingreso recurrente. Revisa los datos e inténtalo de nuevo.',
    ),
    verb: 'save',
  },
  {
    name: 'la meta',
    write: () => jest.mocked(updateGoal) as jest.Mock,
    ready: async () => {
      await sheet(
        <GoalForm
          initialGoal={GOAL as never}
          month="2026-12"
          longMonth="diciembre de 2026"
          onGoalChanged={handlers.onChanged}
        />,
      );
      await write('Monto en pesos', keys('600000'));
    },
    send: () => press('Guardar meta'),
    toast: 'Meta guardada.',
    fail: generic('No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo.'),
    verb: 'save',
  },
  {
    name: 'el ahorro anotado',
    write: () => jest.mocked(saveActualSavings) as jest.Mock,
    ready: async () => {
      await sheet(<ActualSavingsSheet period="2026-08" actualSavings={250000} {...handlers} />);
      await write('Monto en pesos', keys('300000'));
    },
    send: () => press('Guardar ahorro'),
    toast: 'Ahorro guardado',
    fail: generic('No pudimos guardar tu ahorro. Inténtalo de nuevo en unos minutos.'),
    verb: 'save',
  },
  {
    name: 'la seguridad social',
    write: () => jest.mocked(putContributionSettings) as jest.Mock,
    ready: async () => {
      const Contributions = require('@/app/contributions').default;
      await sheet(<Contributions />);
      await fireEvent.changeText(await screen.findByLabelText('% Salud'), '5');
    },
    send: () => press('Guardar configuración'),
    toast: 'Configuración guardada. Se aplica también a los meses que ya pasaron.',
    fail: generic('No pudimos guardar tu configuración. Revisa los datos e inténtalo de nuevo.'),
    verb: 'save',
  },
];

/** Un interruptor de la lista: cambia sin hoja ni pregunta, y no envía nada escrito. */
export const TOGGLE: Action = {
  name: 'el interruptor del ingreso recurrente',
  write: () => jest.mocked(updateRecurringIncome) as jest.Mock,
  ready: async () => {
    const RecurringIncomes = require('@/app/recurring-incomes').default;
    await sheet(<RecurringIncomes />);
    await screen.findByRole('switch', { name: 'Salario' });
  },
  send: () => fireEvent(screen.getByRole('switch', { name: 'Salario' }), 'valueChange', false),
  toast: 'Ingreso recurrente guardado',
  fail: generic('No pudimos cambiar el ingreso recurrente. Inténtalo de nuevo en unos minutos.'),
  verb: 'change',
};

// --- Eliminar, quitar, borrar y deshacer ---

type Removal = Action & { question: string };

const removal = (
  name: string,
  write: () => jest.Mock,
  open: () => Promise<unknown>,
  [question, confirm]: [string, string?],
  toast: string,
  fail: Failure,
  verb: Verb = 'remove',
): Removal => ({
  name,
  write,
  ready: async () => {
    await open();
  },
  send: () => confirmIn(question, confirm),
  question,
  toast,
  fail,
  verb,
});

const inSheet = (element: ReactElement, ask: string) => async () => {
  await sheet(element);
  await press(ask);
};

const loanDetail = (ask: string) => async () => {
  setRouteParams({ id: DAD.id, name: DAD.creditor });
  const Detail = require('@/app/loans/[id]').default;
  await sheet(<Detail />);
  await fireEvent.press(await screen.findByRole('button', { name: ask }));
};

const LATER = 'Inténtalo de nuevo en unos minutos.';

export const REMOVALS: Removal[] = [
  removal(
    'el movimiento',
    () => jest.mocked(deleteTransaction) as jest.Mock,
    inSheet(<EditTransactionSheet item={LUNCH} {...handlers} />, 'Eliminar movimiento'),
    ['¿Eliminar este movimiento?'],
    'Movimiento eliminado',
    generic(`No pudimos eliminar el movimiento. ${LATER}`),
  ),
  removal(
    'la categoría',
    () => jest.mocked(deleteCategory) as jest.Mock,
    inSheet(<EditCategorySheet category={PET} {...handlers} />, 'Eliminar categoría'),
    ['¿Eliminar "Mascotas"?'],
    'Categoría eliminada',
    generic(`No pudimos eliminar la categoría. ${LATER}`),
  ),
  removal(
    'la tarjeta',
    () => jest.mocked(deleteCard) as jest.Mock,
    inSheet(<CardSheet card={VISA} {...handlers} />, 'Eliminar tarjeta'),
    ['¿Eliminar esta tarjeta?'],
    'Tarjeta eliminada',
    { title: 'No pudimos eliminarla', action: LATER },
    'removeCard',
  ),
  removal(
    'el cargo fijo',
    () => jest.mocked(deleteFixedCharge) as jest.Mock,
    inSheet(
      <FixedChargeSheet cardId={VISA_ID} charge={NETFLIX} {...handlers} />,
      'Eliminar cargo fijo',
    ),
    ['¿Eliminar este cargo fijo?'],
    'Cargo fijo eliminado',
    generic(`No pudimos eliminar el cargo fijo. ${LATER}`),
  ),
  removal(
    'la compra',
    () => jest.mocked(deletePurchase) as jest.Mock,
    inSheet(<PurchaseSheet cardId={VISA_ID} purchase={FRIDGE} {...handlers} />, 'Eliminar compra'),
    ['¿Eliminar esta compra?'],
    'Compra eliminada',
    generic(`No pudimos eliminar la compra. ${LATER}`),
  ),
  removal(
    'el avance',
    () => jest.mocked(deletePurchase) as jest.Mock,
    inSheet(<PurchaseSheet cardId={VISA_ID} purchase={ADVANCE} {...handlers} />, 'Eliminar avance'),
    ['¿Eliminar este avance?'],
    'Avance eliminado',
    generic(`No pudimos eliminar el avance. ${LATER}`),
  ),
  removal(
    'el pago de la tarjeta',
    () => jest.mocked(deleteCardPayment) as jest.Mock,
    async () => {
      await sheet(
        <MonthPayments
          cardId={VISA_ID}
          month="2026-11"
          payments={[CARD_PAYMENT]}
          onChanged={handlers.onChanged}
        />,
      );
      await press(/^Eliminar el pago de/);
    },
    ['¿Eliminar este pago?'],
    'Pago eliminado',
    generic(`No pudimos eliminar el pago. ${LATER}`),
  ),
  removal(
    'el abono',
    () => jest.mocked(deleteDebtPayment) as jest.Mock,
    loanDetail(`Eliminar el abono de $ 100.000, 15 de noviembre de 2026`),
    ['¿Eliminar este abono?'],
    'Abono eliminado',
    generic(`No pudimos eliminar el abono. ${LATER}`),
  ),
  removal(
    'el préstamo',
    () => jest.mocked(deleteLoan) as jest.Mock,
    loanDetail(`Eliminar el préstamo de $ 200.000, 20 de septiembre de 2026`),
    ['¿Eliminar este préstamo?'],
    'Préstamo eliminado',
    generic(`No pudimos eliminar el préstamo. ${LATER}`),
  ),
  removal(
    'el límite',
    () => jest.mocked(deleteBudget) as jest.Mock,
    inSheet(
      <LimitSheet category={CATEGORIES[0]} budget={BUDGETS[0]} month="2026-12" {...handlers} />,
      'Quitar límite',
    ),
    ['¿Quitar este límite?'],
    'Límite quitado',
    generic(`No pudimos quitar el límite. ${LATER}`),
    'takeOut',
  ),
  removal(
    'el gasto fijo del mes',
    () => jest.mocked(deleteFixedObligation) as jest.Mock,
    inSheet(
      <ObligationSheet obligation={ENERGY} month="2026-12" {...handlers} />,
      'Quitar de este mes',
    ),
    ['¿Quitar este gasto fijo?'],
    'Gasto fijo quitado',
    generic(`No pudimos quitar el gasto fijo. ${LATER}`),
    'takeOut',
  ),
  removal(
    'el pago de un gasto fijo (deshacer)',
    () => jest.mocked(undoFixedObligationPayment) as jest.Mock,
    inSheet(
      <ObligationSheet obligation={RENT} month="2026-12" {...handlers} />,
      'Deshacer el pago',
    ),
    ['¿Deshacer el pago?', 'Deshacer el pago'],
    'Pago deshecho',
    generic(`No pudimos deshacer el pago. ${LATER}`),
    'undo',
  ),
  removal(
    'el ingreso recurrente',
    () => jest.mocked(deleteRecurringIncome) as jest.Mock,
    inSheet(<IncomeSheet income={SALARY} {...handlers} />, 'Eliminar ingreso recurrente'),
    ['¿Eliminar este ingreso recurrente?'],
    'Ingreso recurrente eliminado',
    generic(`No pudimos eliminar el ingreso recurrente. ${LATER}`),
  ),
  removal(
    'la meta',
    () => jest.mocked(deleteGoal) as jest.Mock,
    inSheet(
      <GoalForm
        initialGoal={GOAL as never}
        month="2026-12"
        longMonth="diciembre de 2026"
        onGoalChanged={handlers.onChanged}
      />,
      'Quitar meta',
    ),
    ['¿Quitar tu meta de ahorro?', 'Quitar'],
    'Meta quitada.',
    generic(`No pudimos quitar tu meta. ${LATER}`),
    'takeOut',
  ),
  removal(
    'lo anotado del ahorro',
    () => jest.mocked(saveActualSavings) as jest.Mock,
    inSheet(
      <ActualSavingsSheet period="2026-08" actualSavings={250000} {...handlers} />,
      'Borrar lo anotado',
    ),
    ['¿Borrar lo anotado?'],
    'Anotación borrada',
    generic(`No pudimos borrar lo anotado. ${LATER}`),
    'erase',
  ),
  removal(
    'la cuenta',
    () => jest.mocked(deleteAccount) as jest.Mock,
    async () => {
      const Profile = require('@/app/profile').default;
      await sheet(<Profile />);
      await fireEvent.press(await screen.findByText('Eliminar mi cuenta'));
      await write('Escribe ELIMINAR para confirmar', 'ELIMINAR');
    },
    ['¿Eliminar tu cuenta?'],
    'Cuenta eliminada',
    generic(`No pudimos eliminar tu cuenta. ${LATER}`),
  ),
];
// El diálogo de la cuenta no se nombra para el lector de pantalla: se confirma por el texto de su botón
REMOVALS[REMOVALS.length - 1].send = () => fireEvent.press(screen.getByText('Eliminar cuenta'));
