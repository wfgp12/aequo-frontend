import { LANGUAGE, type Language } from '@/lib/utils/language';

// Diccionario de la interfaz (ADR-0018): cada clave con sus idiomas juntos.
// Los datos variables van como parámetros y cada frase se escribe completa en cada idioma.

/** Cómo se dice en inglés lo que en español se interpola en los avisos de guardado. */
const THINGS = {
  movimiento: 'transaction',
  compra: 'purchase',
  categoría: 'category',
  tarjeta: 'card',
  meta: 'goal',
  préstamo: 'loan',
  abono: 'payment',
  pago: 'payment',
  avance: 'cash advance',
  'cargo fijo': 'fixed charge',
  'gasto fijo': 'fixed expense',
  'ingreso recurrente': 'recurring income',
};

/** Lo que se puede guardar, con el nombre que se interpola en la frase en español. */
export type Thing = keyof typeof THINGS;

type Purchase = {
  amount: string;
  category: string;
  card: string;
  count: number;
  installment: string;
};

/** El avance en efectivo no tiene categoría. */
type Advance = Omit<Purchase, 'category'>;

type Flow = 'EXPENSE' | 'INCOME';

const categoryNoticeEs = (type: Flow, count: number) => {
  const target = `a la categoría "Otros ${type === 'INCOME' ? 'ingresos' : 'egresos'}".`;
  if (count === 0) return `Lo que hayas anotado con esta categoría no se borra: pasará ${target}`;
  if (count === 1) return `Su movimiento no se borra: pasará ${target}`;
  return `Sus ${count} movimientos no se borran: pasarán ${target}`;
};

const categoryNoticeEn = (type: Flow, count: number) => {
  const target = `to "Other ${type === 'INCOME' ? 'income' : 'expenses'}".`;
  if (count === 0)
    return `Anything you added under this category isn't deleted: it will move ${target}`;
  if (count === 1) return `Its transaction isn't deleted: it will move ${target}`;
  return `Its ${count} transactions aren't deleted: they will move ${target}`;
};

const DICTIONARY = {
  // Comunes
  back: { es: 'Atrás', en: 'Back' },
  goBack: { es: 'Volver', en: 'Back' },
  next: { es: 'Siguiente', en: 'Next' },
  save: { es: 'Guardar', en: 'Save' },
  cancel: { es: 'Cancelar', en: 'Cancel' },
  remove: { es: 'Eliminar', en: 'Delete' },
  close: { es: 'Cerrar', en: 'Close' },
  leaveQuestion: {
    es: '¿Seguro que quieres cancelar?',
    en: 'Are you sure you want to cancel?',
  },
  leaveDetail: {
    es: 'Se borrará lo que habías escrito.',
    en: 'What you had written will be deleted.',
  },
  keepRegistering: { es: 'Seguir registrando', en: 'Keep editing' },
  leave: { es: 'Sí, cancelar', en: 'Yes, cancel' },
  draftRecovered: {
    es: 'Recuperamos lo que estabas escribiendo.',
    en: 'We recovered what you were writing.',
  },
  loadingDraft: {
    es: 'Cargando lo que estabas escribiendo',
    en: 'Loading what you were writing',
  },
  startOver: { es: 'Empezar de nuevo', en: 'Start over' },
  startOverQuestion: { es: '¿Empezar de nuevo?', en: 'Start over?' },
  maybeSavedTransaction: {
    es: 'Puede que ya se haya guardado. Revisa Movimientos antes de guardar.',
    en: 'It may already be saved. Check Transactions before saving.',
  },
  maybeSavedPurchase: {
    es: 'Puede que ya se haya guardado. Revisa el detalle de la tarjeta antes de guardar.',
    en: 'It may already be saved. Check the card details before saving.',
  },
  maybeSavedRecurringIncome: {
    es: 'Puede que ya se haya guardado. Revisa tus ingresos recurrentes antes de guardar.',
    en: 'It may already be saved. Check your recurring income before saving.',
  },
  maybeSavedFixedCharge: {
    es: 'Puede que ya se haya guardado. Revisa tus cargos fijos antes de guardar.',
    en: 'It may already be saved. Check your fixed charges before saving.',
  },
  maybeSavedFixedExpense: {
    es: 'Puede que ya se haya guardado. Revisa tus gastos fijos antes de guardar.',
    en: 'It may already be saved. Check your fixed expenses before saving.',
  },
  alreadySaved: {
    es: 'Ya se había guardado. No creamos otro.',
    en: "It was already saved. We didn't create another one.",
  },
  alreadySavedHint: {
    es: 'Si lo eliminaste o deshiciste, guárdalo otra vez.',
    en: 'If you deleted or undid it, save it again.',
  },
  seeTransactions: { es: 'Ver Movimientos', en: 'View Transactions' },
  seeCard: { es: 'Ver la tarjeta', en: 'View card' },
  registerAnother: { es: 'Registrar otro', en: 'Add another' },
  retry: { es: 'Reintentar', en: 'Try again' },
  income: { es: 'Ingreso', en: 'Income' },
  expense: { es: 'Egreso', en: 'Expense' },
  cash: { es: 'Efectivo', en: 'Cash' },
  debitCard: { es: 'Tarjeta débito', en: 'Debit card' },
  creditCard: { es: 'Tarjeta crédito', en: 'Credit card' },
  creditCardTitle: { es: 'Tarjeta de crédito', en: 'Credit card' },
  transfer: { es: 'Transferencia', en: 'Bank transfer' },
  today: { es: 'Hoy', en: 'Today' },
  yesterday: { es: 'Ayer', en: 'Yesterday' },
  otherDate: { es: 'Otra fecha', en: 'Another date' },
  networkError: {
    es: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
    en: "We can't reach the server. Check your internet connection and try again.",
  },

  // Avisos al guardar y eliminar: la ventana de fallo y el aviso breve
  gotIt: { es: 'Entendido', en: 'Got it' },
  whatYouCanDo: { es: 'Qué puedes hacer:', en: 'What you can do:' },
  noConnection: { es: 'No hay conexión con el servidor.', en: "We can't reach the server." },
  checkInternet: { es: 'Revisa tu internet.', en: 'Check your internet connection.' },
  stillThere: { es: 'Lo que escribiste sigue ahí.', en: 'What you wrote is still there.' },
  couldNot: {
    es: {
      save: 'No pudimos guardar',
      remove: 'No pudimos eliminar',
      removeCard: 'No pudimos eliminarla',
      takeOut: 'No pudimos quitar',
      erase: 'No pudimos borrar',
      undo: 'No pudimos deshacer',
      change: 'No pudimos cambiar',
    },
    en: {
      save: "We couldn't save",
      remove: "We couldn't delete",
      removeCard: "We couldn't delete it",
      takeOut: "We couldn't remove",
      erase: "We couldn't delete",
      undo: "We couldn't undo",
      change: "We couldn't change",
    },
  },
  transactionSavedToast: { es: 'Movimiento guardado', en: 'Transaction saved' },
  transactionDeletedToast: { es: 'Movimiento eliminado', en: 'Transaction deleted' },
  categorySavedToast: { es: 'Categoría guardada', en: 'Category saved' },
  categoryDeletedToast: { es: 'Categoría eliminada', en: 'Category deleted' },
  cardSavedToast: { es: 'Tarjeta guardada', en: 'Card saved' },
  cardDeletedToast: { es: 'Tarjeta eliminada', en: 'Card deleted' },
  chargeSavedToast: { es: 'Cargo fijo guardado', en: 'Fixed charge saved' },
  chargeDeletedToast: { es: 'Cargo fijo eliminado', en: 'Fixed charge deleted' },
  purchaseSavedToast: { es: 'Compra guardada', en: 'Purchase saved' },
  purchaseDeletedToast: { es: 'Compra eliminada', en: 'Purchase deleted' },
  advanceSavedToast: { es: 'Avance guardado', en: 'Cash advance saved' },
  advanceDeletedToast: { es: 'Avance eliminado', en: 'Cash advance deleted' },
  cardPaymentDeletedToast: { es: 'Pago eliminado', en: 'Payment deleted' },
  debtPaymentDeletedToast: { es: 'Abono eliminado', en: 'Payment deleted' },
  loanDeletedToast: { es: 'Préstamo eliminado', en: 'Loan deleted' },
  limitSavedToast: { es: 'Límite guardado', en: 'Limit saved' },
  limitRemovedToast: { es: 'Límite quitado', en: 'Limit removed' },
  obligationSavedToast: { es: 'Gasto fijo guardado', en: 'Fixed expense saved' },
  obligationRemovedToast: { es: 'Gasto fijo quitado', en: 'Fixed expense removed' },
  paymentSavedToast: { es: 'Pago guardado', en: 'Payment saved' },
  paymentUndoneToast: { es: 'Pago deshecho', en: 'Payment undone' },
  recurringSavedToast: { es: 'Ingreso recurrente guardado', en: 'Recurring income saved' },
  recurringDeletedToast: { es: 'Ingreso recurrente eliminado', en: 'Recurring income deleted' },
  savingsSavedToast: { es: 'Ahorro guardado', en: 'Savings saved' },
  recordedDeletedToast: { es: 'Anotación borrada', en: 'Record deleted' },
  accountDeletedToast: { es: 'Cuenta eliminada', en: 'Account deleted' },

  // Fechas
  weekDays: {
    es: ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'],
    en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  },
  calendarTitle: {
    es: (month: string, year: number) =>
      `${month.charAt(0).toUpperCase()}${month.slice(1)} de ${year}`,
    en: (month: string, year: number) => `${month} ${year}`,
  },
  previousMonth: { es: 'Mes anterior', en: 'Previous month' },
  nextMonth: { es: 'Mes siguiente', en: 'Next month' },

  // Pantalla no encontrada
  notFoundTitle: { es: 'Pantalla no encontrada', en: 'Screen not found' },
  notFoundMessage: { es: 'Esta pantalla no existe.', en: "This screen doesn't exist." },
  backToHome: { es: 'Volver al inicio', en: 'Back to home' },

  // Título de la pestaña del navegador, donde la pantalla no muestra ya ese texto
  signInPage: { es: 'Iniciar sesión', en: 'Sign in' },
  newLoanPage: { es: 'Nuevo préstamo', en: 'New loan' },

  // Inicio de sesión
  tagline: {
    es: 'Tus finanzas claras, sin hojas de cálculo.',
    en: 'Your money made clear, no spreadsheets.',
  },
  continueWithGoogle: { es: 'Continuar con Google', en: 'Continue with Google' },
  dataNotice: {
    es: 'Al continuar aceptas el tratamiento de tus datos.',
    en: 'By continuing, you agree to how we handle your data.',
  },
  useTestSession: { es: 'Entrar con sesión de prueba', en: 'Use test session' },
  accountNotVerified: {
    es: 'No pudimos verificar tu cuenta. Inténtalo de nuevo.',
    en: "We couldn't verify your account. Please try again.",
  },
  signInFailed: {
    es: 'No pudimos iniciar tu sesión. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't sign you in. Please try again in a few minutes.",
  },
  testSessionUnavailable: {
    es: 'La sesión de prueba no está disponible. En el backend revisa NODE_ENV=development y DEV_SESSION_ENABLED=true.',
    en: "The test session isn't available. In the backend, check NODE_ENV=development and DEV_SESSION_ENABLED=true.",
  },

  // Inicio
  greeting: {
    es: (name?: string) => `Hola, ${name ?? ''}`,
    en: (name?: string) => `Hi, ${name ?? ''}`,
  },
  greetingNoName: { es: 'Hola', en: 'Hi' },
  homeBalanceMonth: { es: 'Balance del mes', en: "This month's balance" },
  homeBalancePeriod: { es: 'Balance del periodo', en: 'Balance for the period' },
  homePreviousBalance: {
    es: (month: string, amount: string) => `${month}: ${amount}`,
    en: (month: string, amount: string) => `${month}: ${amount}`,
  },
  homeReceived: {
    es: (amount: string) => `+ ${amount} de dinero recibido`,
    en: (amount: string) => `+ ${amount} received (loans and advances)`,
  },
  homeDebtTitle: { es: 'Deuda pendiente', en: 'Debt you owe' },
  seeCards: { es: 'Ver tarjetas', en: 'See cards' },
  seeLoans: { es: 'Ver préstamos', en: 'See loans' },
  homeSavingsTitle: { es: 'Ahorro del mes', en: "This month's savings" },
  homeSavingsProgress: { es: 'Avance de tu meta de ahorro', en: 'Your savings goal progress' },
  homeSavedOfIncome: {
    es: (percent: string) => `${percent} de ingresos`,
    en: (percent: string) => `${percent} of income`,
  },
  homeNoIncomeBase: {
    es: 'Sin ingresos para calcular el porcentaje',
    en: 'No income to work out the percentage',
  },
  homeGoalProgress: {
    es: (percent: string, goal: string) => `${percent} de la meta de ${goal}`,
    en: (percent: string, goal: string) => `${percent} of your ${goal} goal`,
  },
  setSavingsGoal: { es: 'Definir mi meta de ahorro', en: 'Set my savings goal' },
  seeSavingsGoal: { es: 'Ver mi meta de ahorro', en: 'See my savings goal' },
  homeSeeReports: { es: 'Ver reportes detallados →', en: 'See detailed reports →' },
  homeLatest: { es: 'Últimos movimientos', en: 'Latest transactions' },
  seeAll: { es: 'Ver todos', en: 'See all' },
  homeMonthsOption: {
    es: (count: number) => `${count} meses`,
    en: (count: number) => `${count} months`,
  },
  homeSummaryLoading: { es: 'Cargando tu resumen', en: 'Loading your summary' },
  homeEmptyTitle: { es: 'Aún no tienes movimientos', en: 'You have no transactions yet' },
  homeEmptyHelp: {
    es: 'Registra tu primer ingreso o egreso y aquí verás tu balance, tu ahorro y cómo va tu mes.',
    en: "Add your first income or expense and you'll see your balance, your savings and how your month is going here.",
  },
  // Lo que dice cada tarjeta del Inicio mientras carga o si falla; el nombre del botón dice a cuál tarjeta reintenta
  homeCardTexts: {
    es: {
      balance: {
        loading: 'Cargando tu balance',
        failed: 'No pudimos cargar tu balance. Inténtalo de nuevo en unos minutos.',
        retry: 'Reintentar balance',
      },
      income: {
        loading: 'Cargando tus ingresos',
        failed: 'No pudimos cargar tus ingresos. Inténtalo de nuevo en unos minutos.',
        retry: 'Reintentar ingresos',
      },
      expenses: {
        loading: 'Cargando tus egresos',
        failed: 'No pudimos cargar tus egresos. Inténtalo de nuevo en unos minutos.',
        retry: 'Reintentar egresos',
      },
      savings: {
        loading: 'Cargando tu ahorro',
        failed: 'No pudimos cargar tu ahorro. Inténtalo de nuevo en unos minutos.',
        retry: 'Reintentar ahorro',
      },
      transactions: {
        loading: 'Cargando tus últimos movimientos',
        failed: 'No pudimos cargar tus últimos movimientos. Inténtalo de nuevo en unos minutos.',
        retry: 'Reintentar movimientos',
      },
      debt: {
        loading: 'Cargando tu deuda',
        failed: 'No pudimos cargar tu deuda. Inténtalo de nuevo en unos minutos.',
        retry: 'Reintentar deuda',
      },
    },
    en: {
      balance: {
        loading: 'Loading your balance',
        failed: "We couldn't load your balance. Try again in a few minutes.",
        retry: 'Retry balance',
      },
      income: {
        loading: 'Loading your income',
        failed: "We couldn't load your income. Try again in a few minutes.",
        retry: 'Retry income',
      },
      expenses: {
        loading: 'Loading your expenses',
        failed: "We couldn't load your expenses. Try again in a few minutes.",
        retry: 'Retry expenses',
      },
      savings: {
        loading: 'Loading your savings',
        failed: "We couldn't load your savings. Try again in a few minutes.",
        retry: 'Retry savings',
      },
      transactions: {
        loading: 'Loading your latest transactions',
        failed: "We couldn't load your latest transactions. Try again in a few minutes.",
        retry: 'Retry transactions',
      },
      debt: {
        loading: 'Loading your debt',
        failed: "We couldn't load your debt. Try again in a few minutes.",
        retry: 'Retry debt',
      },
    },
  },
  addIncome: { es: 'Registrar ingreso', en: 'Add income' },
  addExpense: { es: 'Registrar egreso', en: 'Add expense' },
  transactions: { es: 'Movimientos', en: 'Transactions' },
  reports: { es: 'Reportes', en: 'Reports' },
  savingsGoal: { es: 'Meta de ahorro', en: 'Savings goal' },
  cards: { es: 'Tarjetas', en: 'Cards' },
  loans: { es: 'Préstamos', en: 'Loans' },
  myCategories: { es: 'Mis categorías', en: 'My categories' },
  myProfile: { es: 'Mi perfil', en: 'My profile' },
  budget: { es: 'Presupuesto', en: 'Budget' },

  // Navegación: barra inferior, hoja "Más" y barra lateral
  navHome: { es: 'Inicio', en: 'Home' },
  navActivity: { es: 'Movim.', en: 'Activity' },
  navMore: { es: 'Más', en: 'More' },
  registerTransaction: { es: 'Registrar movimiento', en: 'Register transaction' },
  viewProfile: { es: 'Ver perfil', en: 'View profile' },
  accountsAndDebts: { es: 'Cuentas y deudas', en: 'Accounts and debts' },
  planning: { es: 'Planificación', en: 'Planning' },
  cardsSubtitle: {
    es: 'Tus tarjetas y compras a cuotas',
    en: 'Your cards and installment purchases',
  },
  loansSubtitle: { es: 'Lo que debes a otras personas', en: 'What you owe other people' },
  budgetSubtitle: { es: 'Gastos fijos y límites', en: 'Fixed expenses and limits' },
  savingsGoalSubtitle: {
    es: 'Cuánto quieres ahorrar al mes',
    en: 'How much you want to save each month',
  },
  categoriesSubtitle: { es: 'Crea y edita tus categorías', en: 'Create and edit your categories' },
  recurringIncomesSubtitle: {
    es: 'Salario y otros ingresos automáticos',
    en: 'Salary and other automatic income',
  },
  socialSecuritySubtitle: {
    es: 'Tus aportes a salud y pensión',
    en: 'Your health and pension contributions',
  },
  sidebarCategories: { es: 'Categorías', en: 'Categories' },
  sidebarIncome: { es: '+ Ingreso', en: '+ Income' },
  sidebarExpense: { es: '− Egreso', en: '− Expense' },

  // Registro en escritorio: el formulario combinado
  selectedDate: { es: 'Fecha seleccionada', en: 'Selected date' },

  // Registro: encabezado, monto y categoría
  newExpense: { es: 'Nuevo egreso', en: 'New expense' },
  newIncome: { es: 'Nuevo ingreso', en: 'New income' },
  stepCount: {
    es: (step: number, total: number) => `${step} de ${total}`,
    en: (step: number, total: number) => `${step} of ${total}`,
  },
  stepLabel: {
    es: (step: number, total: number) => `Paso ${step} de ${total}`,
    en: (step: number, total: number) => `Step ${step} of ${total}`,
  },
  howMuchSpent: { es: '¿Cuánto gastaste?', en: 'How much did you spend?' },
  howMuchReceived: { es: '¿Cuánto recibiste?', en: 'How much did you receive?' },
  amountInPesos: { es: 'Monto en pesos', en: 'Amount in pesos' },
  colombianPesos: { es: 'Pesos colombianos (COP)', en: 'Colombian pesos (COP)' },
  whatKindOfExpense: { es: '¿Qué tipo de egreso es?', en: 'What kind of expense is it?' },
  whatKindOfIncome: { es: '¿Qué tipo de ingreso es?', en: 'What kind of income is it?' },
  expenseType: { es: 'Tipo de egreso', en: 'Expense type' },
  incomeType: { es: 'Tipo de ingreso', en: 'Income type' },
  loanPayment: { es: 'Abono a un préstamo', en: 'Loan payment' },
  loanPaymentHint: { es: 'Le pago a quien me prestó', en: "I'm paying who lent to me" },
  gotLoan: { es: 'Me prestaron', en: 'I got a loan' },
  gotLoanHint: { es: 'No cuenta como ingreso tuyo', en: "It doesn't count as your income" },
  loadingCategories: { es: 'Cargando categorías', en: 'Loading categories' },
  searchCategory: { es: 'Buscar categoría', en: 'Search category' },
  noCategoriesFound: {
    es: 'No encontramos categorías con ese nombre.',
    en: "We couldn't find categories with that name.",
  },
  personal: { es: 'Personal', en: 'Personal' },
  addCategory: { es: 'Agregar categoría', en: 'Add category' },
  addCategoryButton: { es: '+ Agregar categoría', en: '+ Add category' },
  categoriesLoadFailed: {
    es: 'No pudimos cargar tus categorías. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your categories. Please try again in a few minutes.",
  },

  // Categoría nueva
  newCategory: { es: 'Nueva categoría', en: 'New category' },
  type: { es: 'Tipo', en: 'Type' },
  name: { es: 'Nombre', en: 'Name' },
  categoryExample: { es: 'Ej. Mascotas', en: 'E.g. Pets' },
  categoryNameRequired: {
    es: 'Escribe un nombre para la categoría.',
    en: 'Enter a name for the category.',
  },
  categoryNameTooLong: {
    es: 'El nombre puede tener hasta 40 letras.',
    en: 'The name can have up to 40 characters.',
  },
  categoryExists: {
    es: 'Ya existe una categoría con ese nombre. Prueba con otro.',
    en: 'A category with that name already exists. Try another one.',
  },
  saveCategoryFailed: {
    es: 'No pudimos guardar la categoría. Revisa el nombre e inténtalo de nuevo.',
    en: "We couldn't save the category. Check the name and try again.",
  },

  // Método de pago y tarjeta
  howDidYouPay: { es: '¿Cómo pagaste?', en: 'How did you pay?' },
  howDidYouReceive: { es: '¿Cómo lo recibiste?', en: 'How did you receive it?' },
  whichCard: { es: '¿Con cuál tarjeta fue?', en: 'Which card did you use?' },
  loadingCards: { es: 'Cargando tus tarjetas', en: 'Loading your cards' },
  noCardsYet: {
    es: 'Todavía no tienes tarjetas. Agrega la primera para continuar.',
    en: "You don't have any cards yet. Add your first one to continue.",
  },
  addCard: { es: '+ Agregar tarjeta', en: '+ Add card' },
  rate: {
    es: (rate: string) => `Tasa ${rate} % E.A.`,
    en: (rate: string) => `Yearly rate ${rate} %`,
  },
  cardsLoadFailed: {
    es: 'No pudimos cargar tus tarjetas. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your cards. Please try again in a few minutes.",
  },
  newCard: { es: 'Nueva tarjeta', en: 'New card' },
  alias: { es: 'Alias', en: 'Nickname' },
  aliasExample: { es: 'Ej: Visa Bancolombia', en: 'E.g. Visa Bancolombia' },
  interestRate: { es: 'Tasa de interés E.A.', en: 'Yearly rate' },
  rateExample: { es: 'Ej: 24%', en: 'E.g. 24%' },
  interestFreeSingle: {
    es: 'Compras a 1 cuota sin intereses',
    en: 'No interest on 1-installment purchases',
  },
  saveCard: { es: 'Guardar tarjeta', en: 'Save card' },
  aliasRequired: { es: 'Escribe un alias para tu tarjeta.', en: 'Enter a nickname for your card.' },
  aliasTooLong: {
    es: 'El alias no puede tener más de 50 caracteres.',
    en: "The nickname can't be longer than 50 characters.",
  },
  rateRequired: {
    es: 'Escribe la tasa de interés. Si tu tarjeta no cobra intereses, escribe 0.',
    en: "Enter the interest rate. If your card doesn't charge interest, enter 0.",
  },
  rateTooHigh: { es: 'La tasa no puede pasar de 100.', en: "The rate can't be more than 100." },
  cardExists: {
    es: 'Ya tienes una tarjeta con ese alias. Elige otro.',
    en: 'You already have a card with that nickname. Choose another one.',
  },
  saveCardFailed: {
    es: 'No pudimos guardar tu tarjeta. Revisa los datos e inténtalo de nuevo.',
    en: "We couldn't save your card. Check the details and try again.",
  },

  creditLimitField: { es: 'Cupo (opcional)', en: 'Credit limit (optional)' },
  cutoffDayField: { es: 'Día de corte (opcional)', en: 'Statement day (optional)' },
  paymentDayField: { es: 'Día de pago (opcional)', en: 'Payment day (optional)' },
  dayOutOfRange: {
    es: 'El día debe estar entre 1 y 31.',
    en: 'The day must be between 1 and 31.',
  },
  cutoffOn: {
    es: (day: number) => `Corte ${day}`,
    en: (day: number) => `Statement ${day}`,
  },
  paymentOn: {
    es: (day: number) => `Pago ${day}`,
    en: (day: number) => `Payment ${day}`,
  },

  // Deuda de las tarjetas
  totalCardDebt: { es: 'Deuda total en tarjetas', en: 'Total card debt' },
  loadingCardDebt: { es: 'Cargando la deuda de tus tarjetas', en: 'Loading your card debt' },
  cardDebtLoadFailed: {
    es: 'No pudimos cargar tu deuda en tarjetas.',
    en: "We couldn't load your card debt.",
  },
  debtAmount: {
    es: (amount: string) => `Deuda ${amount}`,
    en: (amount: string) => `Debt ${amount}`,
  },
  totalDebt: { es: 'Deuda total', en: 'Total debt' },
  total: { es: 'Total', en: 'Total' },
  debtInterestNote: {
    es: 'Incluye los intereses de las cuotas futuras.',
    en: 'Includes interest on future installments.',
  },
  debtAsOfToday: {
    es: 'A hoy, sin importar el mes elegido.',
    en: 'As of today, whatever month you pick.',
  },
  availableCredit: { es: 'Cupo disponible (estimado)', en: 'Available credit (estimated)' },
  nextPayment: { es: 'Próximo pago estimado', en: 'Estimated next payment' },

  // Cuotas
  howManyInstallments: { es: '¿Cuántas cuotas?', en: 'How many installments?' },
  installments: {
    es: (count: number) => (count === 1 ? '1 cuota' : `${count} cuotas`),
    en: (count: number) => (count === 1 ? '1 installment' : `${count} installments`),
  },
  other: { es: 'Otra', en: 'Other' },
  installmentCount: { es: 'Número de cuotas', en: 'Number of installments' },
  installmentsRange: {
    es: (max: number) => `Las cuotas van de 1 a ${max}.`,
    en: (max: number) => `Choose from 1 to ${max} installments.`,
  },
  firstPaymentQuestion: {
    es: '¿En qué mes pagas la primera cuota?',
    en: 'In which month do you pay the first installment?',
  },
  calculatingInstallment: { es: 'Calculando tu cuota', en: 'Calculating your installment' },
  estimatedInstallment: { es: 'Cuota estimada', en: 'Estimated installment' },
  singleInstallmentNoInterest: {
    es: '1 cuota: pago único, sin interés.',
    en: '1 installment: single payment, no interest.',
  },
  installmentNote: {
    es: 'Estimado con la tasa de tu tarjeta. El valor real de tu extracto puede variar.',
    en: "Estimated with your card's rate. The actual amount on your statement may differ.",
  },
  cardGone: {
    es: 'Esta tarjeta ya no existe. Vuelve atrás y elige otra.',
    en: 'This card no longer exists. Go back and choose another one.',
  },
  installmentPreviewFailed: {
    es: 'No pudimos calcular tu cuota. Inténtalo de nuevo.',
    en: "We couldn't calculate your installment. Please try again.",
  },

  // Fecha, nota, resumen y confirmación
  whenWasIt: { es: '¿Cuándo fue?', en: 'When was it?' },
  addNoteQuestion: { es: '¿Quieres agregar una nota?', en: 'Want to add a note?' },
  optional: { es: 'Opcional', en: 'Optional' },
  noteExample: { es: 'Ej: almuerzo con el equipo', en: 'E.g. lunch with the team' },
  note: { es: 'Nota', en: 'Note' },
  summary: { es: 'Resumen', en: 'Summary' },
  amount: { es: 'Valor', en: 'Amount' },
  category: { es: 'Categoría', en: 'Category' },
  method: { es: 'Método', en: 'Method' },
  card: { es: 'Tarjeta', en: 'Card' },
  installmentsLabel: { es: 'Cuotas', en: 'Installments' },
  firstPayment: { es: 'Primer pago', en: 'First payment' },
  lastPayment: { es: 'Último pago', en: 'Last payment' },
  date: { es: 'Fecha', en: 'Date' },
  allSet: { es: '¡Listo!', en: 'All set!' },
  done: { es: 'Listo', en: 'Done' },
  expenseSaved: {
    es: (amount: string, category: string) =>
      `Registramos tu egreso de $ ${amount} en ${category}.`,
    en: (amount: string, category: string) =>
      `We recorded your $ ${amount} expense in ${category}.`,
  },
  incomeSaved: {
    es: (amount: string, category: string) =>
      `Registramos tu ingreso de $ ${amount} en ${category}.`,
    en: (amount: string, category: string) => `We recorded your $ ${amount} income in ${category}.`,
  },
  purchaseSaved: {
    es: (p: Purchase) =>
      `Registramos tu compra de $ ${p.amount} en ${p.category} con ${p.card}, ${
        p.count === 1 ? 'en 1 cuota' : `a ${p.count} cuotas`
      } de $ ${p.installment}.`,
    en: (p: Purchase) =>
      p.count === 1
        ? `We recorded your $ ${p.amount} purchase in ${p.category} with ${p.card}, paid in 1 installment of $ ${p.installment}.`
        : `We recorded your $ ${p.amount} purchase in ${p.category} with ${p.card}, split into ${p.count} installments of $ ${p.installment}.`,
  },

  // Errores al guardar
  inProgress: {
    es: (thing: Thing) =>
      `Tu ${thing} todavía se está guardando. Espera unos segundos e inténtalo de nuevo.`,
    en: (thing: Thing) =>
      `Your ${THINGS[thing]} is still being saved. Wait a few seconds and try again.`,
  },
  saveRecordFailed: {
    es: (thing: Thing) => `No pudimos guardar tu ${thing}. Revisa los datos e inténtalo de nuevo.`,
    en: (thing: Thing) =>
      `We couldn't save your ${THINGS[thing]}. Check the details and try again.`,
  },
  categoryGone: {
    es: 'Esta categoría ya no existe. Vuelve atrás y elige otra.',
    en: 'This category no longer exists. Go back and choose another one.',
  },
  // En el formulario de escritorio lo eliminado se borra de la selección: no hay "atrás" al que volver
  categoryGoneOnForm: {
    es: 'Esa categoría ya no existe. Elige otra.',
    en: 'That category no longer exists. Pick another one.',
  },
  cardGoneOnForm: {
    es: 'Esa tarjeta ya no existe. Elige otra.',
    en: 'That card no longer exists. Pick another one.',
  },
  cardOrCategoryGone: {
    es: 'La tarjeta o la categoría que elegiste ya no existe. Vuelve atrás y elige otra.',
    en: 'The card or category you chose no longer exists. Go back and choose another one.',
  },

  // Movimientos
  from: { es: 'Desde', en: 'From' },
  to: { es: 'Hasta', en: 'To' },
  noDate: { es: 'sin fecha', en: 'no date' },
  emptyDate: { es: 'dd/mm/aaaa', en: 'Any date' },
  clearDate: { es: 'Quitar esta fecha', en: 'Clear this date' },
  loadingTransactions: { es: 'Cargando tus movimientos', en: 'Loading your transactions' },
  noTransactions: {
    es: 'No hay movimientos en este periodo.',
    en: 'No transactions in this period.',
  },
  loadingMore: { es: 'Cargando más…', en: 'Loading more…' },
  transactionsLoadFailed: {
    es: 'No pudimos cargar tus movimientos. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your transactions. Please try again in a few minutes.",
  },
  moreTransactionsLoadFailed: {
    es: 'No pudimos cargar más movimientos. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load more transactions. Please try again in a few minutes.",
  },
  noCategory: { es: 'Sin categoría', en: 'No category' },
  moneyReceived: { es: 'Dinero recibido', en: 'Money received' },
  cardPayment: { es: 'Pago de tarjeta', en: 'Card payment' },
  debtPayment: { es: 'Abono a una deuda', en: 'Debt payment' },

  // Editar y eliminar
  editTransaction: { es: 'Editar movimiento', en: 'Edit transaction' },
  transactionDetail: { es: 'Detalle del movimiento', en: 'Transaction detail' },
  paymentMethod: { es: 'Método de pago', en: 'Payment method' },
  choose: { es: 'Elegir', en: 'Choose' },
  description: { es: 'Descripción (opcional)', en: 'Description (optional)' },
  addNote: { es: 'Agrega una nota', en: 'Add a note' },
  saveChanges: { es: 'Guardar cambios', en: 'Save changes' },
  deleteTransaction: { es: 'Eliminar movimiento', en: 'Delete transaction' },
  cardNoticeOnEdit: {
    es: 'Las compras con tarjeta de crédito se registran desde «Registrar egreso». Aquí elige otro método.',
    en: 'Credit card purchases are added with “Add expense”. Choose another method here.',
  },
  chooseIncomeCategory: {
    es: 'Elige una categoría de ingreso para guardar.',
    en: 'Choose an income category to save.',
  },
  chooseExpenseCategory: {
    es: 'Elige una categoría de egreso para guardar.',
    en: 'Choose an expense category to save.',
  },
  categoryGoneOnEdit: {
    es: 'Esta categoría ya no existe. Elige otra.',
    en: 'This category no longer exists. Choose another one.',
  },
  transactionGone: {
    es: 'Este movimiento ya no existe.',
    en: 'This transaction no longer exists.',
  },
  cannotEditHere: {
    es: 'Este movimiento viene de tarjetas o deudas y no se puede cambiar aquí.',
    en: "This transaction comes from cards or debts and can't be changed here.",
  },
  saveChangesFailed: {
    es: 'No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo.',
    en: "We couldn't save your changes. Check the details and try again.",
  },
  deleteTransactionQuestion: { es: '¿Eliminar este movimiento?', en: 'Delete this transaction?' },
  deleteTransactionDetail: {
    es: (title: string, amount: string, date: string) =>
      `${title} · $ ${amount} · ${date} Esta acción no se puede deshacer.`,
    en: (title: string, amount: string, date: string) =>
      `${title} · $ ${amount} · ${date} This can't be undone.`,
  },
  cannotDeleteHere: {
    es: 'Este movimiento viene de tarjetas o deudas y no se puede eliminar aquí.',
    en: "This transaction comes from cards or debts and can't be deleted here.",
  },
  deleteTransactionFailed: {
    es: 'No pudimos eliminar el movimiento. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete the transaction. Please try again in a few minutes.",
  },

  // Reportes
  month: { es: 'Mes', en: 'Month' },
  range: { es: 'Rango', en: 'Range' },
  chooseBothDates: {
    es: 'Elige las dos fechas para ver tu reporte.',
    en: 'Choose both dates to see your report.',
  },
  fromAfterTo: {
    es: 'La fecha Desde no puede ser posterior a la fecha Hasta.',
    en: "The From date can't be after the To date.",
  },
  incomeVsExpenses: { es: 'Ingresos vs egresos', en: 'Income vs expenses' },
  incomePlural: { es: 'Ingresos', en: 'Income' },
  expensePlural: { es: 'Egresos', en: 'Expenses' },
  loadingIncomeExpenses: { es: 'Cargando ingresos y egresos', en: 'Loading income and expenses' },
  periodReportFailed: {
    es: 'No pudimos cargar tus ingresos y egresos. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your income and expenses. Please try again in a few minutes.",
  },
  expensesByCategory: { es: 'Egresos por categoría', en: 'Expenses by category' },
  tapCategory: {
    es: 'Toca una categoría para ver sus movimientos',
    en: 'Tap a category to see its transactions',
  },
  loadingExpensesByCategory: {
    es: 'Cargando egresos por categoría',
    en: 'Loading expenses by category',
  },
  noExpenses: { es: 'No hay egresos en este periodo.', en: 'No expenses in this period.' },
  categoryReportFailed: {
    es: 'No pudimos cargar tus egresos por categoría. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your expenses by category. Please try again in a few minutes.",
  },
  balanceTrend: { es: 'Evolución del balance', en: 'Balance trend' },
  loadingTrend: { es: 'Cargando evolución del balance', en: 'Loading balance trend' },
  noTransactionsInMonths: {
    es: 'No hay movimientos en estos meses.',
    en: 'No transactions in these months.',
  },
  trendFailed: {
    es: 'No pudimos cargar la evolución de tu balance. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your balance trend. Please try again in a few minutes.",
  },
  compareMonths: { es: 'Comparar meses', en: 'Compare months' },
  comparisonType: { es: 'Tipo de comparación', en: 'Comparison type' },
  balance: { es: 'Balance', en: 'Balance' },
  incomeAndExpenses: { es: 'Ingresos y egresos', en: 'Income and expenses' },
  byCategory: { es: 'Por categoría', en: 'By category' },
  variableExpenses: { es: 'Gastos variables', en: 'Variable expenses' },
  loadingComparison: { es: 'Cargando comparación de meses', en: 'Loading month comparison' },
  noExpensesThisMonth: { es: 'Sin gastos este mes.', en: 'No expenses this month.' },
  comparisonFailed: {
    es: 'No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load the month comparison. Please try again in a few minutes.",
  },

  // Meta de ahorro: avance y meta
  loadingGoal: { es: 'Cargando tu meta de ahorro', en: 'Loading your savings goal' },
  goalLoadFailed: {
    es: 'No pudimos cargar tu meta de ahorro. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your savings goal. Please try again in a few minutes.",
  },
  loadingProgress: { es: 'Cargando tu progreso de ahorro', en: 'Loading your savings progress' },
  retryProgress: { es: 'Reintentar progreso de ahorro', en: 'Try loading savings progress again' },
  progressLoadFailed: {
    es: 'No pudimos cargar tu progreso de ahorro. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your savings progress. Please try again in a few minutes.",
  },
  thisMonthSavings: { es: 'Ahorro de este mes', en: "This month's savings" },
  goalProgress: { es: 'Avance de tu meta de ahorro', en: 'Savings goal progress' },
  goalMet: { es: '¡Cumpliste tu meta de este mes!', en: "You reached this month's goal!" },
  noGoalYet: {
    es: 'Todavía no fijaste tu meta de este mes. Hazlo más abajo y verás tu avance aquí.',
    en: "You haven't set this month's goal yet. Set it below to see your progress here.",
  },
  noIncomeForGoal: {
    es: 'Todavía no hay ingresos este mes para medir tu meta. Cuando registres uno, verás tu avance.',
    en: "There's no income this month to measure your goal yet. Add one to see your progress.",
  },
  goalAsAmount: { es: 'Monto', en: 'Amount' },
  percentage: { es: 'Porcentaje', en: 'Percentage' },
  amountHelp: {
    es: 'Es lo que quieres que te quede cada mes después de restar tus egresos a tus ingresos.',
    en: "It's what you want to have left each month after subtracting your expenses from your income.",
  },
  percentageHelp: {
    es: 'Es la parte de tus ingresos que quieres que te quede cada mes, después de restar tus egresos.',
    en: "It's the share of your income you want to have left each month, after subtracting your expenses.",
  },
  monthlyGoal: { es: 'Meta mensual', en: 'Monthly goal' },
  incomePercentage: { es: 'Porcentaje de tus ingresos', en: 'Percentage of your income' },
  ofYourIncome: { es: '% de tus ingresos', en: '% of your income' },
  saveGoal: { es: 'Guardar meta', en: 'Save goal' },
  removeGoal: { es: 'Quitar meta', en: 'Remove goal' },
  amountRequired: {
    es: 'Escribe un monto mayor que cero.',
    en: 'Enter an amount greater than zero.',
  },
  percentageRequired: {
    es: 'Escribe un porcentaje mayor que 0.',
    en: 'Enter a percentage greater than 0.',
  },
  percentageTooHigh: {
    es: 'El porcentaje no puede pasar de 100.',
    en: "The percentage can't be more than 100.",
  },
  goalSaved: { es: 'Meta guardada.', en: 'Goal saved.' },
  goalRemoved: { es: 'Meta quitada.', en: 'Goal removed.' },
  goalAlreadyExists: {
    es: 'Ya tienes una meta para este mes. Te mostramos la que está guardada.',
    en: "You already have a goal for this month. Here's the saved one.",
  },
  goalGone: {
    es: 'Esta meta ya no existe. Vuelve a guardarla para crearla de nuevo.',
    en: 'This goal no longer exists. Save it again to create it.',
  },
  saveGoalFailed: {
    es: 'No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo.',
    en: "We couldn't save your goal. Check the value and try again.",
  },
  removeGoalQuestion: { es: '¿Quitar tu meta de ahorro?', en: 'Remove your savings goal?' },
  removeConfirm: { es: 'Quitar', en: 'Remove' },
  goalHasSavings: {
    es: 'Ya anotaste ahorro en este mes, así que la meta no se puede quitar. Borra primero lo anotado.',
    en: "You already recorded savings this month, so the goal can't be removed. Delete what you recorded first.",
  },
  removeGoalFailed: {
    es: 'No pudimos quitar tu meta. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't remove your goal. Please try again in a few minutes.",
  },

  // Meta de ahorro: ahorro anotado
  recordedSavings: { es: 'Ahorro que has anotado', en: "Savings you've recorded" },
  loadingRecorded: { es: 'Cargando tu ahorro anotado', en: 'Loading your recorded savings' },
  retryRecorded: { es: 'Reintentar ahorro anotado', en: 'Try loading recorded savings again' },
  recordedLoadFailed: {
    es: 'No pudimos cargar tu ahorro anotado. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your recorded savings. Please try again in a few minutes.",
  },
  noGoalMonths: {
    es: 'Todavía no hay meses con meta. Cuando fijes tu meta, podrás anotar aquí cuánto ahorraste.',
    en: 'No months with a goal yet. Once you set your goal, you can record here how much you saved.',
  },
  totalRecorded: { es: 'Total anotado', en: 'Total recorded' },
  notRecorded: { es: 'Sin anotar', en: 'Not recorded' },
  record: { es: 'Anotar', en: 'Record' },
  change: { es: 'Cambiar', en: 'Change' },
  howMuchSaved: { es: '¿Cuánto pudiste ahorrar?', en: 'How much did you manage to save?' },
  savedHelp: {
    es: 'Es lo que de verdad lograste guardar ese mes. Lo escribes tú.',
    en: "It's what you actually managed to put aside that month. You enter it.",
  },
  recordSavings: { es: 'Guardar ahorro', en: 'Record savings' },
  savedRequired: { es: 'Escribe cuánto ahorraste.', en: 'Enter how much you saved.' },
  monthWithoutGoal: {
    es: 'Ese mes ya no tiene meta, así que no se puede anotar el ahorro.',
    en: "That month no longer has a goal, so savings can't be recorded.",
  },
  recordFailed: {
    es: 'No pudimos guardar tu ahorro. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't record your savings. Please try again in a few minutes.",
  },
  deleteRecorded: { es: 'Borrar lo anotado', en: 'Delete what you recorded' },
  deleteRecordedQuestion: { es: '¿Borrar lo anotado?', en: 'Delete what you recorded?' },
  deleteRecordedFailed: {
    es: 'No pudimos borrar lo anotado. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete what you recorded. Please try again in a few minutes.",
  },

  // Recomendaciones (las frases de cada código se prueban abajo, con recommendationText)
  recommendationsTitle: {
    es: 'Recomendaciones para tu ahorro',
    en: 'Recommendations for your savings',
  },
  loadingRecommendations: {
    es: 'Cargando tus recomendaciones',
    en: 'Loading your recommendations',
  },
  retryRecommendations: {
    es: 'Reintentar recomendaciones',
    en: 'Try loading recommendations again',
  },
  recommendationsLoadFailed: {
    es: 'No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your recommendations. Please try again in a few minutes.",
  },

  // Tarjetas, edición y cargos fijos
  myCards: { es: 'Mis tarjetas', en: 'My cards' },
  noCards: {
    es: 'Todavía no tienes tarjetas. Agrega la primera para empezar.',
    en: "You don't have any cards yet. Add your first one to get started.",
  },
  cashAdvance: { es: 'Avance en efectivo', en: 'Cash advance' },
  editCard: { es: 'Editar tarjeta', en: 'Edit card' },
  fixedCharges: { es: 'Cargos fijos', en: 'Fixed charges' },
  deleteCard: { es: 'Eliminar tarjeta', en: 'Delete card' },
  rateChangeNote: {
    es: 'Si cambias la tasa, aplica solo a las compras nuevas. Las anteriores conservan la que tenían.',
    en: 'If you change the rate, it only applies to new purchases. Earlier ones keep the rate they had.',
  },
  cardDoesNotExist: { es: 'Esta tarjeta ya no existe.', en: 'This card no longer exists.' },
  deleteCardQuestion: { es: '¿Eliminar esta tarjeta?', en: 'Delete this card?' },
  cardHasRecords: {
    es: 'Esta tarjeta ya tiene compras o pagos registrados. Elimínalos primero para poder eliminarla.',
    en: 'This card already has purchases or payments. Delete them first to delete the card.',
  },
  deleteCardFailed: {
    es: 'No pudimos eliminar tu tarjeta. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete your card. Please try again in a few minutes.",
  },
  loadingFixedCharges: { es: 'Cargando tus cargos fijos', en: 'Loading your fixed charges' },
  noFixedCharges: {
    es: 'Esta tarjeta no tiene cargos fijos. Agrega los que te cobran cada mes, como una suscripción.',
    en: "This card has no fixed charges. Add the ones you're billed every month, like a subscription.",
  },
  activeSection: { es: 'ACTIVOS ESTE MES', en: 'ACTIVE THIS MONTH' },
  inactiveSection: { es: 'INACTIVOS', en: 'INACTIVE' },
  addFixedCharge: { es: '+ Agregar cargo fijo', en: '+ Add fixed charge' },
  newFixedCharge: { es: 'Nuevo cargo fijo', en: 'New fixed charge' },
  editFixedCharge: { es: 'Editar cargo fijo', en: 'Edit fixed charge' },
  chargeDescription: { es: 'Descripción', en: 'Description' },
  chargeExample: { es: 'Ej: Netflix', en: 'E.g. Netflix' },
  monthlyValue: { es: 'Valor al mes', en: 'Amount per month' },
  activeThisMonth: { es: 'Activo este mes', en: 'Active this month' },
  saveFixedCharge: { es: 'Guardar cargo fijo', en: 'Save fixed charge' },
  deleteFixedCharge: { es: 'Eliminar cargo fijo', en: 'Delete fixed charge' },
  chargeDescriptionRequired: {
    es: 'Escribe una descripción para el cargo.',
    en: 'Enter a description for the charge.',
  },
  chargeDescriptionTooLong: {
    es: 'La descripción no puede tener más de 100 caracteres.',
    en: "The description can't be longer than 100 characters.",
  },
  valueRequired: {
    es: 'Escribe un valor mayor que cero.',
    en: 'Enter an amount greater than zero.',
  },
  chargeGone: { es: 'Este cargo fijo ya no existe.', en: 'This fixed charge no longer exists.' },
  saveChargeFailed: {
    es: 'No pudimos guardar el cargo fijo. Revisa los datos e inténtalo de nuevo.',
    en: "We couldn't save the fixed charge. Check the details and try again.",
  },
  chargesLoadFailed: {
    es: 'No pudimos cargar los cargos fijos. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load the fixed charges. Please try again in a few minutes.",
  },
  deleteChargeQuestion: { es: '¿Eliminar este cargo fijo?', en: 'Delete this fixed charge?' },
  deleteChargeFailed: {
    es: 'No pudimos eliminar el cargo fijo. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete the fixed charge. Please try again in a few minutes.",
  },

  // Compras y avances de una tarjeta
  viewPurchases: { es: 'Ver compras', en: 'View purchases' },
  purchasesAndAdvances: { es: 'Compras y avances', en: 'Purchases and cash advances' },
  noCardPurchases: {
    es: 'Esta tarjeta no tiene compras ni avances.',
    en: 'This card has no purchases or cash advances.',
  },
  purchasesLoadFailed: {
    es: 'No pudimos cargar las compras. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load the purchases. Please try again in a few minutes.",
  },
  installmentsOf: {
    es: (installments: string, amount: string) => `${installments} de ${amount}`,
    en: (installments: string, amount: string) => `${installments} of ${amount}`,
  },
  editPurchase: { es: 'Editar compra', en: 'Edit purchase' },
  editAdvance: { es: 'Editar avance', en: 'Edit cash advance' },
  firstPaymentMonth: { es: 'Mes del primer pago', en: 'First payment month' },
  purchaseGone: { es: 'Esta compra ya no existe.', en: 'This purchase no longer exists.' },
  advanceGone: { es: 'Este avance ya no existe.', en: 'This cash advance no longer exists.' },
  deletePurchase: { es: 'Eliminar compra', en: 'Delete purchase' },
  deleteAdvance: { es: 'Eliminar avance', en: 'Delete cash advance' },
  deletePurchaseQuestion: { es: '¿Eliminar esta compra?', en: 'Delete this purchase?' },
  deleteAdvanceQuestion: { es: '¿Eliminar este avance?', en: 'Delete this cash advance?' },
  deletePurchaseDetail: {
    es: (description: string, amount: string) =>
      `${description} · ${amount}. Si con esta compra pagaste un gasto fijo, ese gasto volverá a quedar pendiente. Esta acción no se puede deshacer.`,
    en: (description: string, amount: string) =>
      `${description} · ${amount}. If you paid a fixed expense with this purchase, that expense will go back to pending. This can't be undone.`,
  },
  deleteAdvanceDetail: {
    es: (description: string, amount: string) =>
      `${description} · ${amount}. También se quita el dinero recibido de tus movimientos. Esta acción no se puede deshacer.`,
    en: (description: string, amount: string) =>
      `${description} · ${amount}. The money received is also removed from your transactions. This can't be undone.`,
  },
  deletePurchaseFailed: {
    es: 'No pudimos eliminar la compra. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete the purchase. Please try again in a few minutes.",
  },
  deleteAdvanceFailed: {
    es: 'No pudimos eliminar el avance. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete the cash advance. Please try again in a few minutes.",
  },

  // Detalle de tarjeta y pagos
  addPayment: { es: 'Registrar un pago', en: 'Add payment' },
  viewFixedCharges: { es: 'Ver cargos fijos', en: 'View fixed charges' },
  loadingCard: { es: 'Cargando tu tarjeta', en: 'Loading your card' },
  cardLoadFailed: {
    es: 'No pudimos cargar tu tarjeta. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your card. Please try again in a few minutes.",
  },
  youPayThisMonth: { es: 'Este mes pagas', en: 'You pay this month' },
  paidThisMonth: { es: 'Este mes has pagado', en: 'Paid this month' },
  paidExact: { es: 'Pagaste justo lo estimado', en: 'You paid exactly the estimate' },
  leftAfterThisMonth: {
    es: 'Te queda por pagar después de este mes',
    en: 'Left to pay after this month',
  },
  balanceNote: {
    es: 'Suma las cuotas que faltan, con sus intereses. No incluye los cargos fijos.',
    en: "Adds up the remaining installments, with interest. Fixed charges aren't included.",
  },
  noPendingPayments: {
    es: 'No tienes pagos pendientes con esta tarjeta. Cuando registres compras a cuotas o cargos fijos, los verás aquí.',
    en: 'You have nothing left to pay on this card. Installment purchases and fixed charges you add will show up here.',
  },
  installmentsThisMonth: { es: 'Cuotas de este mes', en: 'Installments this month' },
  singlePayment: { es: 'pago único', en: 'single payment' },
  comingMonths: { es: 'Próximos meses', en: 'Coming months' },
  yourPaymentsThisMonth: { es: 'Tus pagos de este mes', en: 'Your payments this month' },
  deleteCardPaymentQuestion: { es: '¿Eliminar este pago?', en: 'Delete this payment?' },
  deleteCardPaymentFailed: {
    es: 'No pudimos eliminar el pago. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete the payment. Please try again in a few minutes.",
  },
  newPayment: { es: 'Nuevo pago', en: 'New payment' },
  paymentValue: { es: 'Valor del pago', en: 'Payment amount' },
  paymentDate: { es: 'Fecha del pago', en: 'Payment date' },
  howYouPaid: { es: 'Cómo pagaste', en: 'How you paid' },
  optionalNote: { es: 'Nota (opcional)', en: 'Note (optional)' },
  savePayment: { es: 'Guardar pago', en: 'Save payment' },

  // Avance en efectivo
  howMuchNeeded: { es: '¿Cuánto dinero necesitas?', en: 'How much money do you need?' },
  whichCardAdvance: {
    es: '¿Con cuál tarjeta necesitas el avance?',
    en: 'Which card do you need the advance from?',
  },
  borrowedMoneyNote: {
    es: 'Este dinero entra como dinero recibido: no cuenta como ingreso propio.',
    en: 'This counts as money received, not as your own income.',
  },

  // Préstamos: lista y detalle
  myLoans: { es: 'Mis préstamos', en: 'My loans' },
  loadingLoans: { es: 'Cargando tus préstamos', en: 'Loading your loans' },
  loansLoadFailed: {
    es: 'No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your loans. Please try again in a few minutes.",
  },
  totalOwed: { es: 'Debes en total', en: 'Total you owe' },
  noLoans: {
    es: 'Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero.',
    en: "You don't have any loans yet. Add your first one when someone lends you money.",
  },
  noInterest: { es: 'Sin interés', en: 'No interest' },
  paidOff: { es: 'Pagada', en: 'Paid off' },
  addLoan: { es: '+ Registrar préstamo', en: '+ Add loan' },
  loanMoneyNote: {
    es: 'El dinero que te prestan cuenta como dinero recibido, no como ingreso propio.',
    en: 'Money lent to you counts as money received, not as your own income.',
  },
  loan: { es: 'Préstamo', en: 'Loan' },
  loadingLoan: { es: 'Cargando el préstamo', en: 'Loading the loan' },
  loanGone: { es: 'Este préstamo ya no existe.', en: 'This loan no longer exists.' },
  pendingBalance: { es: 'Saldo pendiente', en: 'Left to pay' },
  balanceInFavor: { es: 'Saldo a tu favor', en: 'Balance in your favor' },
  borrowed: { es: 'Prestado', en: 'Borrowed' },
  interest: { es: 'Intereses', en: 'Interest' },
  paidSoFar: { es: 'Abonado', en: 'Paid' },
  addDebtPayment: { es: 'Registrar abono', en: 'Add payment' },
  debtAlreadyPaid: {
    es: 'Esta deuda ya está pagada: no necesita más abonos.',
    en: "This debt is already paid off: it doesn't need more payments.",
  },
  paymentHistory: { es: 'HISTORIAL DE ABONOS', en: 'PAYMENT HISTORY' },
  noDebtPayments: {
    es: 'Todavía no has registrado abonos.',
    en: "You haven't added any payments yet.",
  },
  borrowedSection: { es: 'LO QUE TE HAN PRESTADO', en: "WHAT YOU'VE BORROWED" },
  loanReceived: { es: 'Préstamo recibido', en: 'Loan received' },
  deleteDebtPaymentQuestion: { es: '¿Eliminar este abono?', en: 'Delete this payment?' },
  debtAlreadyActive: {
    es: 'Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta. Salda o elimina primero la otra.',
    en: "You already have another open debt with this person, so this one can't be reopened. Pay off or delete the other one first.",
  },
  deleteDebtPaymentFailed: {
    es: 'No pudimos eliminar el abono. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete the payment. Please try again in a few minutes.",
  },
  deleteLoanQuestion: { es: '¿Eliminar este préstamo?', en: 'Delete this loan?' },
  loanHasPayments: {
    es: 'Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos. Elimina primero sus abonos.',
    en: 'This debt already has payments, so none of its loans can be deleted. Delete its payments first.',
  },
  deleteLoanFailed: {
    es: 'No pudimos eliminar el préstamo. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete the loan. Please try again in a few minutes.",
  },

  // Préstamos: abono y registro
  debtPaymentTitle: { es: 'Pago de deuda', en: 'Debt payment' },
  paymentAmount: { es: 'Monto del abono', en: 'Payment amount' },
  saveDebtPayment: { es: 'Guardar abono', en: 'Save payment' },
  paymentTooHigh: {
    es: 'Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor.',
    en: 'That payment is more than you owe. Check the amount and try a smaller one.',
  },
  saveDebtPaymentFailed: {
    es: 'No pudimos guardar tu abono. Revisa los datos e inténtalo de nuevo.',
    en: "We couldn't save your payment. Check the details and try again.",
  },
  whoArePaying: { es: '¿A quién le abonas?', en: 'Who are you paying?' },
  howMuchPayment: { es: '¿Cuánto fue el abono?', en: 'How much was the payment?' },
  noLoansToPay: { es: 'No tienes préstamos por pagar', en: 'You have no loans to pay' },
  payingTo: { es: 'A quién', en: 'To' },
  oweToday: { es: 'Le debes hoy', en: 'You owe today' },
  howMuchBorrowed: { es: '¿Cuánto te prestaron?', en: 'How much did you borrow?' },
  whoLent: { es: '¿Quién te prestó?', en: 'Who lent you the money?' },
  newLender: { es: '+ Nuevo prestamista', en: '+ New lender' },
  lenderName: { es: '¿Cómo se llama?', en: "What's their name?" },
  hasInterest: { es: '¿Tiene interés?', en: 'Is there interest?' },
  everyMonth: { es: 'Cada mes', en: 'Monthly' },
  fixedValue: { es: 'Valor fijo', en: 'Fixed amount' },
  monthlyPercentage: { es: 'Porcentaje de interés al mes', en: 'Monthly interest percentage' },
  monthlyExample: { es: 'Ej: 2 es 2 % al mes', en: 'E.g. 2 means 2 % per month' },
  fixedHelp: {
    es: 'Es el interés total, no por mes',
    en: "It's the total interest, not per month",
  },
  lentBy: { es: 'Te prestó', en: 'Lent by' },
  terms: { es: 'Condiciones', en: 'Terms' },
  loanNoteExample: { es: 'Ej: para el arriendo', en: 'E.g. for the rent' },
  interestMismatch: {
    es: 'Ya le debes a esta persona con otro interés. Vuelve atrás y elígela en la lista para conservarlo.',
    en: 'You already owe this person with different interest. Go back and pick them from the list to keep it.',
  },
  concurrentLoan: {
    es: 'Se estaba guardando otro préstamo de esta persona. Inténtalo de nuevo.',
    en: 'Another loan from this person was being saved. Please try again.',
  },
  saveLoanFailed: {
    es: 'No pudimos guardar tu préstamo. Revisa los datos e inténtalo de nuevo.',
    en: "We couldn't save your loan. Check the details and try again.",
  },

  // Mis categorías
  loadingMyCategories: { es: 'Cargando tus categorías', en: 'Loading your categories' },
  ownSection: { es: 'TUS CATEGORÍAS', en: 'YOUR CATEGORIES' },
  generalSection: { es: 'GENERALES', en: 'GENERAL' },
  noOwnCategories: {
    es: 'Todavía no tienes categorías propias.',
    en: "You don't have your own categories yet.",
  },
  newExpenseCategory: { es: '+ Nueva categoría de egreso', en: '+ New expense category' },
  newIncomeCategory: { es: '+ Nueva categoría de ingreso', en: '+ New income category' },
  generalNote: {
    es: 'Las categorías generales son de Aequo y no se pueden editar.',
    en: "General categories come from Aequo and can't be edited.",
  },
  editCategory: { es: 'Editar categoría', en: 'Edit category' },
  icon: { es: 'Icono', en: 'Icon' },
  iconTag: { es: 'Etiqueta', en: 'Tag' },
  iconFood: { es: 'Comida', en: 'Food' },
  iconTransport: { es: 'Transporte', en: 'Transport' },
  iconHome: { es: 'Hogar', en: 'Home' },
  iconHealth: { es: 'Salud', en: 'Health' },
  iconMoney: { es: 'Dinero', en: 'Money' },
  iconDots: { es: 'Puntos', en: 'Dots' },
  iconPlus: { es: 'Signo más', en: 'Plus sign' },
  iconPets: { es: 'Mascotas', en: 'Pets' },
  iconGift: { es: 'Regalo', en: 'Gift' },
  iconStudy: { es: 'Estudio', en: 'Study' },
  iconTravel: { es: 'Viajes', en: 'Travel' },
  iconClothing: { es: 'Ropa', en: 'Clothing' },
  iconPhone: { es: 'Teléfono', en: 'Phone' },
  iconLeisure: { es: 'Ocio', en: 'Leisure' },
  deleteCategory: { es: 'Eliminar categoría', en: 'Delete category' },
  categoryDoesNotExist: {
    es: 'Esta categoría ya no existe.',
    en: 'This category no longer exists.',
  },
  deleteCategoryFailed: {
    es: 'No pudimos eliminar la categoría. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete the category. Please try again in a few minutes.",
  },

  // Perfil
  profile: { es: 'Perfil', en: 'Profile' },
  loadingProfile: { es: 'Cargando tu perfil', en: 'Loading your profile' },
  memberSince: { es: 'Miembro desde', en: 'Member since' },
  transactionsRecorded: { es: 'Movimientos registrados', en: 'Transactions recorded' },
  setUp: { es: 'Configurar', en: 'Set up' },
  profilePhoto: { es: 'Tu foto de perfil', en: 'Your profile photo' },
  profileLoadFailed: {
    es: 'No pudimos cargar tu perfil. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your profile. Please try again in a few minutes.",
  },
  signInMethod: { es: 'Inicio de sesión', en: 'Sign-in' },
  testSession: { es: 'Sesión de prueba', en: 'Test session' },
  googleAccountNote: {
    es: 'Tu nombre y foto vienen de tu cuenta de Google.',
    en: 'Your name and photo come from your Google account.',
  },
  signOut: { es: 'Cerrar sesión', en: 'Sign out' },
  dangerZone: { es: 'Zona de peligro', en: 'Danger zone' },
  dangerZoneNote: {
    es: 'Eliminar tu cuenta borra para siempre todos tus movimientos, tarjetas, préstamos, presupuesto, categorías y metas.',
    en: 'Deleting your account permanently erases all your transactions, cards, loans, budget, categories and goals.',
  },
  deleteMyAccount: { es: 'Eliminar mi cuenta', en: 'Delete my account' },
  deleteAccountQuestion: { es: '¿Eliminar tu cuenta?', en: 'Delete your account?' },
  deleteAccountDetail: {
    es: 'Se borrarán para siempre tus movimientos, tarjetas, préstamos, presupuesto, categorías personalizadas y tu meta de ahorro. Esta acción no se puede deshacer.',
    en: "Your transactions, cards, loans, budget, custom categories and savings goal will be permanently erased. This can't be undone.",
  },
  typeToConfirm: { es: 'Escribe ELIMINAR para confirmar', en: 'Type DELETE to confirm' },
  confirmationWord: { es: 'ELIMINAR', en: 'DELETE' },
  deleteAccount: { es: 'Eliminar cuenta', en: 'Delete account' },
  exactWordNote: {
    es: 'El botón se habilita al escribir la palabra exacta.',
    en: 'The button turns on when you type the exact word.',
  },
  deleteAccountFailed: {
    es: 'No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete your account. Please try again in a few minutes.",
  },

  // Frases con datos: los montos llegan con su "$" y los meses y fechas, ya escritos
  incomeExpensesDescription: {
    es: (income: string, expenses: string) => `Ingresos de ${income} y egresos de ${expenses}`,
    en: (income: string, expenses: string) => `Income of ${income} and expenses of ${expenses}`,
  },
  lastSixMonths: {
    es: (month: string) => `Últimos 6 meses hasta ${month}`,
    en: (month: string) => `Last 6 months up to ${month}`,
  },
  trendDescription: {
    es: (from: string, to: string) => `Evolución del balance de ${from} a ${to}`,
    en: (from: string, to: string) => `Balance trend from ${from} to ${to}`,
  },
  monthAndYear: {
    es: (month: string, year: string) => `${month} de ${year}`,
    en: (month: string, year: string) => `${month} ${year}`,
  },
  monthBalance: {
    es: (month: string, amount: string) => `${month}, balance ${amount}`,
    en: (month: string, amount: string) => `${month}, balance ${amount}`,
  },
  monthIncomeExpenses: {
    es: (month: string, income: string, expenses: string) =>
      `${month}, ingresos ${income}, egresos ${expenses}`,
    en: (month: string, income: string, expenses: string) =>
      `${month}, income ${income}, expenses ${expenses}`,
  },
  monthTotal: {
    es: (month: string, amount: string) => `${month}, total ${amount}`,
    en: (month: string, amount: string) => `${month}, total ${amount}`,
  },
  amountLeft: {
    es: (amount: string) => `Te faltan ${amount} para tu meta`,
    en: (amount: string) => `You need ${amount} more to reach your goal`,
  },
  savedExtra: {
    es: (amount: string) => `Ahorraste ${amount} más de lo que querías.`,
    en: (amount: string) => `You saved ${amount} more than you planned.`,
  },
  goalForMonth: {
    es: (month: string) => `Esta meta es para ${month}. Cada mes puedes fijar la tuya.`,
    en: (month: string) => `This goal is for ${month}. You can set a new one every month.`,
  },
  removeGoalDetail: {
    es: (month: string) => `Se quitará la meta de ${month}. Esta acción no se puede deshacer.`,
    en: (month: string) => `The goal for ${month} will be removed. This can't be undone.`,
  },
  totalRecordedLabel: {
    es: (amount: string) => `Total anotado, ${amount}`,
    en: (amount: string) => `Total recorded, ${amount}`,
  },
  youRecorded: {
    es: (amount: string) => `Anotaste ${amount}`,
    en: (amount: string) => `You recorded ${amount}`,
  },
  soFar: {
    es: (amount: string) => `Llevas ${amount}`,
    en: (amount: string) => `So far ${amount}`,
  },
  notRecordedRow: {
    es: (month: string, total: string) => `${month}, sin anotar, llevas ${total}`,
    en: (month: string, total: string) => `${month}, not recorded, so far ${total}`,
  },
  recordedRow: {
    es: (month: string, amount: string, total: string) =>
      `${month}, anotaste ${amount}, llevas ${total}`,
    en: (month: string, amount: string, total: string) =>
      `${month}, you recorded ${amount}, so far ${total}`,
  },
  recordFor: {
    es: (month: string) => `Anotar el ahorro de ${month}`,
    en: (month: string) => `Record savings for ${month}`,
  },
  changeFor: {
    es: (month: string) => `Cambiar el ahorro de ${month}`,
    en: (month: string) => `Change savings for ${month}`,
  },
  savingsFor: {
    es: (month: string) => `Ahorro de ${month}`,
    en: (month: string) => `Savings for ${month}`,
  },
  deleteRecordedDetail: {
    es: (month: string) =>
      `Se borrará el ahorro anotado de ${month}. La meta de ese mes no cambia.`,
    en: (month: string) =>
      `The savings recorded for ${month} will be deleted. That month's goal stays the same.`,
  },
  deleteCardDetail: {
    es: (card: string) =>
      `${card}. Se eliminarán también sus cargos fijos. Esta acción no se puede deshacer.`,
    en: (card: string) => `${card}. Its fixed charges will be deleted too. This can't be undone.`,
  },
  perMonth: {
    es: (amount: string) => `${amount} al mes`,
    en: (amount: string) => `${amount} a month`,
  },
  deleteChargeDetail: {
    es: (description: string, amount: string) =>
      `${description} · ${amount} al mes. Esta acción no se puede deshacer.`,
    en: (description: string, amount: string) =>
      `${description} · ${amount} a month. This can't be undone.`,
  },
  youPayIn: {
    es: (month: string) => `Pagas en ${month}`,
    en: (month: string) => `You pay in ${month}`,
  },
  installmentsAmount: {
    es: (amount: string) => `Cuotas ${amount}`,
    en: (amount: string) => `Installments ${amount}`,
  },
  fixedChargesAmount: {
    es: (amount: string) => `Cargos fijos ${amount}`,
    en: (amount: string) => `Fixed charges ${amount}`,
  },
  paidIn: {
    es: (month: string) => `Has pagado en ${month}`,
    en: (month: string) => `Paid in ${month}`,
  },
  stillOwe: {
    es: (amount: string) => `Te falta pagar ${amount}`,
    en: (amount: string) => `You still owe ${amount}`,
  },
  paidExtra: {
    es: (amount: string) => `Pagaste de más ${amount}`,
    en: (amount: string) => `You paid ${amount} extra`,
  },
  leftAfter: {
    es: (month: string) => `Te queda por pagar después de ${month}`,
    en: (month: string) => `Left to pay after ${month}`,
  },
  installmentsIn: {
    es: (month: string) => `Cuotas de ${month}`,
    en: (month: string) => `Installments in ${month}`,
  },
  installmentOf: {
    es: (number: number, total: number) => `cuota ${number} de ${total}`,
    en: (number: number, total: number) => `installment ${number} of ${total}`,
  },
  installmentShort: {
    es: (number: number, total: number) => `cuota ${number}/${total}`,
    en: (number: number, total: number) => `installment ${number}/${total}`,
  },
  yourPaymentsIn: {
    es: (month: string) => `Tus pagos de ${month}`,
    en: (month: string) => `Your payments in ${month}`,
  },
  deletePaymentLabel: {
    es: (amount: string, date: string) => `Eliminar el pago de ${amount}, ${date}`,
    en: (amount: string, date: string) => `Delete the ${amount} payment, ${date}`,
  },
  deleteCardPaymentDetail: {
    es: (description: string, amount: string, date: string) =>
      `${description} · ${amount} · ${date}. Esta acción no se puede deshacer.`,
    en: (description: string, amount: string, date: string) =>
      `${description} · ${amount} · ${date}. This can't be undone.`,
  },
  cardPaymentSaved: {
    es: (amount: string, card: string) => `Registramos tu pago de ${amount} a ${card}.`,
    en: (amount: string, card: string) => `We recorded your ${amount} payment to ${card}.`,
  },
  estimateFor: {
    es: (month: string, amount: string) => `Estimado de ${month}: ${amount}`,
    en: (month: string, amount: string) => `Estimate for ${month}: ${amount}`,
  },
  paidInMonth: {
    es: (month: string, amount: string) => `Pagado en ${month}: ${amount}`,
    en: (month: string, amount: string) => `Paid in ${month}: ${amount}`,
  },
  cashAdvanceSaved: {
    es: (p: Advance) =>
      `Registramos tu avance de ${p.amount} con ${p.card}, ${
        p.count === 1 ? 'en 1 cuota' : `a ${p.count} cuotas`
      } de ${p.installment}.`,
    en: (p: Advance) =>
      p.count === 1
        ? `We recorded your ${p.amount} cash advance with ${p.card}, paid in 1 installment of ${p.installment}.`
        : `We recorded your ${p.amount} cash advance with ${p.card}, split into ${p.count} installments of ${p.installment}.`,
  },
  totalOwedLabel: {
    es: (amount: string) => `Debes en total, ${amount}`,
    en: (amount: string) => `Total you owe, ${amount}`,
  },
  monthlyRate: {
    es: (rate: string) => `Interés: ${rate} % al mes`,
    en: (rate: string) => `Interest: ${rate} % per month`,
  },
  totalInterest: {
    es: (amount: string) => `Interés total: ${amount}`,
    en: (amount: string) => `Total interest: ${amount}`,
  },
  loanCount: {
    es: (count: number) => (count === 1 ? '1 préstamo' : `${count} préstamos`),
    en: (count: number) => (count === 1 ? '1 loan' : `${count} loans`),
  },
  inFavor: {
    es: (amount: string) => `A tu favor ${amount}`,
    en: (amount: string) => `In your favor ${amount}`,
  },
  leftToPayLabel: {
    es: (amount: string) => `Saldo ${amount}`,
    en: (amount: string) => `Left to pay ${amount}`,
  },
  inFavorLabel: {
    es: (amount: string) => `Saldo a tu favor ${amount}`,
    en: (amount: string) => `Balance in your favor ${amount}`,
  },
  deleteDebtPaymentLabel: {
    es: (amount: string, date: string) => `Eliminar el abono de ${amount}, ${date}`,
    en: (amount: string, date: string) => `Delete the ${amount} payment, ${date}`,
  },
  deleteLoanLabel: {
    es: (amount: string, date: string) => `Eliminar el préstamo de ${amount}, ${date}`,
    en: (amount: string, date: string) => `Delete the ${amount} loan, ${date}`,
  },
  deleteDebtPaymentDetail: {
    es: (amount: string, date: string) =>
      `Se quitará el abono de ${amount} (${date}) y su movimiento. El saldo de la deuda volverá a subir. Esta acción no se puede deshacer.`,
    en: (amount: string, date: string) =>
      `The ${amount} payment (${date}) and its transaction will be removed. What you owe will go back up. This can't be undone.`,
  },
  deleteLoanDetail: {
    es: (amount: string, date: string) =>
      `Se quitará el préstamo de ${amount} (${date}) y su movimiento. Esta acción no se puede deshacer.`,
    en: (amount: string, date: string) =>
      `The ${amount} loan (${date}) and its transaction will be removed. This can't be undone.`,
  },
  deleteOnlyLoanDetail: {
    es: (amount: string, date: string, creditor: string) =>
      `Se quitará el préstamo de ${amount} (${date}) y su movimiento. Esta acción no se puede deshacer. Es el único, así que ${creditor} saldrá de tus préstamos.`,
    en: (amount: string, date: string, creditor: string) =>
      `The ${amount} loan (${date}) and its transaction will be removed. This can't be undone. It's the only one, so ${creditor} will be removed from your loans.`,
  },
  debtPaymentSaved: {
    es: (amount: string, creditor: string) => `Registramos tu abono de ${amount} a ${creditor}.`,
    en: (amount: string, creditor: string) => `We recorded your ${amount} payment to ${creditor}.`,
  },
  debtSettled: {
    es: (creditor: string) => `Ya no le debes nada a ${creditor}.`,
    en: (creditor: string) => `You no longer owe ${creditor} anything.`,
  },
  paymentBeforeLoan: {
    es: (date: string) => `El abono no puede ser anterior al préstamo (${date}).`,
    en: (date: string) => `A payment can't be dated before the loan (${date}).`,
  },
  stillOweDebt: {
    es: (amount: string) => `Todavía le debes ${amount}.`,
    en: (amount: string) => `You still owe ${amount}.`,
  },
  loanSaved: {
    es: (creditor: string, amount: string) => `Registramos que ${creditor} te prestó ${amount}.`,
    en: (creditor: string, amount: string) => `We recorded that ${creditor} lent you ${amount}.`,
  },
  loanAdded: {
    es: (amount: string, creditor: string) =>
      `Sumamos ${amount} a lo que ya le debes a ${creditor}.`,
    en: (amount: string, creditor: string) =>
      `We added ${amount} to what you already owe ${creditor}.`,
  },
  transactionCount: {
    es: (count: number) => (count === 1 ? '1 movimiento' : `${count} movimientos`),
    en: (count: number) => (count === 1 ? '1 transaction' : `${count} transactions`),
  },
  deleteCategoryQuestion: {
    es: (name: string) => `¿Eliminar "${name}"?`,
    en: (name: string) => `Delete "${name}"?`,
  },
  deleteCategoryNotice: { es: categoryNoticeEs, en: categoryNoticeEn },

  // Presupuesto: pantalla principal
  loadingBudget: { es: 'Cargando tu presupuesto', en: 'Loading your budget' },
  budgetLoadFailed: {
    es: 'No pudimos cargar tu presupuesto. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your budget. Please try again in a few minutes.",
  },
  loadingFixedExpenses: { es: 'Cargando tus gastos fijos', en: 'Loading your fixed expenses' },
  fixedExpensesLoadFailed: {
    es: 'No pudimos cargar tus gastos fijos. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your fixed expenses. Please try again in a few minutes.",
  },
  leftToPay: { es: 'Te falta pagar', en: 'Left to pay' },
  nothingPending: {
    es: 'No tienes nada pendiente este mes.',
    en: 'You have nothing pending this month.',
  },
  unpaidFixedExpenses: { es: 'Gastos fijos sin pagar', en: 'Unpaid fixed expenses' },
  cardsEstimate: { es: 'Tarjetas (estimado)', en: 'Cards (estimate)' },
  upToDate: { es: 'Al día', en: 'Up to date' },
  fixedExpenses: { es: 'Gastos fijos', en: 'Fixed expenses' },
  noFixedExpenses: {
    es: 'No tienes gastos fijos en este mes. Los de otros meses no se copian.',
    en: "You don't have fixed expenses this month. Those from other months aren't copied.",
  },
  addFixedExpense: { es: '+ Agregar gasto fijo', en: '+ Add fixed expense' },
  paid: { es: 'Pagado', en: 'Paid' },
  paidByCard: { es: 'Pagado con tarjeta', en: 'Paid by card' },
  paidEstimate: {
    es: (amount: string) => `Pagado · estimado ${amount}`,
    en: (amount: string) => `Paid · estimate ${amount}`,
  },
  paidByCardEstimate: {
    es: (amount: string) => `Pagado con tarjeta · estimado ${amount}`,
    en: (amount: string) => `Paid by card · estimate ${amount}`,
  },
  estimatePending: { es: 'Estimado · pendiente', en: 'Estimate · pending' },
  noBudgetCategories: {
    es: 'Todavía no hay gastos ni límites en este mes.',
    en: 'There are no expenses or limits this month yet.',
  },
  noLimit: { es: 'Sin límite', en: 'No limit' },
  overBy: {
    es: (amount: string) => `Te pasaste por ${amount}`,
    en: (amount: string) => `Over by ${amount}`,
  },
  projectedAmount: {
    es: (amount: string) => `Proyectado: ${amount}`,
    en: (amount: string) => `Projected: ${amount}`,
  },
  spentOfLimit: {
    es: (spent: string, limit: string) => `gastado ${spent} de ${limit}`,
    en: (spent: string, limit: string) => `spent ${spent} of ${limit}`,
  },
  spentAmount: {
    es: (spent: string) => `gastado ${spent}`,
    en: (spent: string) => `spent ${spent}`,
  },
  budgeted: { es: 'Presupuestado', en: 'Budgeted' },
  spent: { es: 'Gastado', en: 'Spent' },
  projected: { es: 'Proyectado', en: 'Projected' },
  editLimits: { es: 'Editar límites por categoría', en: 'Edit category limits' },

  // Presupuesto: límites por categoría
  categoryLimits: { es: 'Límites por categoría', en: 'Category limits' },
  limitsHelp: { es: 'Cada mes tiene sus propios límites.', en: 'Each month has its own limits.' },
  limitsFallback: {
    es: 'Sin límite propio se usa la suma de tus gastos fijos.',
    en: 'With no limit of its own, the total of your fixed expenses is used.',
  },
  loadingLimits: { es: 'Cargando tus límites', en: 'Loading your limits' },
  limitsLoadFailed: {
    es: 'No pudimos cargar tus límites. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your limits. Please try again in a few minutes.",
  },
  noExpenseCategories: {
    es: 'Todavía no tienes categorías de egresos.',
    en: "You don't have any expense categories yet.",
  },
  limitOf: {
    es: (name: string) => `Límite de ${name}`,
    en: (name: string) => `${name} limit`,
  },
  monthLimit: { es: 'Límite del mes', en: "Month's limit" },
  removeLimit: { es: 'Quitar límite', en: 'Remove limit' },
  removeLimitQuestion: { es: '¿Quitar este límite?', en: 'Remove this limit?' },
  removeLimitDetail: {
    es: (name: string, month: string) =>
      `${name} quedará sin límite en ${month}. Tus gastos no se borran.`,
    en: (name: string, month: string) =>
      `${name} will have no limit in ${month}. Your expenses aren't deleted.`,
  },
  saveLimitFailed: {
    es: 'No pudimos guardar el límite. Revisa el valor e inténtalo de nuevo.',
    en: "We couldn't save the limit. Check the amount and try again.",
  },
  removeLimitFailed: {
    es: 'No pudimos quitar el límite. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't remove the limit. Please try again in a few minutes.",
  },

  // Presupuesto: hoja del gasto fijo
  fixedExpense: { es: 'Gasto fijo', en: 'Fixed expense' },
  expenseExample: { es: 'Ej: Arriendo', en: 'E.g. Rent' },
  chooseCategory: { es: 'Elegir categoría', en: 'Choose category' },
  estimatedMonthly: { es: 'Valor estimado mensual', en: 'Estimated monthly amount' },
  fixedExpenseNote: {
    es: 'Los cargos fijos de tus tarjetas ya se cuentan en Tarjetas y los abonos se registran en Préstamos: no los agregues aquí.',
    en: "Your cards' fixed charges are already counted in Cards, and payments are recorded in Loans: don't add them here.",
  },
  markAsPaid: { es: 'Marcar como pagado', en: 'Mark as paid' },
  removeFromMonth: { es: 'Quitar de este mes', en: 'Remove from this month' },
  expenseNameRequired: { es: 'Escribe el nombre del gasto.', en: 'Enter the expense name.' },
  categoryRequired: { es: 'Elige una categoría.', en: 'Choose a category.' },
  obligationGone: {
    es: 'Este gasto fijo ya no existe.',
    en: 'This fixed expense no longer exists.',
  },
  removeExpenseQuestion: { es: '¿Quitar este gasto fijo?', en: 'Remove this fixed expense?' },
  removeExpenseDetail: {
    es: (name: string, month: string) =>
      `Se quitará "${name}" de ${month}. No se borra ningún gasto ya registrado.`,
    en: (name: string, month: string) =>
      `"${name}" will be removed from ${month}. No expense you already recorded is deleted.`,
  },
  removeExpenseFailed: {
    es: 'No pudimos quitar el gasto fijo. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't remove the fixed expense. Please try again in a few minutes.",
  },

  // Presupuesto: marcar como pagado y deshacer
  howDidYouPayIt: { es: '¿Cómo lo pagaste?', en: 'How did you pay?' },
  payNow: { es: 'Registrar el pago ahora', en: 'Record the payment now' },
  payNoted: { es: 'Ya lo anoté en Movimientos', en: 'I already noted it in Transactions' },
  payByCard: { es: 'Lo pagué con tarjeta de crédito', en: 'I paid with a credit card' },
  payNotedHelp: {
    es: 'Si ya lo anotaste, elígelo para no contarlo dos veces.',
    en: "If you already noted it, choose it so it isn't counted twice.",
  },
  amountPaid: { es: 'Valor pagado', en: 'Amount paid' },
  paymentMethodRequired: { es: 'Elige cómo pagaste.', en: 'Choose how you paid.' },
  dateRequired: { es: 'Elige la fecha.', en: 'Choose the date.' },
  loadingPurchases: { es: 'Cargando tus compras', en: 'Loading your purchases' },
  pickerLoadFailed: {
    es: 'No pudimos cargar la lista. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load the list. Please try again in a few minutes.",
  },
  noExpensesToChoose: {
    es: 'No hay gastos anotados para elegir.',
    en: 'There are no recorded expenses to choose from.',
  },
  noCardsToChoose: {
    es: 'No tienes tarjetas. Regístrala en Tarjetas.',
    en: "You don't have any cards. Add one in Cards.",
  },
  noPurchases: {
    es: 'Esta tarjeta no tiene compras. Regístrala en Tarjetas.',
    en: 'This card has no purchases. Add one in Cards.',
  },
  seeMore: { es: 'Ver más', en: 'See more' },
  alreadyPaid: {
    es: 'Este gasto fijo ya está pagado. Para cambiar el pago, primero deshazlo.',
    en: 'This fixed expense is already paid. To change the payment, undo it first.',
  },
  expenseInUse: {
    es: 'Con este gasto ya pagaste otro gasto fijo. Elige otro o registra uno nuevo.',
    en: 'You already used this expense to pay another fixed expense. Choose another one or record a new one.',
  },
  chosenTransactionGone: {
    es: 'Este movimiento ya no existe. Elige otro.',
    en: 'This transaction no longer exists. Choose another one.',
  },
  chosenPurchaseGone: {
    es: 'Esta compra ya no existe. Elige otra.',
    en: 'This purchase no longer exists. Choose another one.',
  },
  undoPayment: { es: 'Deshacer el pago', en: 'Undo payment' },
  undoPaymentQuestion: { es: '¿Deshacer el pago?', en: 'Undo the payment?' },
  undoDetailTransaction: {
    es: (name: string) =>
      `"${name}" quedará pendiente. El gasto no se borra: sigue en Movimientos. Si no lo hiciste, elimínalo allí.`,
    en: (name: string) =>
      `"${name}" will go back to pending. The expense isn't deleted: it stays in Transactions. If you didn't make it, delete it there.`,
  },
  undoDetailCard: {
    es: (name: string) => `"${name}" quedará pendiente. La compra con tarjeta no se borra.`,
    en: (name: string) => `"${name}" will go back to pending. The card purchase isn't deleted.`,
  },
  undoPaymentFailed: {
    es: 'No pudimos deshacer el pago. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't undo the payment. Please try again in a few minutes.",
  },

  // Ingresos recurrentes
  recurringIncomes: { es: 'Ingresos recurrentes', en: 'Recurring income' },
  yourMonthGoal: { es: 'Tu meta este mes', en: 'Your goal this month' },
  recurringIncome: { es: 'Ingreso recurrente', en: 'Recurring income' },
  whatTheyAre: { es: 'Qué son', en: 'What they are' },
  recurringIntro: {
    es: 'Se agregan automáticamente cada mes hasta que los desactives.',
    en: 'They are added automatically every month until you turn them off.',
  },
  addRecurringIncome: { es: '+ Agregar ingreso recurrente', en: '+ Add recurring income' },
  loadingRecurringIncomes: {
    es: 'Cargando tus ingresos recurrentes',
    en: 'Loading your recurring income',
  },
  recurringLoadFailed: {
    es: 'No pudimos cargar tus ingresos recurrentes. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your recurring income. Please try again in a few minutes.",
  },
  noRecurringIncomes: {
    es: 'Todavía no tienes ingresos recurrentes. Agrega tu salario u otro ingreso que llegue cada mes.',
    en: "You don't have any recurring income yet. Add your salary or any other income that arrives every month.",
  },
  recurringSubtitle: {
    es: (method: string, day: number) => `${method} · día ${day} de cada mes`,
    en: (method: string, day: number) => `${method} · day ${day} of each month`,
  },
  turnedOff: { es: 'Desactivado', en: 'Turned off' },
  recurringPrepareFailed: {
    es: 'No pudimos actualizar tus ingresos recurrentes. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't update your recurring income. Please try again in a few minutes.",
  },
  recurringToggleFailed: {
    es: 'No pudimos cambiar el ingreso recurrente. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't change the recurring income. Please try again in a few minutes.",
  },
  recurringDeleteFailed: {
    es: 'No pudimos eliminar el ingreso recurrente. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't delete the recurring income. Please try again in a few minutes.",
  },
  recurringGone: {
    es: 'Este ingreso recurrente ya no existe.',
    en: 'This recurring income no longer exists.',
  },
  todayIsTheDay: { es: 'Hoy es el día de este ingreso', en: "Today is this income's day" },
  todayOnCreate: {
    es: 'Este mes se va a agregar ahora. Si ya lo registraste a mano, quedaría dos veces.',
    en: "This month's income will be added now. If you already entered it by hand, it would appear twice.",
  },
  todayOnReactivate: {
    es: 'Si hoy es el día de llegada y este mes aún no se había agregado, se agregará ahora; si ya lo registraste a mano, quedaría dos veces.',
    en: "If today is the arrival day and this month's income hasn't been added yet, it will be added now; if you already entered it by hand, it would appear twice.",
  },
  saveAnyway: { es: 'Guardar igual', en: 'Save anyway' },
  descriptionLabel: { es: 'Descripción', en: 'Description' },
  recurringExample: { es: 'Ej: Salario', en: 'E.g. Salary' },
  amountLabel: { es: 'Monto', en: 'Amount' },
  chooseMethod: { es: 'Elegir método', en: 'Choose method' },
  dayOfMonth: { es: 'Día del mes en que llega', en: 'Day of the month it arrives' },
  dayExample: { es: 'Ej: 30', en: 'E.g. 30' },
  shortMonthNote: {
    es: 'Si el mes tiene menos días, se agrega el último día del mes.',
    en: 'If the month has fewer days, it is added on the last day of the month.',
  },
  howItWorks: { es: 'Cómo funciona', en: 'How it works' },
  recurringHow: {
    es: 'Este ingreso se agrega automáticamente cada mes, en la fecha indicada, hasta que lo desactives.',
    en: 'This income is added automatically every month, on the date you set, until you turn it off.',
  },
  activeLabel: { es: 'Activo', en: 'Active' },
  saveRecurringIncome: { es: 'Guardar ingreso recurrente', en: 'Save recurring income' },
  deleteRecurringIncome: { es: 'Eliminar ingreso recurrente', en: 'Delete recurring income' },
  currentCategory: { es: 'Categoría actual', en: 'Current category' },
  loadingCategory: { es: 'Cargando categoría', en: 'Loading category' },
  recurringDescriptionRequired: { es: 'Escribe una descripción.', en: 'Enter a description.' },
  recurringMethodRequired: { es: 'Elige cómo te pagan.', en: 'Choose how you get paid.' },
  recurringDayRequired: {
    es: 'Escribe el día del mes en que llega.',
    en: 'Enter the day of the month it arrives.',
  },
  recurringDayOutOfRange: {
    es: 'El día debe estar entre 1 y 31.',
    en: 'The day must be between 1 and 31.',
  },
  deleteRecurringQuestion: {
    es: '¿Eliminar este ingreso recurrente?',
    en: 'Delete this recurring income?',
  },
  deleteRecurringDetail: {
    es: 'Se dejará de agregar cada mes. Los ingresos que ya se agregaron se quedan en Movimientos.',
    en: 'It will no longer be added every month. The income already added stays in Transactions.',
  },

  // Seguridad social
  socialSecurity: { es: 'Seguridad social', en: 'Social security' },
  contributionsIntro: {
    es: 'Configura tus descuentos de ley para ver tu ingreso neto.',
    en: 'Set up your legal deductions to see your net income.',
  },
  loadingSettings: { es: 'Cargando tu configuración', en: 'Loading your settings' },
  settingsLoadFailed: {
    es: 'No pudimos cargar tu configuración. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your settings. Please try again in a few minutes.",
  },
  deductAutomatically: { es: 'Descontar automáticamente', en: 'Deduct automatically' },
  healthPercentage: { es: '% Salud', en: '% Health' },
  pensionPercentage: { es: '% Pensión', en: '% Pension' },
  arlPercentage: { es: '% ARL', en: '% Occupational risk (ARL)' },
  arlExample: { es: 'Ej: 0,522', en: 'E.g. 0.522' },
  contributionBase: { es: 'Base de cotización mensual', en: 'Monthly contribution base' },
  howItApplies: { es: 'Cómo se aplica', en: 'How it applies' },
  contributionsHow: {
    es: 'Estos porcentajes se descuentan de tu ingreso propio de cada mes. Por ahora, tu ahorro y tus recomendaciones se siguen calculando con tu ingreso sin descuentos.',
    en: 'These percentages are deducted from your own income each month. For now, your savings and recommendations are still calculated with your income before deductions.',
  },
  retroactiveNote: {
    es: 'Al guardar, esto se aplica también a los meses que ya pasaron.',
    en: 'When you save, this also applies to months that have already passed.',
  },
  saveSettings: { es: 'Guardar configuración', en: 'Save settings' },
  invalidPercentage: {
    es: 'Escribe un porcentaje válido, por ejemplo 0,522.',
    en: 'Enter a valid percentage, for example 0.522.',
  },
  percentageOutOfRange: {
    es: 'Cada porcentaje debe estar entre 0 y 100.',
    en: 'Each percentage must be between 0 and 100.',
  },
  percentagesTooHigh: {
    es: 'Salud, pensión y ARL no pueden sumar más de 100 %.',
    en: 'Health, pension and ARL cannot add up to more than 100 %.',
  },
  noChangesToSave: { es: 'No hay cambios por guardar.', en: 'There are no changes to save.' },
  emptyPercentage: {
    es: 'Escribe un porcentaje en cada campo. Si alguno no aplica, escribe 0.',
    en: 'Enter a percentage in every field. If one does not apply, enter 0.',
  },
  settingsSaved: {
    es: 'Configuración guardada. Se aplica también a los meses que ya pasaron.',
    en: 'Settings saved. They also apply to months that have already passed.',
  },
  saveSettingsFailed: {
    es: 'No pudimos guardar tu configuración. Revisa los datos e inténtalo de nuevo.',
    en: "We couldn't save your settings. Check the details and try again.",
  },
  loadingSummary: { es: 'Cargando tu resumen', en: 'Loading your summary' },
  summaryLoadFailed: {
    es: 'No pudimos cargar tu resumen. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your summary. Please try again in a few minutes.",
  },
  ownIncome: { es: 'Ingreso propio', en: 'Own income' },
  health: { es: 'Salud', en: 'Health' },
  pension: { es: 'Pensión', en: 'Pension' },
  arl: { es: 'ARL', en: 'ARL' },
  totalDeducted: { es: 'Total descontado', en: 'Total deducted' },
  netIncome: { es: 'Ingreso neto', en: 'Net income' },
  deductionsOff: { es: 'Los descuentos están desactivados.', en: 'Deductions are turned off.' },
  incomeTooLow: {
    es: 'Este mes tus ingresos no alcanzan para todos los aportes: solo se descuenta lo que ingresó.',
    en: "This month your income isn't enough to cover every contribution: only what came in is deducted.",
  },
  indicatorsTitle: { es: 'Indicadores del mes', en: "This month's indicators" },
  periodIndicatorsTitle: { es: 'Indicadores del periodo', en: "This period's indicators" },
  loadingIndicators: { es: 'Cargando tus indicadores', en: 'Loading your indicators' },
  indicatorsLoadFailed: {
    es: 'No pudimos cargar tus indicadores. Inténtalo de nuevo en unos minutos.',
    en: "We couldn't load your indicators. Try again in a few minutes.",
  },
  deductedContributions: { es: 'Aportes descontados', en: 'Contributions deducted' },
  contributionsNote: {
    es: 'Los aportes de seguridad social se descuentan de tu ingreso propio. Los porcentajes se calculan sobre tu ingreso neto. Ya están tomados en cuenta: no necesitas registrarlos como egreso.',
    en: "Your social security contributions are deducted from your own income. Percentages are based on your net income. They are already counted: you don't need to record them as an expense.",
  },
  moneyOut: { es: 'Lo que salió', en: 'Money out' },
  moneyOutHelp: {
    es: 'Incluye lo que pagaste de tarjetas y a tus deudas.',
    en: 'Includes what you paid on cards and toward your debts.',
  },
  leftThisMonth: { es: 'Te quedó este mes', en: 'Left this month' },
  leftThisPeriod: { es: 'Te quedó en el periodo', en: 'Left this period' },
  indicatorsSavingsNote: {
    es: 'Aquí tu ahorro se calcula con tu ingreso neto. En «Meta de ahorro» se calcula con tu ingreso sin aportes.',
    en: 'Here your savings are calculated with your net income. In "Savings goal" they are calculated with your income before contributions.',
  },
  spentOfIncome: { es: 'Gastado de tu ingreso', en: 'Spent of your income' },
  savedOfIncome: { es: 'Ahorrado de tu ingreso', en: 'Saved of your income' },
  overspentMonth: {
    es: 'Este mes gastaste más de lo que ganaste.',
    en: 'This month you spent more than you earned.',
  },
  noBaseForPercentages: {
    es: 'Sin ingreso este mes, no podemos calcular los porcentajes.',
    en: "With no income this month, we can't calculate the percentages.",
  },
  overspentPeriod: {
    es: 'En este periodo gastaste más de lo que ganaste.',
    en: 'This period you spent more than you earned.',
  },
  noBasePeriod: {
    es: 'Sin ingreso en este periodo, no podemos calcular los porcentajes.',
    en: "With no income this period, we can't calculate the percentages.",
  },
  receivedNote: {
    es: 'Préstamos y avances. No cuenta como ingreso propio.',
    en: 'Loans and advances. It does not count as your own income.',
  },
  percentValue: {
    es: (value: number) => `${value} %`,
    en: (value: number) => `${value}%`,
  },
};

// Aquí tsc comprueba que cada clave tenga todos los idiomas y del mismo tipo que el español (CA-RF47-05)
const TEXTS: {
  [K in keyof typeof DICTIONARY]: Record<Language, (typeof DICTIONARY)[K]['es']>;
} = DICTIONARY;

/** El texto en el idioma de la app. */
export const t = <K extends keyof typeof DICTIONARY>(key: K): (typeof DICTIONARY)[K]['es'] =>
  TEXTS[key][LANGUAGE];
