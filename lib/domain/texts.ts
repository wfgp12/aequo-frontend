import { LANGUAGE } from '@/lib/utils/language';

// Diccionario de la interfaz (ADR-0018). `en` tiene el tipo de `es`: si falta un texto en inglés, tsc falla.
// Los datos variables van como parámetros y cada frase se escribe completa en cada idioma.
// ponytail: faltan reportes, ahorro, tarjetas, préstamos, categorías y perfil (segunda entrega del issue #78).

/** El primer intento de crear sigue en proceso. `thing` se interpola en la frase en español. */
const inProgressEs = (thing: string) =>
  `Tu ${thing} todavía se está guardando. Espera unos segundos e inténtalo de nuevo.`;
const saveRecordFailedEs = (thing: string) =>
  `No pudimos guardar tu ${thing}. Revisa los datos e inténtalo de nuevo.`;

const es = {
  // Comunes
  back: 'Atrás',
  goBack: 'Volver',
  next: 'Siguiente',
  save: 'Guardar',
  cancel: 'Cancelar',
  remove: 'Eliminar',
  close: 'Cerrar',
  retry: 'Reintentar',
  income: 'Ingreso',
  expense: 'Egreso',
  cash: 'Efectivo',
  debitCard: 'Tarjeta débito',
  creditCard: 'Tarjeta crédito',
  creditCardTitle: 'Tarjeta de crédito',
  transfer: 'Transferencia',
  today: 'Hoy',
  yesterday: 'Ayer',
  otherDate: 'Otra fecha',
  networkError: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',

  // Fechas
  weekDays: ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'],
  calendarTitle: (month: string, year: number) =>
    `${month.charAt(0).toUpperCase()}${month.slice(1)} de ${year}`,
  previousMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',

  // Pantalla no encontrada
  notFoundTitle: 'Pantalla no encontrada',
  notFoundMessage: 'Esta pantalla no existe.',
  backToHome: 'Volver al inicio',

  // Inicio de sesión
  tagline: 'Tus finanzas claras, sin hojas de cálculo.',
  continueWithGoogle: 'Continuar con Google',
  dataNotice: 'Al continuar aceptas el tratamiento de tus datos.',
  useTestSession: 'Entrar con sesión de prueba',
  accountNotVerified: 'No pudimos verificar tu cuenta. Inténtalo de nuevo.',
  signInFailed: 'No pudimos iniciar tu sesión. Inténtalo de nuevo en unos minutos.',
  testSessionUnavailable:
    'La sesión de prueba no está disponible. En el backend revisa NODE_ENV=development y DEV_SESSION_ENABLED=true.',

  // Inicio
  greeting: (name?: string) => `Hola, ${name ?? ''}`,
  addIncome: 'Registrar ingreso',
  addExpense: 'Registrar egreso',
  transactions: 'Movimientos',
  reports: 'Reportes',
  savingsGoal: 'Meta de ahorro',
  cards: 'Tarjetas',
  loans: 'Préstamos',
  myCategories: 'Mis categorías',
  myProfile: 'Mi perfil',

  // Registro: encabezado, monto y categoría
  newExpense: 'Nuevo egreso',
  newIncome: 'Nuevo ingreso',
  stepCount: (step: number, total: number) => `${step} de ${total}`,
  stepLabel: (step: number, total: number) => `Paso ${step} de ${total}`,
  howMuchSpent: '¿Cuánto gastaste?',
  howMuchReceived: '¿Cuánto recibiste?',
  amountInPesos: 'Monto en pesos',
  colombianPesos: 'Pesos colombianos (COP)',
  whichCategory: '¿En qué categoría?',
  loadingCategories: 'Cargando categorías',
  searchCategory: 'Buscar categoría',
  noCategoriesFound: 'No encontramos categorías con ese nombre.',
  personal: 'Personal',
  addCategory: 'Agregar categoría',
  addCategoryButton: '+ Agregar categoría',
  categoriesLoadFailed: 'No pudimos cargar tus categorías. Inténtalo de nuevo en unos minutos.',

  // Categoría nueva
  newCategory: 'Nueva categoría',
  type: 'Tipo',
  name: 'Nombre',
  categoryExample: 'Ej. Mascotas',
  categoryNameRequired: 'Escribe un nombre para la categoría.',
  categoryNameTooLong: 'El nombre puede tener hasta 40 letras.',
  categoryExists: 'Ya existe una categoría con ese nombre. Prueba con otro.',
  saveCategoryFailed: 'No pudimos guardar la categoría. Revisa el nombre e inténtalo de nuevo.',

  // Método de pago y tarjeta
  howDidYouPay: '¿Cómo pagaste?',
  howDidYouReceive: '¿Cómo lo recibiste?',
  whichCard: '¿Con cuál tarjeta fue?',
  loadingCards: 'Cargando tus tarjetas',
  noCardsYet: 'Todavía no tienes tarjetas. Agrega la primera para continuar.',
  addCard: '+ Agregar tarjeta',
  rate: (rate: string) => `Tasa ${rate} % E.A.`,
  cardsLoadFailed: 'No pudimos cargar tus tarjetas. Inténtalo de nuevo en unos minutos.',
  newCard: 'Nueva tarjeta',
  alias: 'Alias',
  aliasExample: 'Ej: Visa Bancolombia',
  interestRate: 'Tasa de interés E.A.',
  rateExample: 'Ej: 24%',
  interestFreeSingle: 'Compras a 1 cuota sin intereses',
  saveCard: 'Guardar tarjeta',
  aliasRequired: 'Escribe un alias para tu tarjeta.',
  aliasTooLong: 'El alias no puede tener más de 50 caracteres.',
  rateRequired: 'Escribe la tasa de interés. Si tu tarjeta no cobra intereses, escribe 0.',
  rateTooHigh: 'La tasa no puede pasar de 100.',
  cardExists: 'Ya tienes una tarjeta con ese alias. Elige otro.',
  saveCardFailed: 'No pudimos guardar tu tarjeta. Revisa los datos e inténtalo de nuevo.',

  // Cuotas
  howManyInstallments: '¿Cuántas cuotas?',
  installments: (count: number) => (count === 1 ? '1 cuota' : `${count} cuotas`),
  other: 'Otra',
  installmentCount: 'Número de cuotas',
  installmentsRange: (max: number) => `Las cuotas van de 1 a ${max}.`,
  firstPaymentQuestion: '¿En qué mes pagas la primera cuota?',
  calculatingInstallment: 'Calculando tu cuota',
  estimatedInstallment: 'Cuota estimada',
  singleInstallmentNoInterest: '1 cuota: pago único, sin interés.',
  installmentNote: 'Estimado con la tasa de tu tarjeta. El valor real de tu extracto puede variar.',
  cardGone: 'Esta tarjeta ya no existe. Vuelve atrás y elige otra.',
  installmentPreviewFailed: 'No pudimos calcular tu cuota. Inténtalo de nuevo.',

  // Fecha, nota, resumen y confirmación
  whenWasIt: '¿Cuándo fue?',
  addNoteQuestion: '¿Quieres agregar una nota?',
  optional: 'Opcional',
  noteExample: 'Ej: almuerzo con el equipo',
  note: 'Nota',
  summary: 'Resumen',
  amount: 'Valor',
  category: 'Categoría',
  method: 'Método',
  card: 'Tarjeta',
  installmentsLabel: 'Cuotas',
  firstPayment: 'Primer pago',
  lastPayment: 'Último pago',
  date: 'Fecha',
  allSet: '¡Listo!',
  done: 'Listo',
  expenseSaved: (amount: string, category: string) =>
    `Registramos tu egreso de $ ${amount} en ${category}.`,
  incomeSaved: (amount: string, category: string) =>
    `Registramos tu ingreso de $ ${amount} en ${category}.`,
  purchaseSaved: (p: {
    amount: string;
    category: string;
    card: string;
    count: number;
    installment: string;
  }) =>
    `Registramos tu compra de $ ${p.amount} en ${p.category} con ${p.card}, ${
      p.count === 1 ? 'en 1 cuota' : `a ${p.count} cuotas`
    } de $ ${p.installment}.`,

  // Errores al guardar el registro
  inProgress: inProgressEs,
  saveRecordFailed: saveRecordFailedEs,
  categoryGone: 'Esta categoría ya no existe. Vuelve atrás y elige otra.',
  cardOrCategoryGone:
    'La tarjeta o la categoría que elegiste ya no existe. Vuelve atrás y elige otra.',

  // Movimientos
  from: 'Desde',
  to: 'Hasta',
  noDate: 'sin fecha',
  emptyDate: 'dd/mm/aaaa',
  clearDate: 'Quitar esta fecha',
  loadingTransactions: 'Cargando tus movimientos',
  noTransactions: 'No hay movimientos en este periodo.',
  loadingMore: 'Cargando más…',
  transactionsLoadFailed: 'No pudimos cargar tus movimientos. Inténtalo de nuevo en unos minutos.',
  moreTransactionsLoadFailed:
    'No pudimos cargar más movimientos. Inténtalo de nuevo en unos minutos.',
  noCategory: 'Sin categoría',
  moneyReceived: 'Dinero recibido',
  cardPayment: 'Pago de tarjeta',
  debtPayment: 'Abono a una deuda',

  // Editar y eliminar
  editTransaction: 'Editar movimiento',
  paymentMethod: 'Método de pago',
  choose: 'Elegir',
  description: 'Descripción (opcional)',
  addNote: 'Agrega una nota',
  saveChanges: 'Guardar cambios',
  deleteTransaction: 'Eliminar movimiento',
  cardNoticeOnEdit:
    'Las compras con tarjeta de crédito se registran desde «Registrar egreso». Aquí elige otro método.',
  chooseIncomeCategory: 'Elige una categoría de ingreso para guardar.',
  chooseExpenseCategory: 'Elige una categoría de egreso para guardar.',
  categoryGoneOnEdit: 'Esta categoría ya no existe. Elige otra.',
  transactionGone: 'Este movimiento ya no existe.',
  cannotEditHere: 'Este movimiento viene de tarjetas o deudas y no se puede cambiar aquí.',
  saveChangesFailed: 'No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo.',
  deleteTransactionQuestion: '¿Eliminar este movimiento?',
  deleteTransactionDetail: (title: string, amount: string, date: string) =>
    `${title} · $ ${amount} · ${date} Esta acción no se puede deshacer.`,
  cannotDeleteHere: 'Este movimiento viene de tarjetas o deudas y no se puede eliminar aquí.',
  deleteTransactionFailed: 'No pudimos eliminar el movimiento. Inténtalo de nuevo en unos minutos.',
};

// Lo que todavía no tiene frase en inglés (segunda entrega) se dice completo en español
const IN_PROGRESS_EN: Record<string, string> = {
  movimiento: 'Your transaction is still being saved. Wait a few seconds and try again.',
  compra: 'Your purchase is still being saved. Wait a few seconds and try again.',
  categoría: 'Your category is still being saved. Wait a few seconds and try again.',
  tarjeta: 'Your card is still being saved. Wait a few seconds and try again.',
};
const SAVE_RECORD_FAILED_EN: Record<string, string> = {
  movimiento: "We couldn't save your transaction. Check the details and try again.",
  compra: "We couldn't save your purchase. Check the details and try again.",
};

const en: typeof es = {
  back: 'Back',
  goBack: 'Back',
  next: 'Next',
  save: 'Save',
  cancel: 'Cancel',
  remove: 'Delete',
  close: 'Close',
  retry: 'Try again',
  income: 'Income',
  expense: 'Expense',
  cash: 'Cash',
  debitCard: 'Debit card',
  creditCard: 'Credit card',
  creditCardTitle: 'Credit card',
  transfer: 'Bank transfer',
  today: 'Today',
  yesterday: 'Yesterday',
  otherDate: 'Another date',
  networkError: "We can't reach the server. Check your internet connection and try again.",

  weekDays: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  calendarTitle: (month, year) => `${month} ${year}`,
  previousMonth: 'Previous month',
  nextMonth: 'Next month',

  notFoundTitle: 'Screen not found',
  notFoundMessage: "This screen doesn't exist.",
  backToHome: 'Back to home',

  tagline: 'Your money made clear, no spreadsheets.',
  continueWithGoogle: 'Continue with Google',
  dataNotice: 'By continuing, you agree to how we handle your data.',
  useTestSession: 'Use test session',
  accountNotVerified: "We couldn't verify your account. Please try again.",
  signInFailed: "We couldn't sign you in. Please try again in a few minutes.",
  testSessionUnavailable:
    "The test session isn't available. In the backend, check NODE_ENV=development and DEV_SESSION_ENABLED=true.",

  greeting: (name) => `Hi, ${name ?? ''}`,
  addIncome: 'Add income',
  addExpense: 'Add expense',
  transactions: 'Transactions',
  reports: 'Reports',
  savingsGoal: 'Savings goal',
  cards: 'Cards',
  loans: 'Loans',
  myCategories: 'My categories',
  myProfile: 'My profile',

  newExpense: 'New expense',
  newIncome: 'New income',
  stepCount: (step, total) => `${step} of ${total}`,
  stepLabel: (step, total) => `Step ${step} of ${total}`,
  howMuchSpent: 'How much did you spend?',
  howMuchReceived: 'How much did you receive?',
  amountInPesos: 'Amount in pesos',
  colombianPesos: 'Colombian pesos (COP)',
  whichCategory: 'Which category?',
  loadingCategories: 'Loading categories',
  searchCategory: 'Search category',
  noCategoriesFound: "We couldn't find categories with that name.",
  personal: 'Personal',
  addCategory: 'Add category',
  addCategoryButton: '+ Add category',
  categoriesLoadFailed: "We couldn't load your categories. Please try again in a few minutes.",

  newCategory: 'New category',
  type: 'Type',
  name: 'Name',
  categoryExample: 'E.g. Pets',
  categoryNameRequired: 'Enter a name for the category.',
  categoryNameTooLong: 'The name can have up to 40 characters.',
  categoryExists: 'A category with that name already exists. Try another one.',
  saveCategoryFailed: "We couldn't save the category. Check the name and try again.",

  howDidYouPay: 'How did you pay?',
  howDidYouReceive: 'How did you receive it?',
  whichCard: 'Which card did you use?',
  loadingCards: 'Loading your cards',
  noCardsYet: "You don't have any cards yet. Add your first one to continue.",
  addCard: '+ Add card',
  rate: (rate) => `Yearly rate ${rate} %`,
  cardsLoadFailed: "We couldn't load your cards. Please try again in a few minutes.",
  newCard: 'New card',
  alias: 'Nickname',
  aliasExample: 'E.g. Visa Bancolombia',
  interestRate: 'Yearly rate',
  rateExample: 'E.g. 24%',
  interestFreeSingle: 'No interest on 1-installment purchases',
  saveCard: 'Save card',
  aliasRequired: 'Enter a nickname for your card.',
  aliasTooLong: "The nickname can't be longer than 50 characters.",
  rateRequired: "Enter the interest rate. If your card doesn't charge interest, enter 0.",
  rateTooHigh: "The rate can't be more than 100.",
  cardExists: 'You already have a card with that nickname. Choose another one.',
  saveCardFailed: "We couldn't save your card. Check the details and try again.",

  howManyInstallments: 'How many installments?',
  installments: (count) => (count === 1 ? '1 installment' : `${count} installments`),
  other: 'Other',
  installmentCount: 'Number of installments',
  installmentsRange: (max) => `Choose from 1 to ${max} installments.`,
  firstPaymentQuestion: 'In which month do you pay the first installment?',
  calculatingInstallment: 'Calculating your installment',
  estimatedInstallment: 'Estimated installment',
  singleInstallmentNoInterest: '1 installment: single payment, no interest.',
  installmentNote:
    "Estimated with your card's rate. The actual amount on your statement may differ.",
  cardGone: 'This card no longer exists. Go back and choose another one.',
  installmentPreviewFailed: "We couldn't calculate your installment. Please try again.",

  whenWasIt: 'When was it?',
  addNoteQuestion: 'Want to add a note?',
  optional: 'Optional',
  noteExample: 'E.g. lunch with the team',
  note: 'Note',
  summary: 'Summary',
  amount: 'Amount',
  category: 'Category',
  method: 'Method',
  card: 'Card',
  installmentsLabel: 'Installments',
  firstPayment: 'First payment',
  lastPayment: 'Last payment',
  date: 'Date',
  allSet: 'All set!',
  done: 'Done',
  expenseSaved: (amount, category) => `We recorded your $ ${amount} expense in ${category}.`,
  incomeSaved: (amount, category) => `We recorded your $ ${amount} income in ${category}.`,
  purchaseSaved: (p) =>
    p.count === 1
      ? `We recorded your $ ${p.amount} purchase in ${p.category} with ${p.card}, paid in 1 installment of $ ${p.installment}.`
      : `We recorded your $ ${p.amount} purchase in ${p.category} with ${p.card}, split into ${p.count} installments of $ ${p.installment}.`,

  inProgress: (thing) => IN_PROGRESS_EN[thing] ?? inProgressEs(thing),
  saveRecordFailed: (thing) => SAVE_RECORD_FAILED_EN[thing] ?? saveRecordFailedEs(thing),
  categoryGone: 'This category no longer exists. Go back and choose another one.',
  cardOrCategoryGone:
    'The card or category you chose no longer exists. Go back and choose another one.',

  from: 'From',
  to: 'To',
  noDate: 'no date',
  emptyDate: 'Any date',
  clearDate: 'Clear this date',
  loadingTransactions: 'Loading your transactions',
  noTransactions: 'No transactions in this period.',
  loadingMore: 'Loading more…',
  transactionsLoadFailed: "We couldn't load your transactions. Please try again in a few minutes.",
  moreTransactionsLoadFailed:
    "We couldn't load more transactions. Please try again in a few minutes.",
  noCategory: 'No category',
  moneyReceived: 'Money received',
  cardPayment: 'Card payment',
  debtPayment: 'Debt payment',

  editTransaction: 'Edit transaction',
  paymentMethod: 'Payment method',
  choose: 'Choose',
  description: 'Description (optional)',
  addNote: 'Add a note',
  saveChanges: 'Save changes',
  deleteTransaction: 'Delete transaction',
  cardNoticeOnEdit:
    'Credit card purchases are added with “Add expense”. Choose another method here.',
  chooseIncomeCategory: 'Choose an income category to save.',
  chooseExpenseCategory: 'Choose an expense category to save.',
  categoryGoneOnEdit: 'This category no longer exists. Choose another one.',
  transactionGone: 'This transaction no longer exists.',
  cannotEditHere: "This transaction comes from cards or debts and can't be changed here.",
  saveChangesFailed: "We couldn't save your changes. Check the details and try again.",
  deleteTransactionQuestion: 'Delete this transaction?',
  deleteTransactionDetail: (title, amount, date) =>
    `${title} · $ ${amount} · ${date} This can't be undone.`,
  cannotDeleteHere: "This transaction comes from cards or debts and can't be deleted here.",
  deleteTransactionFailed: "We couldn't delete the transaction. Please try again in a few minutes.",
};

const DICTIONARY = LANGUAGE === 'en' ? en : es;

/** El texto en el idioma de la app. */
export const t = <K extends keyof typeof es>(key: K): (typeof es)[K] => DICTIONARY[key];
