// Diccionario, fechas y reglas de presentación en los dos idiomas (criterios/08-idiomas.md, tabla "Textos").
// Los textos esperados salen de esa tabla; no se copian del diccionario.
//
// Cada módulo se pide DENTRO de la prueba y con `require` literal: así el idioma se decide en cada caso y Stryker
// sabe qué prueba cubre cada texto (un `import` arriba del archivo lo dejaría como código estático).
import type { t } from '@/lib/domain/texts';
import type { ListedTransaction } from '@/lib/api/transactions';

const mockLocale = { languageCode: 'es' };
jest.mock('expo-localization', () => ({ getLocales: () => [mockLocale] }));

type Language = 'es' | 'en';
type Key = Parameters<typeof t>[0];

function inLanguage<T>(language: Language, load: () => T): T {
  mockLocale.languageCode = language;
  jest.resetModules();
  return load();
}

const texts = (language: Language) =>
  inLanguage(language, () => require('@/lib/domain/texts') as typeof import('@/lib/domain/texts'));
const dates = (language: Language) =>
  inLanguage(language, () => require('@/lib/utils/dates') as typeof import('@/lib/utils/dates'));

/** clave del diccionario → [español, inglés] */
const FIXED: Partial<Record<Key, [string | string[], string | string[]]>> = {
  // Comunes
  back: ['Atrás', 'Back'],
  goBack: ['Volver', 'Back'],
  next: ['Siguiente', 'Next'],
  save: ['Guardar', 'Save'],
  cancel: ['Cancelar', 'Cancel'],
  remove: ['Eliminar', 'Delete'],
  close: ['Cerrar', 'Close'],
  retry: ['Reintentar', 'Try again'],
  income: ['Ingreso', 'Income'],
  expense: ['Egreso', 'Expense'],
  cash: ['Efectivo', 'Cash'],
  debitCard: ['Tarjeta débito', 'Debit card'],
  creditCard: ['Tarjeta crédito', 'Credit card'],
  creditCardTitle: ['Tarjeta de crédito', 'Credit card'],
  transfer: ['Transferencia', 'Bank transfer'],
  today: ['Hoy', 'Today'],
  yesterday: ['Ayer', 'Yesterday'],
  otherDate: ['Otra fecha', 'Another date'],
  networkError: [
    'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
    "We can't reach the server. Check your internet connection and try again.",
  ],

  // Fechas y meses
  weekDays: [
    ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'],
    ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  ],
  previousMonth: ['Mes anterior', 'Previous month'],
  nextMonth: ['Mes siguiente', 'Next month'],

  // Pantalla no encontrada
  notFoundTitle: ['Pantalla no encontrada', 'Screen not found'],
  notFoundMessage: ['Esta pantalla no existe.', "This screen doesn't exist."],
  backToHome: ['Volver al inicio', 'Back to home'],

  // Inicio de sesión
  tagline: [
    'Tus finanzas claras, sin hojas de cálculo.',
    'Your money made clear, no spreadsheets.',
  ],
  continueWithGoogle: ['Continuar con Google', 'Continue with Google'],
  dataNotice: [
    'Al continuar aceptas el tratamiento de tus datos.',
    'By continuing, you agree to how we handle your data.',
  ],
  useTestSession: ['Entrar con sesión de prueba', 'Use test session'],
  accountNotVerified: [
    'No pudimos verificar tu cuenta. Inténtalo de nuevo.',
    "We couldn't verify your account. Please try again.",
  ],
  signInFailed: [
    'No pudimos iniciar tu sesión. Inténtalo de nuevo en unos minutos.',
    "We couldn't sign you in. Please try again in a few minutes.",
  ],
  testSessionUnavailable: [
    'La sesión de prueba no está disponible. En el backend revisa NODE_ENV=development y DEV_SESSION_ENABLED=true.',
    "The test session isn't available. In the backend, check NODE_ENV=development and DEV_SESSION_ENABLED=true.",
  ],

  // Inicio
  addIncome: ['Registrar ingreso', 'Add income'],
  addExpense: ['Registrar egreso', 'Add expense'],
  transactions: ['Movimientos', 'Transactions'],
  reports: ['Reportes', 'Reports'],
  savingsGoal: ['Meta de ahorro', 'Savings goal'],
  cards: ['Tarjetas', 'Cards'],
  loans: ['Préstamos', 'Loans'],
  myCategories: ['Mis categorías', 'My categories'],
  myProfile: ['Mi perfil', 'My profile'],

  // Registro: encabezado, monto y categoría
  newExpense: ['Nuevo egreso', 'New expense'],
  newIncome: ['Nuevo ingreso', 'New income'],
  howMuchSpent: ['¿Cuánto gastaste?', 'How much did you spend?'],
  howMuchReceived: ['¿Cuánto recibiste?', 'How much did you receive?'],
  amountInPesos: ['Monto en pesos', 'Amount in pesos'],
  colombianPesos: ['Pesos colombianos (COP)', 'Colombian pesos (COP)'],
  whichCategory: ['¿En qué categoría?', 'Which category?'],
  loadingCategories: ['Cargando categorías', 'Loading categories'],
  searchCategory: ['Buscar categoría', 'Search category'],
  noCategoriesFound: [
    'No encontramos categorías con ese nombre.',
    "We couldn't find categories with that name.",
  ],
  personal: ['Personal', 'Personal'],
  addCategory: ['Agregar categoría', 'Add category'],
  addCategoryButton: ['+ Agregar categoría', '+ Add category'],
  categoriesLoadFailed: [
    'No pudimos cargar tus categorías. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your categories. Please try again in a few minutes.",
  ],

  // Categoría nueva
  newCategory: ['Nueva categoría', 'New category'],
  type: ['Tipo', 'Type'],
  name: ['Nombre', 'Name'],
  categoryExample: ['Ej. Mascotas', 'E.g. Pets'],
  categoryNameRequired: ['Escribe un nombre para la categoría.', 'Enter a name for the category.'],
  categoryNameTooLong: [
    'El nombre puede tener hasta 40 letras.',
    'The name can have up to 40 characters.',
  ],
  categoryExists: [
    'Ya existe una categoría con ese nombre. Prueba con otro.',
    'A category with that name already exists. Try another one.',
  ],
  saveCategoryFailed: [
    'No pudimos guardar la categoría. Revisa el nombre e inténtalo de nuevo.',
    "We couldn't save the category. Check the name and try again.",
  ],

  // Método de pago y tarjeta
  howDidYouPay: ['¿Cómo pagaste?', 'How did you pay?'],
  howDidYouReceive: ['¿Cómo lo recibiste?', 'How did you receive it?'],
  whichCard: ['¿Con cuál tarjeta fue?', 'Which card did you use?'],
  loadingCards: ['Cargando tus tarjetas', 'Loading your cards'],
  noCardsYet: [
    'Todavía no tienes tarjetas. Agrega la primera para continuar.',
    "You don't have any cards yet. Add your first one to continue.",
  ],
  addCard: ['+ Agregar tarjeta', '+ Add card'],
  cardsLoadFailed: [
    'No pudimos cargar tus tarjetas. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your cards. Please try again in a few minutes.",
  ],
  newCard: ['Nueva tarjeta', 'New card'],
  alias: ['Alias', 'Nickname'],
  aliasExample: ['Ej: Visa Bancolombia', 'E.g. Visa Bancolombia'],
  interestRate: ['Tasa de interés E.A.', 'Yearly rate'],
  rateExample: ['Ej: 24%', 'E.g. 24%'],
  interestFreeSingle: ['Compras a 1 cuota sin intereses', 'No interest on 1-installment purchases'],
  saveCard: ['Guardar tarjeta', 'Save card'],
  aliasRequired: ['Escribe un alias para tu tarjeta.', 'Enter a nickname for your card.'],
  aliasTooLong: [
    'El alias no puede tener más de 50 caracteres.',
    "The nickname can't be longer than 50 characters.",
  ],
  rateRequired: [
    'Escribe la tasa de interés. Si tu tarjeta no cobra intereses, escribe 0.',
    "Enter the interest rate. If your card doesn't charge interest, enter 0.",
  ],
  rateTooHigh: ['La tasa no puede pasar de 100.', "The rate can't be more than 100."],
  cardExists: [
    'Ya tienes una tarjeta con ese alias. Elige otro.',
    'You already have a card with that nickname. Choose another one.',
  ],
  saveCardFailed: [
    'No pudimos guardar tu tarjeta. Revisa los datos e inténtalo de nuevo.',
    "We couldn't save your card. Check the details and try again.",
  ],

  // Cuotas
  howManyInstallments: ['¿Cuántas cuotas?', 'How many installments?'],
  other: ['Otra', 'Other'],
  installmentCount: ['Número de cuotas', 'Number of installments'],
  firstPaymentQuestion: [
    '¿En qué mes pagas la primera cuota?',
    'In which month do you pay the first installment?',
  ],
  calculatingInstallment: ['Calculando tu cuota', 'Calculating your installment'],
  estimatedInstallment: ['Cuota estimada', 'Estimated installment'],
  singleInstallmentNoInterest: [
    '1 cuota: pago único, sin interés.',
    '1 installment: single payment, no interest.',
  ],
  installmentNote: [
    'Estimado con la tasa de tu tarjeta. El valor real de tu extracto puede variar.',
    "Estimated with your card's rate. The actual amount on your statement may differ.",
  ],
  cardGone: [
    'Esta tarjeta ya no existe. Vuelve atrás y elige otra.',
    'This card no longer exists. Go back and choose another one.',
  ],
  installmentPreviewFailed: [
    'No pudimos calcular tu cuota. Inténtalo de nuevo.',
    "We couldn't calculate your installment. Please try again.",
  ],

  // Fecha, nota, resumen y confirmación
  whenWasIt: ['¿Cuándo fue?', 'When was it?'],
  addNoteQuestion: ['¿Quieres agregar una nota?', 'Want to add a note?'],
  optional: ['Opcional', 'Optional'],
  noteExample: ['Ej: almuerzo con el equipo', 'E.g. lunch with the team'],
  note: ['Nota', 'Note'],
  summary: ['Resumen', 'Summary'],
  amount: ['Valor', 'Amount'],
  category: ['Categoría', 'Category'],
  method: ['Método', 'Method'],
  card: ['Tarjeta', 'Card'],
  installmentsLabel: ['Cuotas', 'Installments'],
  firstPayment: ['Primer pago', 'First payment'],
  lastPayment: ['Último pago', 'Last payment'],
  date: ['Fecha', 'Date'],
  allSet: ['¡Listo!', 'All set!'],
  done: ['Listo', 'Done'],

  // Errores al guardar el registro
  categoryGone: [
    'Esta categoría ya no existe. Vuelve atrás y elige otra.',
    'This category no longer exists. Go back and choose another one.',
  ],
  cardOrCategoryGone: [
    'La tarjeta o la categoría que elegiste ya no existe. Vuelve atrás y elige otra.',
    'The card or category you chose no longer exists. Go back and choose another one.',
  ],

  // Movimientos
  from: ['Desde', 'From'],
  to: ['Hasta', 'To'],
  noDate: ['sin fecha', 'no date'],
  emptyDate: ['dd/mm/aaaa', 'Any date'],
  clearDate: ['Quitar esta fecha', 'Clear this date'],
  loadingTransactions: ['Cargando tus movimientos', 'Loading your transactions'],
  noTransactions: ['No hay movimientos en este periodo.', 'No transactions in this period.'],
  loadingMore: ['Cargando más…', 'Loading more…'],
  transactionsLoadFailed: [
    'No pudimos cargar tus movimientos. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your transactions. Please try again in a few minutes.",
  ],
  moreTransactionsLoadFailed: [
    'No pudimos cargar más movimientos. Inténtalo de nuevo en unos minutos.',
    "We couldn't load more transactions. Please try again in a few minutes.",
  ],
  noCategory: ['Sin categoría', 'No category'],
  moneyReceived: ['Dinero recibido', 'Money received'],
  cardPayment: ['Pago de tarjeta', 'Card payment'],
  debtPayment: ['Abono a una deuda', 'Debt payment'],

  // Editar y eliminar
  editTransaction: ['Editar movimiento', 'Edit transaction'],
  paymentMethod: ['Método de pago', 'Payment method'],
  choose: ['Elegir', 'Choose'],
  description: ['Descripción (opcional)', 'Description (optional)'],
  addNote: ['Agrega una nota', 'Add a note'],
  saveChanges: ['Guardar cambios', 'Save changes'],
  deleteTransaction: ['Eliminar movimiento', 'Delete transaction'],
  cardNoticeOnEdit: [
    'Las compras con tarjeta de crédito se registran desde «Registrar egreso». Aquí elige otro método.',
    'Credit card purchases are added with “Add expense”. Choose another method here.',
  ],
  chooseIncomeCategory: [
    'Elige una categoría de ingreso para guardar.',
    'Choose an income category to save.',
  ],
  chooseExpenseCategory: [
    'Elige una categoría de egreso para guardar.',
    'Choose an expense category to save.',
  ],
  categoryGoneOnEdit: [
    'Esta categoría ya no existe. Elige otra.',
    'This category no longer exists. Choose another one.',
  ],
  transactionGone: ['Este movimiento ya no existe.', 'This transaction no longer exists.'],
  cannotEditHere: [
    'Este movimiento viene de tarjetas o deudas y no se puede cambiar aquí.',
    "This transaction comes from cards or debts and can't be changed here.",
  ],
  saveChangesFailed: [
    'No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo.',
    "We couldn't save your changes. Check the details and try again.",
  ],
  deleteTransactionQuestion: ['¿Eliminar este movimiento?', 'Delete this transaction?'],
  cannotDeleteHere: [
    'Este movimiento viene de tarjetas o deudas y no se puede eliminar aquí.',
    "This transaction comes from cards or debts and can't be deleted here.",
  ],
  deleteTransactionFailed: [
    'No pudimos eliminar el movimiento. Inténtalo de nuevo en unos minutos.',
    "We couldn't delete the transaction. Please try again in a few minutes.",
  ],
};

const purchase = { amount: '1.200.000', category: 'Hogar', card: 'Visa', installment: '119.802' };

/** Frases con datos: [clave, datos, español, inglés] */
const WITH_DATA: [Key, unknown[], string, string][] = [
  ['greeting', ['Ana'], 'Hola, Ana', 'Hi, Ana'],
  ['greeting', [], 'Hola, ', 'Hi, '],
  ['stepCount', [1, 5], '1 de 5', '1 of 5'],
  ['stepLabel', [2, 5], 'Paso 2 de 5', 'Step 2 of 5'],
  ['rate', ['29,21'], 'Tasa 29,21 % E.A.', 'Yearly rate 29,21 %'],
  ['installments', [1], '1 cuota', '1 installment'],
  ['installments', [12], '12 cuotas', '12 installments'],
  ['installmentsRange', [60], 'Las cuotas van de 1 a 60.', 'Choose from 1 to 60 installments.'],
  [
    'expenseSaved',
    ['45.000', 'Hogar'],
    'Registramos tu egreso de $ 45.000 en Hogar.',
    'We recorded your $ 45.000 expense in Hogar.',
  ],
  [
    'incomeSaved',
    ['45.000', 'Salario'],
    'Registramos tu ingreso de $ 45.000 en Salario.',
    'We recorded your $ 45.000 income in Salario.',
  ],
  [
    'purchaseSaved',
    [{ ...purchase, count: 1 }],
    'Registramos tu compra de $ 1.200.000 en Hogar con Visa, en 1 cuota de $ 119.802.',
    'We recorded your $ 1.200.000 purchase in Hogar with Visa, paid in 1 installment of $ 119.802.',
  ],
  [
    'purchaseSaved',
    [{ ...purchase, count: 12 }],
    'Registramos tu compra de $ 1.200.000 en Hogar con Visa, a 12 cuotas de $ 119.802.',
    'We recorded your $ 1.200.000 purchase in Hogar with Visa, split into 12 installments of $ 119.802.',
  ],
  ...(
    [
      ['movimiento', 'transaction'],
      ['compra', 'purchase'],
      ['categoría', 'category'],
      ['tarjeta', 'card'],
    ] as const
  ).map(([thing, english]): [Key, unknown[], string, string] => [
    'inProgress',
    [thing],
    `Tu ${thing} todavía se está guardando. Espera unos segundos e inténtalo de nuevo.`,
    `Your ${english} is still being saved. Wait a few seconds and try again.`,
  ]),
  [
    'saveRecordFailed',
    ['movimiento'],
    'No pudimos guardar tu movimiento. Revisa los datos e inténtalo de nuevo.',
    "We couldn't save your transaction. Check the details and try again.",
  ],
  [
    'saveRecordFailed',
    ['compra'],
    'No pudimos guardar tu compra. Revisa los datos e inténtalo de nuevo.',
    "We couldn't save your purchase. Check the details and try again.",
  ],
  [
    'deleteTransactionDetail',
    ['Food', '45.000', 'Sep 17.'],
    'Food · $ 45.000 · Sep 17. Esta acción no se puede deshacer.',
    "Food · $ 45.000 · Sep 17. This can't be undone.",
  ],
];

describe('Diccionario de la interfaz', () => {
  it.each(Object.entries(FIXED))(
    'CA-RF47-01 CA-RF47-02 "%s" tiene su texto en español y en inglés',
    (key, [es, en]) => {
      expect(texts('es').t(key as Key)).toEqual(es);
      expect(texts('en').t(key as Key)).toEqual(en);
    },
  );

  it.each(WITH_DATA)(
    'CA-RF47-01 CA-RF47-02 "%s" con %j escribe la frase completa en los dos idiomas',
    (key, data, es, en) => {
      const phrase = (language: Language) =>
        (texts(language).t(key) as (...args: unknown[]) => string)(...data);

      expect(phrase('es')).toBe(es);
      expect(phrase('en')).toBe(en);
    },
  );

  it('CA-RF47-15 el encabezado del calendario lleva el mes y el año', () => {
    expect(texts('es').t('calendarTitle')('septiembre', 2026)).toBe('Septiembre de 2026');
    expect(texts('en').t('calendarTitle')('September', 2026)).toBe('September 2026');
  });
});

const twoDigits = (n: number) => String(n).padStart(2, '0');
const oneToTwelve = Array.from({ length: 12 }, (_, i) => i);
// Del domingo 13 al sábado 19 de septiembre de 2026
const week = Array.from({ length: 7 }, (_, i) => `2026-09-${13 + i}`);

describe('Fechas en los dos idiomas', () => {
  const now = new Date(2026, 8, 17, 15, 30);
  const MONTHS = {
    es: 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre',
    en: 'January February March April May June July August September October November December',
  };
  const SHORT = {
    es: 'ene feb mar abr may jun jul ago sep oct nov dic',
    en: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',
  };

  it.each(['es', 'en'] as const)('CA-RF47-15 los doce meses, completos y cortos (%s)', (lang) => {
    const { monthName, monthInWords, shortMonth } = dates(lang);

    expect(oneToTwelve.map(monthName).join(' ')).toBe(MONTHS[lang]);
    expect(oneToTwelve.map((i) => shortMonth(`2026-${twoDigits(i + 1)}`)).join(' ')).toBe(
      SHORT[lang],
    );
    expect(monthInWords('2026-09')).toBe(`${MONTHS[lang].split(' ')[8]} 2026`);
  });

  it('CA-RF47-14 los siete días de la semana en español', () => {
    const { longDate } = dates('es');

    expect(week.map(longDate)).toEqual(
      ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'].map(
        (day, i) => `${day}, ${13 + i} de septiembre de 2026`,
      ),
    );
  });

  it('CA-RF47-14 los siete días de la semana en inglés', () => {
    const { longDate } = dates('en');

    expect(week.map(longDate)).toEqual(
      ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(
        (day, i) => `${day}, September ${13 + i}, 2026`,
      ),
    );
  });

  it.each([
    [
      'es',
      ['Hoy', 'Ayer', '14 de septiembre de 2026'],
      ['HOY · JUEVES 17 SEP', 'AYER · MIÉRCOLES 16 SEP', 'LUNES 14 SEP'],
      ['07/09/2026', '7 sep.'],
    ],
    [
      'en',
      ['Today', 'Yesterday', 'September 14, 2026'],
      ['TODAY · THURSDAY, SEP 17', 'YESTERDAY · WEDNESDAY, SEP 16', 'MONDAY, SEP 14'],
      ['Sep 7, 2026', 'Sep 7.'],
    ],
  ] as const)(
    'CA-RF47-16 CA-RF47-17 CA-RF47-18 resumen, encabezados y campos de fecha (%s)',
    (lang, short, headings, [field, dialog]) => {
      const { shortDate, dayHeading, formatDdMmYyyy, dayAndShortMonth } = dates(lang);
      const days = ['2026-09-17', '2026-09-16', '2026-09-14'];

      expect(days.map((day) => shortDate(day, now))).toEqual(short);
      expect(days.map((day) => dayHeading(day, now))).toEqual(headings);
      expect(formatDdMmYyyy('2026-09-07')).toBe(field);
      expect(dayAndShortMonth('2026-09-07')).toBe(dialog);
    },
  );
});

describe('Categorías generales', () => {
  const GENERAL = [
    ['FOOD', 'Alimentación', 'Food'],
    ['TRANSPORT', 'Transporte', 'Transport'],
    ['HOME', 'Hogar', 'Home'],
    ['HEALTH', 'Salud', 'Health'],
    ['OTHER_EXPENSES', 'Otros egresos', 'Other expenses'],
    ['OTHER_INCOME', 'Otros ingresos', 'Other income'],
    ['SALARY', 'Salario', 'Salary'],
  ] as const;

  it.each(GENERAL)('CA-RF47-10 %s se ve "%s" en español y "%s" en inglés', (systemKey, es, en) => {
    const name = (language: Language) =>
      inLanguage(
        language,
        () => require('@/lib/domain/categories') as typeof import('@/lib/domain/categories'),
      ).categoryName({ name: es, systemKey });

    expect(name('es')).toBe(es);
    expect(name('en')).toBe(en);
  });
});

describe('Métodos de pago', () => {
  const methods = (language: Language) =>
    inLanguage(
      language,
      () =>
        require('@/lib/domain/payment-methods') as typeof import('@/lib/domain/payment-methods'),
    );

  it.each([
    ['es', ['Efectivo', 'Tarjeta débito', 'Tarjeta crédito', 'Transferencia']],
    ['en', ['Cash', 'Debit card', 'Credit card', 'Bank transfer']],
  ] as const)(
    'CA-RF47-30 el egreso ofrece los cuatro métodos y el ingreso no ofrece la tarjeta de crédito (%s)',
    (lang, [cash, debit, credit, transfer]) => {
      const { paymentMethodOptions, NON_CREDIT_METHODS } = methods(lang);
      const withoutCredit = [
        { label: cash, value: 'CASH' },
        { label: debit, value: 'DEBIT' },
        { label: transfer, value: 'TRANSFER' },
      ];

      expect(paymentMethodOptions('EXPENSE')).toEqual([
        ...withoutCredit.slice(0, 2),
        { label: credit, value: 'CREDIT_CARD' },
        withoutCredit[2],
      ]);
      expect(paymentMethodOptions('INCOME')).toEqual(withoutCredit);
      expect(NON_CREDIT_METHODS).toEqual(withoutCredit);
    },
  );
});

describe('Movimientos: rótulos y descripciones', () => {
  const domain = (language: Language) =>
    inLanguage(
      language,
      () => require('@/lib/domain/transactions') as typeof import('@/lib/domain/transactions'),
    );
  const movement = (partial: Partial<ListedTransaction>): ListedTransaction => ({
    id: 't1',
    type: 'EXPENSE',
    amount: 45000,
    date: '2026-09-17',
    categoryId: 'c1',
    category: null,
    paymentMethod: 'CASH',
    description: '',
    flowType: 'REGULAR',
    createdAt: '2026-09-17T15:00:00.000Z',
    ...partial,
  });

  it.each([
    ['BORROWED_MONEY', 'Dinero recibido · Efectivo', 'Money received · Cash'],
    ['CARD_PAYMENT', 'Pago de tarjeta · Efectivo', 'Card payment · Cash'],
    ['DEBT_PAYMENT', 'Abono a una deuda · Efectivo', 'Debt payment · Cash'],
  ] as const)('CA-RF47-40 el rótulo de %s está en los dos idiomas', (flowType, es, en) => {
    expect(domain('es').transactionSubtitle(movement({ flowType }))).toBe(es);
    expect(domain('en').transactionSubtitle(movement({ flowType }))).toBe(en);
  });

  it.each([
    ['Avance en efectivo', 'Cash advance'],
    ['Pago de tarjeta', 'Card payment'],
    ['Préstamo recibido', 'Loan received'],
    ['Abono a deuda', 'Debt payment'],
  ])('CA-RF47-41 la descripción por defecto "%s" se lee "%s" en inglés', (description, en) => {
    const item = movement({ description, flowType: 'BORROWED_MONEY' });

    expect(domain('en').transactionTitle(item)).toBe(en);
    expect(domain('es').transactionTitle(item)).toBe(description);
  });
});

describe('Mensaje del servidor ante un error', () => {
  const serverMessage = (language: Language, status: number, code: string, action?: string) => {
    const [{ serverMessage: explain }, { ApiError }] = inLanguage(language, () => [
      require('@/lib/domain/errors') as typeof import('@/lib/domain/errors'),
      require('@/lib/api/client') as typeof import('@/lib/api/client'),
    ]) as [typeof import('@/lib/domain/errors'), typeof import('@/lib/api/client')];
    return explain(new ApiError(status, 'Algo pasó.', code, action));
  };

  it('CA-RF47-21 en español muestra el mensaje y debajo la acción, y sin acción solo el mensaje', () => {
    expect(serverMessage('es', 409, 'OTRO_CASO', 'Haz esto.')).toBe('Algo pasó.\nHaz esto.');
    expect(serverMessage('es', 400, 'OTRO_CASO')).toBe('Algo pasó.');
  });

  it.each([
    'VALIDATION_ERROR',
    'HTTP_ERROR',
    'ROUTE_NOT_FOUND',
    'IDEMPOTENCY_KEY_REUSED',
    'CATEGORY_IS_DEFAULT',
  ])('CA-RF47-21 con %s se usa el texto de la app y no el del servidor', (code) => {
    expect(serverMessage('es', 409, code)).toBeNull();
  });

  it.each([302, 401, 500])('CA-RF47-21 un %i nunca muestra el texto del servidor', (status) => {
    expect(serverMessage('es', status, 'OTRO_CASO')).toBeNull();
  });

  it('CA-RF47-20 en inglés nunca muestra el texto del servidor', () => {
    expect(serverMessage('en', 409, 'OTRO_CASO', 'Haz esto.')).toBeNull();
  });
});
