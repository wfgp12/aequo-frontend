// Diccionario de la segunda entrega y recomendaciones en los dos idiomas (criteria/08-languages-part-2.md, tabla
// "Textos"). Los textos esperados salen de esa tabla; no se copian del diccionario. Completa a
// idioma-diccionario.test.ts: los montos, meses y fechas llegan ya formateados (con su "$").
//
// Cada módulo se pide DENTRO de la prueba y con `require` literal, para que Stryker sepa qué prueba cubre cada texto.
import type { t } from '@/lib/domain/texts';
import type { Recommendation } from '@/lib/api/recommendations';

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

/** clave del diccionario → [español, inglés] */
const FIXED: Partial<Record<Key, [string, string]>> = {
  // Reportes
  month: ['Mes', 'Month'],
  range: ['Rango', 'Range'],
  chooseBothDates: [
    'Elige las dos fechas para ver tu reporte.',
    'Choose both dates to see your report.',
  ],
  fromAfterTo: [
    'La fecha Desde no puede ser posterior a la fecha Hasta.',
    "The From date can't be after the To date.",
  ],
  incomeVsExpenses: ['Ingresos vs egresos', 'Income vs expenses'],
  incomePlural: ['Ingresos', 'Income'],
  expensePlural: ['Egresos', 'Expenses'],
  loadingIncomeExpenses: ['Cargando ingresos y egresos', 'Loading income and expenses'],
  periodReportFailed: [
    'No pudimos cargar tus ingresos y egresos. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your income and expenses. Please try again in a few minutes.",
  ],
  expensesByCategory: ['Egresos por categoría', 'Expenses by category'],
  tapCategory: [
    'Toca una categoría para ver sus movimientos',
    'Tap a category to see its transactions',
  ],
  loadingExpensesByCategory: ['Cargando egresos por categoría', 'Loading expenses by category'],
  noExpenses: ['No hay egresos en este periodo.', 'No expenses in this period.'],
  categoryReportFailed: [
    'No pudimos cargar tus egresos por categoría. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your expenses by category. Please try again in a few minutes.",
  ],
  balanceTrend: ['Evolución del balance', 'Balance trend'],
  loadingTrend: ['Cargando evolución del balance', 'Loading balance trend'],
  noTransactionsInMonths: [
    'No hay movimientos en estos meses.',
    'No transactions in these months.',
  ],
  trendFailed: [
    'No pudimos cargar la evolución de tu balance. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your balance trend. Please try again in a few minutes.",
  ],
  compareMonths: ['Comparar meses', 'Compare months'],
  comparisonType: ['Tipo de comparación', 'Comparison type'],
  balance: ['Balance', 'Balance'],
  incomeAndExpenses: ['Ingresos y egresos', 'Income and expenses'],
  byCategory: ['Por categoría', 'By category'],
  loadingComparison: ['Cargando comparación de meses', 'Loading month comparison'],
  noExpensesThisMonth: ['Sin gastos este mes.', 'No expenses this month.'],
  comparisonFailed: [
    'No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos.',
    "We couldn't load the month comparison. Please try again in a few minutes.",
  ],

  // Meta de ahorro: avance y meta
  loadingGoal: ['Cargando tu meta de ahorro', 'Loading your savings goal'],
  goalLoadFailed: [
    'No pudimos cargar tu meta de ahorro. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your savings goal. Please try again in a few minutes.",
  ],
  loadingProgress: ['Cargando tu progreso de ahorro', 'Loading your savings progress'],
  retryProgress: ['Reintentar progreso de ahorro', 'Try loading savings progress again'],
  progressLoadFailed: [
    'No pudimos cargar tu progreso de ahorro. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your savings progress. Please try again in a few minutes.",
  ],
  thisMonthSavings: ['Ahorro de este mes', "This month's savings"],
  goalProgress: ['Avance de tu meta de ahorro', 'Savings goal progress'],
  goalMet: ['¡Cumpliste tu meta de este mes!', "You reached this month's goal!"],
  noGoalYet: [
    'Todavía no fijaste tu meta de este mes. Hazlo más abajo y verás tu avance aquí.',
    "You haven't set this month's goal yet. Set it below to see your progress here.",
  ],
  noIncomeForGoal: [
    'Todavía no hay ingresos este mes para medir tu meta. Cuando registres uno, verás tu avance.',
    "There's no income this month to measure your goal yet. Add one to see your progress.",
  ],
  goalAsAmount: ['Monto', 'Amount'],
  percentage: ['Porcentaje', 'Percentage'],
  amountHelp: [
    'Es lo que quieres que te quede cada mes después de restar tus egresos a tus ingresos.',
    "It's what you want to have left each month after subtracting your expenses from your income.",
  ],
  percentageHelp: [
    'Es la parte de tus ingresos que quieres que te quede cada mes, después de restar tus egresos.',
    "It's the share of your income you want to have left each month, after subtracting your expenses.",
  ],
  monthlyGoal: ['Meta mensual', 'Monthly goal'],
  incomePercentage: ['Porcentaje de tus ingresos', 'Percentage of your income'],
  ofYourIncome: ['% de tus ingresos', '% of your income'],
  saveGoal: ['Guardar meta', 'Save goal'],
  removeGoal: ['Quitar meta', 'Remove goal'],
  amountRequired: ['Escribe un monto mayor que cero.', 'Enter an amount greater than zero.'],
  percentageRequired: ['Escribe un porcentaje mayor que 0.', 'Enter a percentage greater than 0.'],
  percentageTooHigh: [
    'El porcentaje no puede pasar de 100.',
    "The percentage can't be more than 100.",
  ],
  goalSaved: ['Meta guardada.', 'Goal saved.'],
  goalRemoved: ['Meta quitada.', 'Goal removed.'],
  goalAlreadyExists: [
    'Ya tienes una meta para este mes. Te mostramos la que está guardada.',
    "You already have a goal for this month. Here's the saved one.",
  ],
  goalGone: [
    'Esta meta ya no existe. Vuelve a guardarla para crearla de nuevo.',
    'This goal no longer exists. Save it again to create it.',
  ],
  saveGoalFailed: [
    'No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo.',
    "We couldn't save your goal. Check the value and try again.",
  ],
  removeGoalQuestion: ['¿Quitar tu meta de ahorro?', 'Remove your savings goal?'],
  removeConfirm: ['Quitar', 'Remove'],
  goalHasSavings: [
    'Ya anotaste ahorro en este mes, así que la meta no se puede quitar. Borra primero lo anotado.',
    "You already recorded savings this month, so the goal can't be removed. Delete what you recorded first.",
  ],
  removeGoalFailed: [
    'No pudimos quitar tu meta. Inténtalo de nuevo en unos minutos.',
    "We couldn't remove your goal. Please try again in a few minutes.",
  ],

  // Meta de ahorro: ahorro anotado
  recordedSavings: ['Ahorro que has anotado', "Savings you've recorded"],
  loadingRecorded: ['Cargando tu ahorro anotado', 'Loading your recorded savings'],
  retryRecorded: ['Reintentar ahorro anotado', 'Try loading recorded savings again'],
  recordedLoadFailed: [
    'No pudimos cargar tu ahorro anotado. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your recorded savings. Please try again in a few minutes.",
  ],
  noGoalMonths: [
    'Todavía no hay meses con meta. Cuando fijes tu meta, podrás anotar aquí cuánto ahorraste.',
    'No months with a goal yet. Once you set your goal, you can record here how much you saved.',
  ],
  totalRecorded: ['Total anotado', 'Total recorded'],
  notRecorded: ['Sin anotar', 'Not recorded'],
  record: ['Anotar', 'Record'],
  change: ['Cambiar', 'Change'],
  howMuchSaved: ['¿Cuánto pudiste ahorrar?', 'How much did you manage to save?'],
  savedHelp: [
    'Es lo que de verdad lograste guardar ese mes. Lo escribes tú.',
    "It's what you actually managed to put aside that month. You enter it.",
  ],
  recordSavings: ['Guardar ahorro', 'Record savings'],
  savedRequired: ['Escribe cuánto ahorraste.', 'Enter how much you saved.'],
  monthWithoutGoal: [
    'Ese mes ya no tiene meta, así que no se puede anotar el ahorro.',
    "That month no longer has a goal, so savings can't be recorded.",
  ],
  recordFailed: [
    'No pudimos guardar tu ahorro. Inténtalo de nuevo en unos minutos.',
    "We couldn't record your savings. Please try again in a few minutes.",
  ],
  deleteRecorded: ['Borrar lo anotado', 'Delete what you recorded'],
  deleteRecordedQuestion: ['¿Borrar lo anotado?', 'Delete what you recorded?'],
  deleteRecordedFailed: [
    'No pudimos borrar lo anotado. Inténtalo de nuevo en unos minutos.',
    "We couldn't delete what you recorded. Please try again in a few minutes.",
  ],

  // Recomendaciones (las frases de cada código se prueban abajo, con recommendationText)
  recommendationsTitle: ['Recomendaciones para tu ahorro', 'Recommendations for your savings'],
  loadingRecommendations: ['Cargando tus recomendaciones', 'Loading your recommendations'],
  retryRecommendations: ['Reintentar recomendaciones', 'Try loading recommendations again'],
  recommendationsLoadFailed: [
    'No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your recommendations. Please try again in a few minutes.",
  ],

  // Tarjetas, edición y cargos fijos
  myCards: ['Mis tarjetas', 'My cards'],
  noCards: [
    'Todavía no tienes tarjetas. Agrega la primera para empezar.',
    "You don't have any cards yet. Add your first one to get started.",
  ],
  cashAdvance: ['Avance en efectivo', 'Cash advance'],
  editCard: ['Editar tarjeta', 'Edit card'],
  fixedCharges: ['Cargos fijos', 'Fixed charges'],
  deleteCard: ['Eliminar tarjeta', 'Delete card'],
  rateChangeNote: [
    'Si cambias la tasa, aplica solo a las compras nuevas. Las anteriores conservan la que tenían.',
    'If you change the rate, it only applies to new purchases. Earlier ones keep the rate they had.',
  ],
  cardDoesNotExist: ['Esta tarjeta ya no existe.', 'This card no longer exists.'],
  deleteCardQuestion: ['¿Eliminar esta tarjeta?', 'Delete this card?'],
  cardHasRecords: [
    'Esta tarjeta ya tiene compras o pagos registrados. Elimínalos primero para poder eliminarla.',
    'This card already has purchases or payments. Delete them first to delete the card.',
  ],
  deleteCardFailed: [
    'No pudimos eliminar tu tarjeta. Inténtalo de nuevo en unos minutos.',
    "We couldn't delete your card. Please try again in a few minutes.",
  ],
  loadingFixedCharges: ['Cargando tus cargos fijos', 'Loading your fixed charges'],
  noFixedCharges: [
    'Esta tarjeta no tiene cargos fijos. Agrega los que te cobran cada mes, como una suscripción.',
    "This card has no fixed charges. Add the ones you're billed every month, like a subscription.",
  ],
  activeSection: ['ACTIVOS ESTE MES', 'ACTIVE THIS MONTH'],
  inactiveSection: ['INACTIVOS', 'INACTIVE'],
  addFixedCharge: ['+ Agregar cargo fijo', '+ Add fixed charge'],
  newFixedCharge: ['Nuevo cargo fijo', 'New fixed charge'],
  editFixedCharge: ['Editar cargo fijo', 'Edit fixed charge'],
  chargeDescription: ['Descripción', 'Description'],
  chargeExample: ['Ej: Netflix', 'E.g. Netflix'],
  monthlyValue: ['Valor al mes', 'Amount per month'],
  activeThisMonth: ['Activo este mes', 'Active this month'],
  saveFixedCharge: ['Guardar cargo fijo', 'Save fixed charge'],
  deleteFixedCharge: ['Eliminar cargo fijo', 'Delete fixed charge'],
  chargeDescriptionRequired: [
    'Escribe una descripción para el cargo.',
    'Enter a description for the charge.',
  ],
  chargeDescriptionTooLong: [
    'La descripción no puede tener más de 100 caracteres.',
    "The description can't be longer than 100 characters.",
  ],
  valueRequired: ['Escribe un valor mayor que cero.', 'Enter an amount greater than zero.'],
  chargeGone: ['Este cargo fijo ya no existe.', 'This fixed charge no longer exists.'],
  saveChargeFailed: [
    'No pudimos guardar el cargo fijo. Revisa los datos e inténtalo de nuevo.',
    "We couldn't save the fixed charge. Check the details and try again.",
  ],
  chargesLoadFailed: [
    'No pudimos cargar los cargos fijos. Inténtalo de nuevo en unos minutos.',
    "We couldn't load the fixed charges. Please try again in a few minutes.",
  ],
  deleteChargeQuestion: ['¿Eliminar este cargo fijo?', 'Delete this fixed charge?'],
  deleteChargeFailed: [
    'No pudimos eliminar el cargo fijo. Inténtalo de nuevo en unos minutos.',
    "We couldn't delete the fixed charge. Please try again in a few minutes.",
  ],

  // Detalle de tarjeta y pagos
  addPayment: ['Registrar un pago', 'Add payment'],
  viewFixedCharges: ['Ver cargos fijos', 'View fixed charges'],
  loadingCard: ['Cargando tu tarjeta', 'Loading your card'],
  cardLoadFailed: [
    'No pudimos cargar tu tarjeta. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your card. Please try again in a few minutes.",
  ],
  youPayThisMonth: ['Este mes pagas', 'You pay this month'],
  paidThisMonth: ['Este mes has pagado', 'Paid this month'],
  paidExact: ['Pagaste justo lo estimado', 'You paid exactly the estimate'],
  leftAfterThisMonth: ['Te queda por pagar después de este mes', 'Left to pay after this month'],
  balanceNote: [
    'Suma las cuotas que faltan, con sus intereses. No incluye los cargos fijos.',
    "Adds up the remaining installments, with interest. Fixed charges aren't included.",
  ],
  noPendingPayments: [
    'No tienes pagos pendientes con esta tarjeta. Cuando registres compras a cuotas o cargos fijos, los verás aquí.',
    'You have nothing left to pay on this card. Installment purchases and fixed charges you add will show up here.',
  ],
  installmentsThisMonth: ['Cuotas de este mes', 'Installments this month'],
  singlePayment: ['pago único', 'single payment'],
  comingMonths: ['Próximos meses', 'Coming months'],
  yourPaymentsThisMonth: ['Tus pagos de este mes', 'Your payments this month'],
  deleteCardPaymentQuestion: ['¿Eliminar este pago?', 'Delete this payment?'],
  deleteCardPaymentFailed: [
    'No pudimos eliminar el pago. Inténtalo de nuevo en unos minutos.',
    "We couldn't delete the payment. Please try again in a few minutes.",
  ],
  newPayment: ['Nuevo pago', 'New payment'],
  paymentValue: ['Valor del pago', 'Payment amount'],
  paymentDate: ['Fecha del pago', 'Payment date'],
  howYouPaid: ['Cómo pagaste', 'How you paid'],
  optionalNote: ['Nota (opcional)', 'Note (optional)'],
  savePayment: ['Guardar pago', 'Save payment'],

  // Avance en efectivo
  howMuchNeeded: ['¿Cuánto dinero necesitas?', 'How much money do you need?'],
  whichCardAdvance: [
    '¿Con cuál tarjeta necesitas el avance?',
    'Which card do you need the advance from?',
  ],
  borrowedMoneyNote: [
    'Este dinero entra como dinero recibido: no cuenta como ingreso propio.',
    'This counts as money received, not as your own income.',
  ],

  // Préstamos: lista y detalle
  myLoans: ['Mis préstamos', 'My loans'],
  loadingLoans: ['Cargando tus préstamos', 'Loading your loans'],
  loansLoadFailed: [
    'No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your loans. Please try again in a few minutes.",
  ],
  totalOwed: ['Debes en total', 'Total you owe'],
  noLoans: [
    'Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero.',
    "You don't have any loans yet. Add your first one when someone lends you money.",
  ],
  noInterest: ['Sin interés', 'No interest'],
  paidOff: ['Pagada', 'Paid off'],
  addLoan: ['+ Registrar préstamo', '+ Add loan'],
  loanMoneyNote: [
    'El dinero que te prestan cuenta como dinero recibido, no como ingreso propio.',
    'Money lent to you counts as money received, not as your own income.',
  ],
  loan: ['Préstamo', 'Loan'],
  loadingLoan: ['Cargando el préstamo', 'Loading the loan'],
  loanGone: ['Este préstamo ya no existe.', 'This loan no longer exists.'],
  pendingBalance: ['Saldo pendiente', 'Left to pay'],
  balanceInFavor: ['Saldo a tu favor', 'Balance in your favor'],
  borrowed: ['Prestado', 'Borrowed'],
  interest: ['Intereses', 'Interest'],
  paidSoFar: ['Abonado', 'Paid'],
  addDebtPayment: ['Registrar abono', 'Add payment'],
  debtAlreadyPaid: [
    'Esta deuda ya está pagada: no necesita más abonos.',
    "This debt is already paid off: it doesn't need more payments.",
  ],
  paymentHistory: ['HISTORIAL DE ABONOS', 'PAYMENT HISTORY'],
  noDebtPayments: ['Todavía no has registrado abonos.', "You haven't added any payments yet."],
  borrowedSection: ['LO QUE TE HAN PRESTADO', "WHAT YOU'VE BORROWED"],
  loanReceived: ['Préstamo recibido', 'Loan received'],
  deleteDebtPaymentQuestion: ['¿Eliminar este abono?', 'Delete this payment?'],
  debtAlreadyActive: [
    'Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta. Salda o elimina primero la otra.',
    "You already have another open debt with this person, so this one can't be reopened. Pay off or delete the other one first.",
  ],
  deleteDebtPaymentFailed: [
    'No pudimos eliminar el abono. Inténtalo de nuevo en unos minutos.',
    "We couldn't delete the payment. Please try again in a few minutes.",
  ],
  deleteLoanQuestion: ['¿Eliminar este préstamo?', 'Delete this loan?'],
  loanHasPayments: [
    'Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos. Elimina primero sus abonos.',
    'This debt already has payments, so none of its loans can be deleted. Delete its payments first.',
  ],
  deleteLoanFailed: [
    'No pudimos eliminar el préstamo. Inténtalo de nuevo en unos minutos.',
    "We couldn't delete the loan. Please try again in a few minutes.",
  ],

  // Préstamos: abono y registro
  debtPaymentTitle: ['Pago de deuda', 'Debt payment'],
  paymentAmount: ['Monto del abono', 'Payment amount'],
  saveDebtPayment: ['Guardar abono', 'Save payment'],
  paymentTooHigh: [
    'Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor.',
    'That payment is more than you owe. Check the amount and try a smaller one.',
  ],
  saveDebtPaymentFailed: [
    'No pudimos guardar tu abono. Revisa los datos e inténtalo de nuevo.',
    "We couldn't save your payment. Check the details and try again.",
  ],
  howMuchBorrowed: ['¿Cuánto te prestaron?', 'How much did you borrow?'],
  whoLent: ['¿Quién te prestó?', 'Who lent you the money?'],
  newLender: ['+ Nuevo prestamista', '+ New lender'],
  lenderName: ['¿Cómo se llama?', "What's their name?"],
  hasInterest: ['¿Tiene interés?', 'Is there interest?'],
  everyMonth: ['Cada mes', 'Monthly'],
  fixedValue: ['Valor fijo', 'Fixed amount'],
  monthlyPercentage: ['Porcentaje de interés al mes', 'Monthly interest percentage'],
  monthlyExample: ['Ej: 2 es 2 % al mes', 'E.g. 2 means 2 % per month'],
  fixedHelp: ['Es el interés total, no por mes', "It's the total interest, not per month"],
  lentBy: ['Te prestó', 'Lent by'],
  terms: ['Condiciones', 'Terms'],
  loanNoteExample: ['Ej: para el arriendo', 'E.g. for the rent'],
  interestMismatch: [
    'Ya le debes a esta persona con otro interés. Vuelve atrás y elígela en la lista para conservarlo.',
    'You already owe this person with different interest. Go back and pick them from the list to keep it.',
  ],
  concurrentLoan: [
    'Se estaba guardando otro préstamo de esta persona. Inténtalo de nuevo.',
    'Another loan from this person was being saved. Please try again.',
  ],
  saveLoanFailed: [
    'No pudimos guardar tu préstamo. Revisa los datos e inténtalo de nuevo.',
    "We couldn't save your loan. Check the details and try again.",
  ],

  // Mis categorías
  loadingMyCategories: ['Cargando tus categorías', 'Loading your categories'],
  ownSection: ['TUS CATEGORÍAS', 'YOUR CATEGORIES'],
  generalSection: ['GENERALES', 'GENERAL'],
  noOwnCategories: [
    'Todavía no tienes categorías propias.',
    "You don't have your own categories yet.",
  ],
  newExpenseCategory: ['+ Nueva categoría de egreso', '+ New expense category'],
  newIncomeCategory: ['+ Nueva categoría de ingreso', '+ New income category'],
  generalNote: [
    'Las categorías generales son de Aequo y no se pueden editar.',
    "General categories come from Aequo and can't be edited.",
  ],
  editCategory: ['Editar categoría', 'Edit category'],
  deleteCategory: ['Eliminar categoría', 'Delete category'],
  categoryDoesNotExist: ['Esta categoría ya no existe.', 'This category no longer exists.'],
  deleteCategoryFailed: [
    'No pudimos eliminar la categoría. Inténtalo de nuevo en unos minutos.',
    "We couldn't delete the category. Please try again in a few minutes.",
  ],

  // Perfil
  profile: ['Perfil', 'Profile'],
  loadingProfile: ['Cargando tu perfil', 'Loading your profile'],
  profilePhoto: ['Tu foto de perfil', 'Your profile photo'],
  profileLoadFailed: [
    'No pudimos cargar tu perfil. Inténtalo de nuevo en unos minutos.',
    "We couldn't load your profile. Please try again in a few minutes.",
  ],
  signInMethod: ['Inicio de sesión', 'Sign-in'],
  googleAccountNote: [
    'Tu nombre y foto vienen de tu cuenta de Google.',
    'Your name and photo come from your Google account.',
  ],
  signOut: ['Cerrar sesión', 'Sign out'],
  dangerZone: ['Zona de peligro', 'Danger zone'],
  dangerZoneNote: [
    'Eliminar tu cuenta borra para siempre todos tus movimientos, tarjetas, préstamos, presupuesto, categorías y metas.',
    'Deleting your account permanently erases all your transactions, cards, loans, budget, categories and goals.',
  ],
  deleteMyAccount: ['Eliminar mi cuenta', 'Delete my account'],
  deleteAccountQuestion: ['¿Eliminar tu cuenta?', 'Delete your account?'],
  deleteAccountDetail: [
    'Se borrarán para siempre tus movimientos, tarjetas, préstamos, presupuesto, categorías personalizadas y tu meta de ahorro. Esta acción no se puede deshacer.',
    "Your transactions, cards, loans, budget, custom categories and savings goal will be permanently erased. This can't be undone.",
  ],
  typeToConfirm: ['Escribe ELIMINAR para confirmar', 'Type DELETE to confirm'],
  confirmationWord: ['ELIMINAR', 'DELETE'],
  deleteAccount: ['Eliminar cuenta', 'Delete account'],
  exactWordNote: [
    'El botón se habilita al escribir la palabra exacta.',
    'The button turns on when you type the exact word.',
  ],
  deleteAccountFailed: [
    'No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.',
    "We couldn't delete your account. Please try again in a few minutes.",
  ],
};

const advance = { amount: '$ 500.000', card: 'Visa', installment: '$ 47.000' };

/** Frases con datos: [clave, datos, español, inglés] */
const WITH_DATA: [Key, unknown[], string, string][] = [
  [
    'incomeExpensesDescription',
    ['$3.400.000', '$1.250.000'],
    'Ingresos de $3.400.000 y egresos de $1.250.000',
    'Income of $3.400.000 and expenses of $1.250.000',
  ],
  [
    'lastSixMonths',
    ['September'],
    'Últimos 6 meses hasta September',
    'Last 6 months up to September',
  ],
  [
    'trendDescription',
    ['April', 'September'],
    'Evolución del balance de April a September',
    'Balance trend from April to September',
  ],
  ['monthAndYear', ['October', '2025'], 'October de 2025', 'October 2025'],
  ['monthBalance', ['August 2026', '$1'], 'August 2026, balance $1', 'August 2026, balance $1'],
  [
    'monthIncomeExpenses',
    ['August 2026', '$2', '$1'],
    'August 2026, ingresos $2, egresos $1',
    'August 2026, income $2, expenses $1',
  ],
  ['monthTotal', ['August 2026', '$3'], 'August 2026, total $3', 'August 2026, total $3'],
  [
    'amountLeft',
    ['$ 250.000'],
    'Te faltan $ 250.000 para tu meta',
    'You need $ 250.000 more to reach your goal',
  ],
  [
    'savedExtra',
    ['$ 100.000'],
    'Ahorraste $ 100.000 más de lo que querías.',
    'You saved $ 100.000 more than you planned.',
  ],
  [
    'goalForMonth',
    ['September 2026'],
    'Esta meta es para September 2026. Cada mes puedes fijar la tuya.',
    'This goal is for September 2026. You can set a new one every month.',
  ],
  [
    'removeGoalDetail',
    ['September 2026'],
    'Se quitará la meta de September 2026. Esta acción no se puede deshacer.',
    "The goal for September 2026 will be removed. This can't be undone.",
  ],
  ['totalRecordedLabel', ['$ 500.000'], 'Total anotado, $ 500.000', 'Total recorded, $ 500.000'],
  ['youRecorded', ['$ 300.000'], 'Anotaste $ 300.000', 'You recorded $ 300.000'],
  ['soFar', ['$ 500.000'], 'Llevas $ 500.000', 'So far $ 500.000'],
  [
    'notRecordedRow',
    ['September 2026', '$ 500.000'],
    'September 2026, sin anotar, llevas $ 500.000',
    'September 2026, not recorded, so far $ 500.000',
  ],
  [
    'recordedRow',
    ['July 2026', '$ 300.000', '$ 500.000'],
    'July 2026, anotaste $ 300.000, llevas $ 500.000',
    'July 2026, you recorded $ 300.000, so far $ 500.000',
  ],
  ['recordFor', ['July 2026'], 'Anotar el ahorro de July 2026', 'Record savings for July 2026'],
  ['changeFor', ['July 2026'], 'Cambiar el ahorro de July 2026', 'Change savings for July 2026'],
  ['savingsFor', ['July 2026'], 'Ahorro de July 2026', 'Savings for July 2026'],
  [
    'deleteRecordedDetail',
    ['July 2026'],
    'Se borrará el ahorro anotado de July 2026. La meta de ese mes no cambia.',
    "The savings recorded for July 2026 will be deleted. That month's goal stays the same.",
  ],
  [
    'deleteCardDetail',
    ['Visa'],
    'Visa. Se eliminarán también sus cargos fijos. Esta acción no se puede deshacer.',
    "Visa. Its fixed charges will be deleted too. This can't be undone.",
  ],
  ['perMonth', ['$ 45.000'], '$ 45.000 al mes', '$ 45.000 a month'],
  [
    'deleteChargeDetail',
    ['Netflix', '$ 45.000'],
    'Netflix · $ 45.000 al mes. Esta acción no se puede deshacer.',
    "Netflix · $ 45.000 a month. This can't be undone.",
  ],
  ['youPayIn', ['October 2026'], 'Pagas en October 2026', 'You pay in October 2026'],
  ['installmentsAmount', ['$ 1'], 'Cuotas $ 1', 'Installments $ 1'],
  ['fixedChargesAmount', ['$ 1'], 'Cargos fijos $ 1', 'Fixed charges $ 1'],
  ['paidIn', ['October 2026'], 'Has pagado en October 2026', 'Paid in October 2026'],
  ['stillOwe', ['$ 1'], 'Te falta pagar $ 1', 'You still owe $ 1'],
  ['paidExtra', ['$ 1'], 'Pagaste de más $ 1', 'You paid $ 1 extra'],
  [
    'leftAfter',
    ['October 2026'],
    'Te queda por pagar después de October 2026',
    'Left to pay after October 2026',
  ],
  ['installmentsIn', ['October 2026'], 'Cuotas de October 2026', 'Installments in October 2026'],
  ['installmentOf', [2, 12], 'cuota 2 de 12', 'installment 2 of 12'],
  ['installmentShort', [2, 12], 'cuota 2/12', 'installment 2/12'],
  [
    'yourPaymentsIn',
    ['October 2026'],
    'Tus pagos de October 2026',
    'Your payments in October 2026',
  ],
  [
    'deletePaymentLabel',
    ['$ 1', 'Today'],
    'Eliminar el pago de $ 1, Today',
    'Delete the $ 1 payment, Today',
  ],
  [
    'deleteCardPaymentDetail',
    ['Card payment', '$ 1', 'Today'],
    'Card payment · $ 1 · Today. Esta acción no se puede deshacer.',
    "Card payment · $ 1 · Today. This can't be undone.",
  ],
  [
    'cardPaymentSaved',
    ['$ 100.000', 'Visa'],
    'Registramos tu pago de $ 100.000 a Visa.',
    'We recorded your $ 100.000 payment to Visa.',
  ],
  [
    'estimateFor',
    ['September 2026', '$ 1'],
    'Estimado de September 2026: $ 1',
    'Estimate for September 2026: $ 1',
  ],
  [
    'paidInMonth',
    ['September 2026', '$ 1'],
    'Pagado en September 2026: $ 1',
    'Paid in September 2026: $ 1',
  ],
  [
    'cashAdvanceSaved',
    [{ ...advance, count: 1 }],
    'Registramos tu avance de $ 500.000 con Visa, en 1 cuota de $ 47.000.',
    'We recorded your $ 500.000 cash advance with Visa, paid in 1 installment of $ 47.000.',
  ],
  [
    'cashAdvanceSaved',
    [{ ...advance, count: 12 }],
    'Registramos tu avance de $ 500.000 con Visa, a 12 cuotas de $ 47.000.',
    'We recorded your $ 500.000 cash advance with Visa, split into 12 installments of $ 47.000.',
  ],
  ['totalOwedLabel', ['$ 1'], 'Debes en total, $ 1', 'Total you owe, $ 1'],
  ['monthlyRate', ['1,5'], 'Interés: 1,5 % al mes', 'Interest: 1,5 % per month'],
  ['totalInterest', ['$ 50.000'], 'Interés total: $ 50.000', 'Total interest: $ 50.000'],
  ['loanCount', [1], '1 préstamo', '1 loan'],
  ['loanCount', [2], '2 préstamos', '2 loans'],
  ['inFavor', ['$ 1'], 'A tu favor $ 1', 'In your favor $ 1'],
  ['leftToPayLabel', ['$ 1'], 'Saldo $ 1', 'Left to pay $ 1'],
  ['inFavorLabel', ['$ 1'], 'Saldo a tu favor $ 1', 'Balance in your favor $ 1'],
  [
    'deleteDebtPaymentLabel',
    ['$ 1', 'Today'],
    'Eliminar el abono de $ 1, Today',
    'Delete the $ 1 payment, Today',
  ],
  [
    'deleteLoanLabel',
    ['$ 1', 'Today'],
    'Eliminar el préstamo de $ 1, Today',
    'Delete the $ 1 loan, Today',
  ],
  [
    'deleteDebtPaymentDetail',
    ['$ 1', 'Today'],
    'Se quitará el abono de $ 1 (Today) y su movimiento. El saldo de la deuda volverá a subir. Esta acción no se puede deshacer.',
    "The $ 1 payment (Today) and its transaction will be removed. What you owe will go back up. This can't be undone.",
  ],
  [
    'deleteLoanDetail',
    ['$ 1', 'Today'],
    'Se quitará el préstamo de $ 1 (Today) y su movimiento. Esta acción no se puede deshacer.',
    "The $ 1 loan (Today) and its transaction will be removed. This can't be undone.",
  ],
  [
    'deleteOnlyLoanDetail',
    ['$ 1', 'Today', 'Juan'],
    'Se quitará el préstamo de $ 1 (Today) y su movimiento. Esta acción no se puede deshacer. Es el único, así que Juan saldrá de tus préstamos.',
    "The $ 1 loan (Today) and its transaction will be removed. This can't be undone. It's the only one, so Juan will be removed from your loans.",
  ],
  [
    'debtPaymentSaved',
    ['$ 1', 'Juan'],
    'Registramos tu abono de $ 1 a Juan.',
    'We recorded your $ 1 payment to Juan.',
  ],
  ['debtSettled', ['Juan'], 'Ya no le debes nada a Juan.', 'You no longer owe Juan anything.'],
  ['stillOweDebt', ['$ 1'], 'Todavía le debes $ 1.', 'You still owe $ 1.'],
  [
    'loanSaved',
    ['Juan', '$ 1'],
    'Registramos que Juan te prestó $ 1.',
    'We recorded that Juan lent you $ 1.',
  ],
  [
    'loanAdded',
    ['$ 1', 'Juan'],
    'Sumamos $ 1 a lo que ya le debes a Juan.',
    'We added $ 1 to what you already owe Juan.',
  ],
  ['transactionCount', [0], '0 movimientos', '0 transactions'],
  ['transactionCount', [1], '1 movimiento', '1 transaction'],
  ['transactionCount', [2], '2 movimientos', '2 transactions'],
  ['deleteCategoryQuestion', ['Mascotas'], '¿Eliminar "Mascotas"?', 'Delete "Mascotas"?'],
  ...(
    [
      ['EXPENSE', 'egresos', 'expenses'],
      ['INCOME', 'ingresos', 'income'],
    ] as const
  ).flatMap(([type, es, en]): [Key, unknown[], string, string][] => [
    [
      'deleteCategoryNotice',
      [type, 0],
      `Lo que hayas anotado con esta categoría no se borra: pasará a la categoría "Otros ${es}".`,
      `Anything you added under this category isn't deleted: it will move to "Other ${en}".`,
    ],
    [
      'deleteCategoryNotice',
      [type, 1],
      `Su movimiento no se borra: pasará a la categoría "Otros ${es}".`,
      `Its transaction isn't deleted: it will move to "Other ${en}".`,
    ],
    [
      'deleteCategoryNotice',
      [type, 5],
      `Sus 5 movimientos no se borran: pasarán a la categoría "Otros ${es}".`,
      `Its 5 transactions aren't deleted: they will move to "Other ${en}".`,
    ],
  ]),

  // Claves que ya existen: lo que en inglés todavía se dice en español
  ...(
    [
      ['meta', 'goal'],
      ['préstamo', 'loan'],
      ['abono', 'payment'],
      ['pago', 'payment'],
      ['avance', 'cash advance'],
      ['cargo fijo', 'fixed charge'],
    ] as const
  ).map(([thing, english]): [Key, unknown[], string, string] => [
    'inProgress',
    [thing],
    `Tu ${thing} todavía se está guardando. Espera unos segundos e inténtalo de nuevo.`,
    `Your ${english} is still being saved. Wait a few seconds and try again.`,
  ]),
  [
    'saveRecordFailed',
    ['avance'],
    'No pudimos guardar tu avance. Revisa los datos e inténtalo de nuevo.',
    "We couldn't save your cash advance. Check the details and try again.",
  ],
  [
    'saveRecordFailed',
    ['pago'],
    'No pudimos guardar tu pago. Revisa los datos e inténtalo de nuevo.',
    "We couldn't save your payment. Check the details and try again.",
  ],
];

describe('Diccionario de la segunda entrega', () => {
  it.each(Object.entries(FIXED))(
    'CA-RF47-47 a CA-RF47-86 "%s" tiene su texto en español y en inglés',
    (key, [es, en]) => {
      expect(texts('es').t(key as Key)).toEqual(es);
      expect(texts('en').t(key as Key)).toEqual(en);
    },
  );

  it.each(WITH_DATA)(
    'CA-RF47-47 a CA-RF47-86 "%s" con %j escribe la frase completa en los dos idiomas',
    (key, data, es, en) => {
      const phrase = (language: Language) =>
        (texts(language).t(key) as (...args: unknown[]) => string)(...data);

      expect(phrase('es')).toBe(es);
      expect(phrase('en')).toBe(en);
    },
  );
});

describe('Frase de cada recomendación', () => {
  const MESSAGE = 'El texto que manda el backend.';
  const CASES: [string, Record<string, unknown>, string][] = [
    [
      'NO_GOAL',
      {},
      "You haven't set a savings goal for this month. Set one to know how much you can spend without touching your savings.",
    ],
    [
      'EXPENSES_EXCEED_INCOME',
      { excess: 150000.6 },
      'This month your expenses are $ 150.001 higher than your own income.',
    ],
    [
      'GOAL_AT_RISK',
      { missing: 249999.5 },
      "Your savings goal is at risk: you're $ 250.000 short.",
    ],
    [
      'CATEGORY_SPIKE',
      { name: 'Alimentación', systemKey: 'FOOD', increase: 120000.4, increasePercentage: 59.6 },
      'Your Food spending went up $ 120.000 (60 %) compared with last month.',
    ],
    [
      'CATEGORY_SPIKE',
      { name: 'Mascotas', systemKey: null, increase: 1000, increasePercentage: 10.4 },
      'Your Mascotas spending went up $ 1.000 (10 %) compared with last month.',
    ],
    [
      'CATEGORY_SPIKE',
      { name: 'Alimentación', increase: 1000, increasePercentage: 10 },
      'Your Alimentación spending went up $ 1.000 (10 %) compared with last month.',
    ],
    ['GOAL_MET', { goalAmount: 200000.4 }, "You've already covered your $ 200.000 savings goal."],
  ];

  const text = (language: Language, recommendation: Recommendation) =>
    inLanguage(
      language,
      () =>
        require('@/lib/domain/recommendations') as typeof import('@/lib/domain/recommendations'),
    ).recommendationText(recommendation);

  it.each(CASES)('CA-RF47-60 %s con %j se arma en inglés desde sus datos', (code, data, en) => {
    expect(text('en', { code, data, message: MESSAGE })).toBe(en);
  });

  it.each(CASES)('CA-RF47-61 %s con %j en español es el message del backend', (code, data) => {
    expect(text('es', { code, data, message: MESSAGE })).toBe(MESSAGE);
  });
});
