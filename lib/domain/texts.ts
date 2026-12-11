import { LANGUAGE, type Language } from '@/lib/utils/language';

// Diccionario de la interfaz (ADR-0018): cada clave con sus idiomas juntos.
// Los datos variables van como parámetros y cada frase se escribe completa en cada idioma.
// ponytail: faltan reportes, ahorro, tarjetas, préstamos, categorías y perfil (segunda entrega del issue #78).

/** El primer intento de crear sigue en proceso. `thing` se interpola en la frase en español. */
const inProgressEs = (thing: string) =>
  `Tu ${thing} todavía se está guardando. Espera unos segundos e inténtalo de nuevo.`;
const saveRecordFailedEs = (thing: string) =>
  `No pudimos guardar tu ${thing}. Revisa los datos e inténtalo de nuevo.`;

type Purchase = {
  amount: string;
  category: string;
  card: string;
  count: number;
  installment: string;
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
  addIncome: { es: 'Registrar ingreso', en: 'Add income' },
  addExpense: { es: 'Registrar egreso', en: 'Add expense' },
  transactions: { es: 'Movimientos', en: 'Transactions' },
  reports: { es: 'Reportes', en: 'Reports' },
  savingsGoal: { es: 'Meta de ahorro', en: 'Savings goal' },
  cards: { es: 'Tarjetas', en: 'Cards' },
  loans: { es: 'Préstamos', en: 'Loans' },
  myCategories: { es: 'Mis categorías', en: 'My categories' },
  myProfile: { es: 'Mi perfil', en: 'My profile' },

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
  whichCategory: { es: '¿En qué categoría?', en: 'Which category?' },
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

  // Errores al guardar el registro
  // Lo que todavía no tiene frase en inglés (segunda entrega) se dice completo en español
  inProgress: {
    es: inProgressEs,
    en: (thing: string) =>
      ({
        movimiento: 'Your transaction is still being saved. Wait a few seconds and try again.',
        compra: 'Your purchase is still being saved. Wait a few seconds and try again.',
        categoría: 'Your category is still being saved. Wait a few seconds and try again.',
        tarjeta: 'Your card is still being saved. Wait a few seconds and try again.',
      })[thing] ?? inProgressEs(thing),
  },
  saveRecordFailed: {
    es: saveRecordFailedEs,
    en: (thing: string) =>
      ({
        movimiento: "We couldn't save your transaction. Check the details and try again.",
        compra: "We couldn't save your purchase. Check the details and try again.",
      })[thing] ?? saveRecordFailedEs(thing),
  },
  categoryGone: {
    es: 'Esta categoría ya no existe. Vuelve atrás y elige otra.',
    en: 'This category no longer exists. Go back and choose another one.',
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
};

// Aquí tsc comprueba que cada clave tenga todos los idiomas y del mismo tipo que el español (CA-RF47-05)
const TEXTS: {
  [K in keyof typeof DICTIONARY]: Record<Language, (typeof DICTIONARY)[K]['es']>;
} = DICTIONARY;

/** El texto en el idioma de la app. */
export const t = <K extends keyof typeof DICTIONARY>(key: K): (typeof DICTIONARY)[K]['es'] =>
  TEXTS[key][LANGUAGE];
