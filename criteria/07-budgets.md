# Criterios de aceptación — 7. Presupuesto (paquete 7.1.4)

Estado: Aprobado (2026-12-16), modo aislado, con las decisiones D1 a D17 del final (D1 a D12 como se recomendaron, D4 = c; D13 y D14 se agregaron al aprobar los criterios; D15 a D17, al aprobar las pruebas en rojo).

Cubre RF-39 (límite mensual por categoría de egresos), RF-40 (gastos fijos del mes y marcarlos como pagados), RF-41 (pendiente por pagar del mes) y RF-42 (presupuestado frente a real por categoría) en el frontend. Aceptación de la EDT: "El usuario ve por categoría lo presupuestado, lo real y lo pendiente del mes".

**Fuera de este paquete:** copiar gastos fijos o límites de otro mes (el backend no lo ofrece: queda como pendiente aparte); crear la compra con tarjeta desde Presupuesto (se registra en Tarjetas y aquí se elige); nota propia del pago; indicadores (7.2); barra de navegación, menú "Más" y barra lateral de escritorio; cambiar de mes un gasto fijo. Colores, tamaños, áreas de toque de 44 px, contraste, foco y modo claro y oscuro: revisión visual, no se prueban con Jest.

**Fuentes:** RF-39 a RF-42, contrato `coordination/contracts/presupuesto.md` (7.1.2 y 7.1.3), `contracts/errores.md`, criterios del backend (`backend/criteria/07-budgets.md`), Figma sección 08 (pantalla móvil, hoja "Gasto fijo" y escritorio) y los criterios ya aprobados de la app.

**Reglas que no cambian:** la app no suma, resta ni calcula montos ni porcentajes (RNF-11): muestra lo que llega y solo redondea al peso al mostrar. Eliminar y deshacer siempre piden confirmación. El `401` lo resuelve el cliente HTTP: cierra la sesión, sin aviso propio.

**Interfaz pública aprobada:**
- Adaptador nuevo `lib/api/budgets.ts` (sobre `authenticatedRequest`):
  - tipos `Budget`, `FixedObligation`, `ObligationData` (`{ categoryId, period, description, budgetedAmount }`), `ObligationPayment` (exactamente uno de `{ transactionId }`, `{ purchaseId }` o `{ expense: { amount, date, paymentMethod } }`) y `BudgetSummary` (la respuesta de `GET /budgets/summary`);
  - `getBudgetSummary(month)`, `listBudgets(month)`, `putBudget({ categoryId, period, amount })`, `deleteBudget(id)`;
  - `listFixedObligations(month)`, `createFixedObligation(data, key)`, `updateFixedObligation(id, changes)`, `deleteFixedObligation(id)`, `payFixedObligation(id, payment, key)`, `undoFixedObligationPayment(id)`.
- En `lib/api/cards.ts`: `listPurchases(cardId): Promise<CreditPurchase[]>`.
- En `lib/api/transactions.ts`: `TransactionFilters` gana `type?: TransactionType`.
- Se reutilizan `listCategories('EXPENSE')`, `listTransactions` y `listCards`.
- Rutas con sesión: `/budget` y `/budget-limits` (con el parámetro `month`, `YYYY-MM`).

**Convención de las pruebas:** hoy es el 16 de diciembre de 2026. Las pantallas simulan los adaptadores; el adaptador simula `fetch`.

**Datos de ejemplo** (`period` `2026-12`):

Resumen (`getBudgetSummary`):
- `pending`: `obligations` 180000, `cards` 99802,133172, `total` 279802,133172; `byCard`: "Visa" (`estimated` 149802,133172, `paid` 50000, `pending` 99802,133172).
- `totals`: `budgeted` 1930000, `actual` 1780000,4, `projected` 1960000,4.

| `categories` | `systemKey` | `budgeted` | `actual` | `difference` | `projected` | `percentage` |
|---|---|---|---|---|---|---|
| Alimentación | `FOOD` | 600000 | 620000 | 20000 | 620000 | 103,333333 |
| Hogar | `HOME` | 900000 | 900000 | 0 | 900000 | 100 |
| Servicios | `null` | 180000 | 0 | −180000 | 180000 | 0 |
| Tecnología | `null` | `null` | 80000 | `null` | 80000 | `null` |
| Transporte | `TRANSPORT` | 250000 | 180000,4 | −69999,6 | 180000,4 | 72,00016 |

Gastos fijos (`listFixedObligations`): "Arriendo" (Hogar, 900000, pagado con un movimiento: `payment` `{ amount: 900000, date: '2026-12-05', cardId: null }`), "Energía" (Servicios, 120000, pendiente) y "Agua" (Servicios, 60000, pendiente).

---

## RF-42 — Entrar a Presupuesto, el mes y los estados

### CA-RF42-F01 — Desde el inicio se llega a Presupuesto

- **Dado** una sesión vigente en la vista de inicio
- **Cuando** el usuario toca "Presupuesto"
- **Entonces** va a `/budget`. "Registrar ingreso" y "Registrar egreso" no cambian.

> Decisión aprobada: D11.

### CA-RF42-F02 — Las pantallas de presupuesto solo con sesión

- **Dado** la navegación de la app
- **Cuando** no hay sesión
- **Entonces** `/budget` y `/budget-limits` no están disponibles; con sesión activa, sí.

### CA-RF42-F03 — Abre en el mes actual y pide ese mes

- **Dado** que hoy es 16 de diciembre de 2026
- **Cuando** abre Presupuesto
- **Entonces** ve "Presupuesto", "Volver" y el selector con "diciembre 2026".
- **Y** se llama a `getBudgetSummary('2026-12')` y a `listFixedObligations('2026-12')`, y a nada que cree, cambie o elimine.

> Decisión aprobada: D5.

### CA-RF42-F04 — Cambiar de mes

- **Dado** la pantalla en diciembre 2026
- **Cuando** toca "Mes siguiente" (o "Mes anterior")
- **Entonces** ve "enero 2027" (o "noviembre 2026") y se piden el resumen y los gastos fijos de ese mes. No hay tope hacia ningún lado.
- **Y** mientras cargan no ve cifras del mes anterior; si una respuesta del mes anterior llega tarde, no se muestra.

### CA-RF42-F05 — Carga (incluye el arranque en frío)

- **Dado** que el backend aún no responde (RNF-02)
- **Cuando** abre la pantalla
- **Entonces** ve el título, el selector y los indicadores "Cargando tu presupuesto" y "Cargando tus gastos fijos"; no ve montos, filas, avisos de vacío, "+ Agregar gasto fijo" ni "Editar límites por categoría".

### CA-RF42-F06 — Falla una de las dos consultas y la otra se ve

- **Dado** que `getBudgetSummary` falla y los gastos fijos responden
- **Cuando** termina de cargar
- **Entonces** ve los gastos fijos y "+ Agregar gasto fijo", sin el bloque "Te falta pagar" ni "Por categoría", y un solo aviso con "Reintentar" que vuelve a pedir solo el resumen.
- **Y** si falla `listFixedObligations`, ve el bloque "Te falta pagar" y "Por categoría", y en "Gastos fijos" el aviso con su "Reintentar", que vuelve a pedir solo los gastos fijos.

### CA-RF42-F07 — Qué dice cada fallo de carga

- **Dado** que una o ambas consultas fallan
- **Cuando** termina
- **Entonces** ve:

| Fallo | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| resumen, otro fallo (`400`, `500`) | "No pudimos cargar tu presupuesto. Inténtalo de nuevo en unos minutos." |
| gastos fijos, otro fallo | "No pudimos cargar tus gastos fijos. Inténtalo de nuevo en unos minutos." |

- **Y** nunca ve el `message` del servidor. Con un `401` la sesión se cierra, sin aviso propio.

### CA-RF42-F08 — Un mes sin nada, y cada sección con su propio vacío

- **Dado** un mes con el resumen en ceros y `categories: []`, y sin gastos fijos
- **Cuando** termina de cargar
- **Entonces** ve "Te falta pagar" con "$ 0" y "No tienes nada pendiente este mes."; "No tienes gastos fijos en este mes. Los de otros meses no se copian." con "+ Agregar gasto fijo"; y "Todavía no hay gastos ni límites en este mes." con "Editar límites por categoría".
- **Y** cada aviso de vacío depende solo de su sección: con categorías y sin gastos fijos ve solo el de gastos fijos, y al revés solo el de categorías. "No tienes nada pendiente este mes." aparece siempre que el total pendiente redondee a 0, haya o no filas en las otras secciones.

> Decisión aprobada: D5.

### CA-RF42-F09 — Al volver a la pantalla se actualiza

- **Dado** la pantalla ya cargada
- **Cuando** el usuario regresa de "Límites por categoría" o de otra pantalla
- **Entonces** se vuelven a pedir el resumen y los gastos fijos del mes que estaba viendo.

### CA-RF42-F18 — Lo más nuevo gana, y una recarga que falla se dice

- **Dado** una consulta que aún no responde
- **Cuando** el usuario guarda un cambio (o cambia de mes) y la respuesta anterior llega después
- **Entonces** la respuesta vieja nunca reemplaza a los datos más nuevos.
- **Y** si la recarga posterior a un guardado falla, ve el aviso de carga de esa sección con "Reintentar" (CA-RF42-F07), no las cifras anteriores.

---

## RF-41 — Pendiente por pagar del mes

### CA-RF41-F01 — El total y de qué se compone

- **Dado** los datos de ejemplo
- **Cuando** ve la pantalla
- **Entonces** arriba ve "Te falta pagar" con "$ 279.802", "Gastos fijos sin pagar" con "$ 180.000", "Tarjetas (estimado)" con "$ 99.802" y "Visa" con "$ 99.802".
- **Y** no ve decimales, ni lo estimado ni lo pagado de la tarjeta.

> Decisión aprobada: D1.

### CA-RF41-F02 — Las cifras son las del backend

- **Dado** un resumen con `obligations` 100, `cards` 200 y `total` 999
- **Cuando** ve la pantalla
- **Entonces** el total es "$ 999": la app no suma.

### CA-RF41-F03 — Una tarjeta ya pagada dice "Al día"

- **Dado** `byCard` con "Visa" (`pending` 0) y "Amex" (`pending` 0,4), en ese orden
- **Cuando** ve el bloque
- **Entonces** ambas dicen "Al día", en el orden del backend.
- **Y** con `byCard: []` ve "Tarjetas (estimado)" con "$ 0" y ninguna fila de tarjeta.

---

## RF-42 — Presupuestado, real y proyectado por categoría

### CA-RF42-F10 — Una fila por categoría, gastado y límite

- **Dado** los datos de ejemplo
- **Cuando** ve la sección "Por categoría"
- **Entonces** ve, en el orden del backend, "Alimentación" "$ 620.000 / $ 600.000", "Hogar" "$ 900.000 / $ 900.000", "Servicios" "$ 0 / $ 180.000", "Tecnología" "$ 80.000" y "Transporte" "$ 180.000 / $ 250.000".

> Decisión aprobada: D2.

### CA-RF42-F11 — La barra usa el porcentaje del backend

- **Dado** los datos de ejemplo
- **Cuando** ve las filas
- **Entonces** las que tienen `percentage` llevan una barra de avance con ese valor (Transporte 72, Servicios 0), llena y sin pasarse cuando supera 100 (Alimentación 100).
- **Y** "Tecnología" (`percentage` `null`) no lleva barra y dice "Sin límite".
- **Y** (accesibilidad) cada barra se anuncia como barra de progreso (`progressbar`) con un valor de 0 a 100 que es el `percentage` del backend limitado a ese rango (103,33 se anuncia como 100); la app no lo calcula.

> Decisión aprobada: D7.

### CA-RF42-F12 — Pasarse del límite se dice con palabras

- **Dado** "Alimentación" con `difference` 20000
- **Cuando** ve su fila
- **Entonces** dice "Te pasaste por $ 20.000" (no basta el color o la barra llena).
- **Y** con `difference` 0 (Hogar), 0,4 o negativa no dice que se pasó; con 0,5 dice "Te pasaste por $ 1".

### CA-RF42-F13 — Lo proyectado cuando difiere de lo gastado

- **Dado** los datos de ejemplo
- **Cuando** ve las filas
- **Entonces** "Servicios" dice "Proyectado: $ 180.000" y las demás, cuyo proyectado es igual a lo gastado al redondear, no lo repiten.

> Decisión aprobada: D8.

### CA-RF42-F14 — Totales del mes

- **Dado** los datos de ejemplo
- **Cuando** ve la sección "Por categoría"
- **Entonces** ve "Presupuestado" "$ 1.930.000", "Gastado" "$ 1.780.000" y "Proyectado" "$ 1.960.000", tal como llegan; no ve una diferencia ni un porcentaje total.

> Decisión aprobada: D8.

### CA-RF42-F15 — Gasto sin categoría y lectura en voz alta

- **Dado** una entrada con `categoryId` `null`
- **Cuando** ve la sección
- **Entonces** su fila dice "Sin categoría".
- **Y** el lector de pantalla anuncia cada fila como una frase: "Alimentación, gastado $ 620.000 de $ 600.000, Te pasaste por $ 20.000"; "Tecnología, gastado $ 80.000, Sin límite".

---

## RF-39 — Límites por categoría

### CA-RF39-F01 — Entrar a los límites del mes que se está viendo

- **Dado** Presupuesto en noviembre 2026
- **Cuando** toca "Editar límites por categoría"
- **Entonces** va a `/budget-limits` con `month` `2026-11`.

> Decisión aprobada: D3.

### CA-RF39-F02 — La lista de categorías de egresos con su límite

- **Dado** que hay categorías de egresos "Alimentación", "Transporte" y "Servicios", y límites del mes solo para Alimentación (600000) y Transporte (250000)
- **Cuando** abre "Límites por categoría"
- **Entonces** ve el título, "diciembre 2026", "Cada mes tiene sus propios límites.", "Sin límite propio se usa la suma de tus gastos fijos.", y en el orden del backend cada categoría con "$ 600.000", "$ 250.000" o "Sin límite".
- **Y** se llama a `listCategories('EXPENSE')` y `listBudgets('2026-12')`; "Servicios" dice "Sin límite" aunque tenga gastos fijos.

> Decisión aprobada: D14.

### CA-RF39-F10 — Sin mes o con un mes inválido

- **Dado** `/budget-limits` sin `month`, o con `2026-13`, `2026-1` o `abc`
- **Cuando** se abre
- **Entonces** usa el mes actual: muestra "diciembre 2026" y llama a `listBudgets('2026-12')`.

### CA-RF39-F03 — Carga, fallo y sin categorías

- **Dado** la pantalla de límites
- **Cuando** alguna de las dos consultas no ha respondido, o alguna falla
- **Entonces** ve el indicador "Cargando tus límites"; o el aviso ("sin conexión" como en CA-RF42-F07, otro: "No pudimos cargar tus límites. Inténtalo de nuevo en unos minutos.") con "Reintentar", sin filas.
- **Y** con `listCategories` en `[]` ve "Todavía no tienes categorías de egresos."

### CA-RF39-F04 — Poner o cambiar un límite

- **Dado** la lista de límites
- **Cuando** toca "Servicios", escribe 200000 y toca "Guardar"
- **Entonces** ve la hoja "Límite de Servicios" con el campo "Límite del mes"; se llama una sola vez a `putBudget({ categoryId, period: '2026-12', amount: 200000 })`, la hoja se cierra y la lista se vuelve a pedir.
- **Y** al tocar "Alimentación" el campo ya trae "$ 600.000"; si no lo cambia, "Guardar" cierra sin llamar al backend.
- **Y** si el límite guardado trae decimales (600000,55) y el usuario no toca el campo, "Guardar" cierra sin llamar al backend.

> Decisión aprobada: D15.

### CA-RF39-F05 — Sin valor no se guarda

- **Dado** la hoja de un límite con el campo vacío
- **Cuando** toca "Guardar"
- **Entonces** ve "Escribe un valor mayor que cero." y no se llama al backend.

### CA-RF39-F06 — Guardando y errores al guardar

- **Dado** que el backend aún no responde
- **Cuando** toca "Guardar" dos veces
- **Entonces** hay una sola solicitud, se ve un indicador y el botón queda deshabilitado.
- **Y** mientras guarda no se puede salir de la hoja (ni con "Volver" ni con el gesto "atrás").
- **Y** si cierra la hoja después de un guardado fallido, la lista se vuelve a pedir.
- **Y** si falla, la hoja sigue abierta con lo escrito:

| Respuesta | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `404` `CATEGORY_NOT_FOUND` | "Esta categoría ya no existe." y la lista se vuelve a pedir |
| `400`, `500` | "No pudimos guardar el límite. Revisa el valor e inténtalo de nuevo." |

### CA-RF39-F07 — Quitar un límite pide confirmación

- **Dado** la hoja de una categoría con límite
- **Cuando** toca "Quitar límite"
- **Entonces** ve "¿Quitar este límite?" y "Alimentación quedará sin límite en diciembre 2026. Tus gastos no se borran.", con "Cancelar" y "Eliminar"; "Cancelar" no llama al backend.
- **Y** "Eliminar" (aunque se toque dos veces) llama una sola vez a `deleteBudget(id)`, cierra y vuelve a pedir la lista.
- **Y** mientras elimina se ve un indicador, "Cancelar" y "Eliminar" quedan deshabilitados y no se puede salir del diálogo.
- **Y** una categoría sin límite no muestra "Quitar límite".

### CA-RF39-F08 — Errores al quitar un límite

- **Dado** el diálogo
- **Cuando** responde `404` `BUDGET_NOT_FOUND`
- **Entonces** se da por quitado: se cierra sin aviso y la lista se actualiza.
- **Y** sin conexión ve el texto de conexión, y con cualquier otro fallo, "No pudimos quitar el límite. Inténtalo de nuevo en unos minutos."; el diálogo sigue abierto.

---

## RF-40 — Gastos fijos del mes

### CA-RF40-F01 — La lista con su estado y su valor

- **Dado** los datos de ejemplo
- **Cuando** ve "Gastos fijos"
- **Entonces** ve, en el orden del backend, "Arriendo" "Pagado" "$ 900.000", "Energía" "Estimado · pendiente" "$ 120.000", "Agua" "Estimado · pendiente" "$ 60.000" y "+ Agregar gasto fijo".
- **Y** cada fila es un botón que se anuncia completo ("Energía, Estimado · pendiente, $ 120.000").

### CA-RF40-F02 — Un pagado muestra lo que de verdad se pagó

- **Dado** un gasto fijo estimado en 900000 y pagado con `payment.amount` 950000
- **Cuando** ve la lista
- **Entonces** dice "Pagado · estimado $ 900.000" y "$ 950.000".
- **Y** con `payment.cardId` dice "Pagado con tarjeta" (el valor es el total de la compra) y, si difiere del estimado, "Pagado con tarjeta · estimado $ 900.000".
- **Y** "difiere" compara los dos valores redondeados al peso: con 900000,4 sobre 900000 dice solo "Pagado".
- **Y** con `payment` `null` dice "Pagado" con el valor estimado.

> Decisión aprobada: D9.

### CA-RF40-F03 — La hoja para agregar

- **Dado** la lista
- **Cuando** toca "+ Agregar gasto fijo"
- **Entonces** ve la hoja "Gasto fijo" con "Nombre" (ayuda "Ej: Arriendo", máximo 100), "Categoría" ("Elegir categoría"), "Valor estimado mensual" ("$ 0"), la nota "Los cargos fijos de tus tarjetas ya se cuentan en Tarjetas y los abonos se registran en Préstamos: no los agregues aquí.", "Guardar" y "Volver".
- **Y** no ve "Marcar como pagado" ni "Quitar de este mes".

> Decisión aprobada: D12.

### CA-RF40-F04 — Elegir la categoría

- **Dado** la hoja
- **Cuando** toca "Categoría"
- **Entonces** ve el mismo selector de categorías del registro de un egreso (se reutiliza: "Buscar categoría", las categorías de egresos y "Agregar categoría") y, al tocar una, vuelve a la hoja con su nombre, sin perder lo escrito.

### CA-RF40-F05 — Validar antes de guardar

- **Dado** la hoja
- **Cuando** toca "Guardar" sin nombre (o solo espacios), sin categoría o sin valor
- **Entonces** ve, en ese orden de prioridad, "Escribe el nombre del gasto.", "Elige una categoría." o "Escribe un valor mayor que cero." y no se llama al backend.

### CA-RF40-F06 — Guardar uno nuevo en el mes que se ve

- **Dado** la hoja abierta desde noviembre 2026, con " Internet ", "Servicios" y 80000
- **Cuando** toca "Guardar"
- **Entonces** se llama a `createFixedObligation({ categoryId, period: '2026-11', description: 'Internet', budgetedAmount: 80000 }, clave UUID)`, la hoja se cierra y se vuelven a pedir los gastos fijos y el resumen.

### CA-RF40-F07 — Guardando, doble toque y reintento

- **Dado** que el backend aún no responde
- **Cuando** toca "Guardar" dos veces
- **Entonces** hay una sola solicitud, con indicador y el botón deshabilitado.
- **Y** mientras guarda no se puede salir de la hoja (ni con "Volver" ni con el gesto "atrás").
- **Y** tras un fallo, reintentar sin cambiar nada envía **la misma clave**; si cambió algo, o el fallo fue `IDEMPOTENCY_KEY_REUSED`, una nueva.
- **Y** si cierra la hoja después de un guardado fallido, se vuelven a pedir la lista y el resumen.

### CA-RF40-F08 — Errores al guardar

- **Dado** la hoja (nueva o editando)
- **Cuando** el guardado falla
- **Entonces** sigue abierta con lo escrito y ve:

| Respuesta | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `409` `IDEMPOTENCY_IN_PROGRESS` | "Tu gasto fijo todavía se está guardando. Espera unos segundos e inténtalo de nuevo." |
| `404` `CATEGORY_NOT_FOUND` | "Esta categoría ya no existe. Elige otra." |
| `404` `OBLIGATION_NOT_FOUND` | "Este gasto fijo ya no existe." y la lista y el resumen se vuelven a pedir |
| `400`, `422`, `500` | "No pudimos guardar tu gasto fijo. Revisa los datos e inténtalo de nuevo." |

- **Y** con `OBLIGATION_NOT_FOUND` la única acción de la hoja es volver a la lista ("Volver"): no se puede guardar, marcar como pagado ni quitar.

### CA-RF40-F09 — Editar envía solo lo que cambió

- **Dado** la lista
- **Cuando** toca "Energía", cambia el valor a 130000 y toca "Guardar"
- **Entonces** la hoja traía "Energía", "Servicios" y "$ 120.000"; se llama a `updateFixedObligation(id, { budgetedAmount: 130000 })`, sin `period`; se cierra y se vuelven a pedir la lista y el resumen.
- **Y** si no cambió nada, "Guardar" cierra sin llamar al backend; también si el valor trae decimales (120000,55) y no lo tocó.
- **Y** si solo cambia la categoría, se envía `{ categoryId }` y nada más.
- **Y** si cambia otra cosa y el valor con decimales no se tocó, no se envía el valor (D15).
- **Y** un gasto ya pagado también se puede editar.

### CA-RF40-F10 — Quitar de este mes pide confirmación

- **Dado** la hoja de "Energía"
- **Cuando** toca "Quitar de este mes"
- **Entonces** ve "¿Quitar este gasto fijo?" y "Se quitará \"Energía\" de diciembre 2026. No se borra ningún gasto ya registrado.", con "Cancelar" y "Eliminar"; "Cancelar" no llama al backend.
- **Y** "Eliminar" (aunque se toque dos veces) llama una sola vez a `deleteFixedObligation(id)`, cierra el diálogo y la hoja y vuelve a pedir la lista y el resumen.
- **Y** mientras elimina se ve un indicador, "Cancelar" y "Eliminar" quedan deshabilitados y no se puede salir del diálogo ni de la hoja.

### CA-RF40-F11 — Errores al quitar

- **Dado** el diálogo
- **Cuando** responde `404` `OBLIGATION_NOT_FOUND`
- **Entonces** se da por quitado, sin aviso.
- **Y** sin conexión ve el texto de conexión, y con cualquier otro fallo, "No pudimos quitar el gasto fijo. Inténtalo de nuevo en unos minutos."; el diálogo sigue abierto.

---

## RF-40 — Marcar como pagado y deshacer

### CA-RF40-F12 — Tres formas de decir cómo se pagó

- **Dado** la hoja de "Energía" (pendiente)
- **Cuando** toca "Marcar como pagado"
- **Entonces** ve "¿Cómo lo pagaste?" con "Registrar el pago ahora", "Ya lo anoté en Movimientos" y "Lo pagué con tarjeta de crédito", y "Si ya lo anotaste, elígelo para no contarlo dos veces."
- **Y** todavía no se llama a nada que guarde. "Volver" regresa a la hoja.

> Decisión aprobada: D4.

### CA-RF40-F13 — Registrar el pago ahora

- **Dado** "Registrar el pago ahora"
- **Cuando** lo ve
- **Entonces** ve "Valor pagado" con "$ 120.000", la fecha en "Hoy" (con "Ayer" y "Otra fecha"), "Efectivo", "Tarjeta débito" y "Transferencia" sin ninguna elegida, y "Guardar pago".
- **Y** al elegir "Transferencia", cambiar el valor a 130000 y guardar, se llama a `payFixedObligation(id, { expense: { amount: 130000, date: '2026-12-16', paymentMethod: 'TRANSFER' } }, clave UUID)`.
- **Y** si el gasto fijo trae decimales (120000,55) y el usuario no toca el valor, se envía exactamente 120000.55 (D15).
- **Y** sin valor ve "Escribe un valor mayor que cero.", y sin medio de pago "Elige cómo pagaste."; en ambos casos no se llama al backend.
- **Y** "Hoy" viene elegida solo si el gasto fijo es del mes actual (CA-RF40-F23).

### CA-RF40-F23 — Pagar un gasto de otro mes pide la fecha

- **Dado** un gasto fijo pendiente de un mes distinto al actual (anterior o siguiente)
- **Cuando** toca "Registrar el pago ahora"
- **Entonces** no hay ninguna fecha elegida ("Hoy", "Ayer" ni "Otra fecha").
- **Y** con valor y medio de pago, "Guardar pago" sin fecha muestra "Elige la fecha." y no llama al backend; al elegir una, guarda con ella.

> Decisión aprobada: D13.

### CA-RF40-F14 — Elegir un movimiento ya anotado

- **Dado** "Ya lo anoté en Movimientos", y `listTransactions` entrega un egreso "Recibo de luz", un ingreso, un abono a deuda y un pago de tarjeta
- **Cuando** lo ve
- **Entonces** se pidió `listTransactions({ from: '2026-11-01', type: 'EXPENSE', limit: 100 })` y solo ve "Recibo de luz" con su fecha y "$ 130.000" (egresos `REGULAR`: la app descarta los demás flujos); un movimiento sin descripción se muestra con el nombre de su categoría.
- **Y** `from` es el primer día del mes anterior al más antiguo entre el mes del gasto fijo y el mes actual (un gasto de octubre 2026 pide desde `2026-09-01`; uno de enero 2027, desde `2026-11-01`).
- **Y** con `nextCursor` ve "Ver más", que pide la página siguiente con el mismo filtro y la agrega sin repetir filas; se ofrece aunque la página no haya dejado ninguna fila.
- **Y** si "Ver más" falla, las filas ya mostradas se quedan y se ofrece "Reintentar" con el aviso de fallo de siempre (CA-RF40-F16); "Reintentar" vuelve a pedir esa misma página (D16).
- **Y** al volver a "¿Cómo lo pagaste?" y entrar a otro formulario o tarjeta no queda nada elegido y "Guardar pago" está deshabilitado.
- **Y** al tocar "Recibo de luz" y "Guardar pago" se llama a `payFixedObligation(id, { transactionId }, clave)`; sin elegir ninguno, "Guardar pago" está deshabilitado.

> Decisión aprobada: D10.

### CA-RF40-F15 — Elegir una compra con tarjeta

- **Dado** "Lo pagué con tarjeta de crédito"
- **Cuando** toca la tarjeta "Visa"
- **Entonces** antes vio las tarjetas (`listCards`); ahora ve las compras de "Visa" (`listPurchases`), sin avances, con descripción, fecha y valor total, en el orden del backend.
- **Y** al tocar una y "Guardar pago" se llama a `payFixedObligation(id, { purchaseId }, clave)`; sin elegir ninguna, "Guardar pago" está deshabilitado.

### CA-RF40-F16 — Listas para elegir: carga, error y vacío

- **Dado** la lista de movimientos, de tarjetas o de compras
- **Cuando** no ha respondido, falla o llega vacía
- **Entonces** ve un indicador ("Cargando tus movimientos", "Cargando tus tarjetas", "Cargando tus compras"); el aviso de fallo con "Reintentar" (sin conexión, el de conexión; otro: "No pudimos cargar la lista. Inténtalo de nuevo en unos minutos."); o "No hay gastos anotados para elegir." (solo si no hay `nextCursor`), "No tienes tarjetas. Regístrala en Tarjetas." o "Esta tarjeta no tiene compras. Regístrala en Tarjetas."
- **Y** con `404` `CARD_NOT_FOUND` al pedir las compras ve "Esta tarjeta ya no existe."
- **Y** "Volver" regresa a "¿Cómo lo pagaste?"; desde las compras de una tarjeta regresa primero a la lista de tarjetas y desde ahí, con otro "Volver", a "¿Cómo lo pagaste?" (D17). Una respuesta tardía de otra tarjeta no se muestra.

### CA-RF40-F17 — Guardar el pago: indicador, doble toque y actualización

- **Dado** cualquiera de las tres formas
- **Cuando** toca "Guardar pago" dos veces y el backend aún no responde
- **Entonces** hay una sola solicitud, con indicador y el botón deshabilitado.
- **Y** mientras guarda no se puede salir de la hoja (ni con "Volver" ni con el gesto "atrás").
- **Y** si cierra la hoja después de un guardado fallido, se vuelven a pedir la lista y el resumen.
- **Y** al responder bien, la hoja se cierra y se vuelven a pedir la lista y el resumen.
- **Y** tras un fallo, reintentar lo mismo envía la misma clave; si cambió la elección o algún dato, o el fallo fue `IDEMPOTENCY_KEY_REUSED`, una nueva.

### CA-RF40-F18 — Errores al guardar el pago

- **Dado** cualquiera de las tres formas
- **Cuando** el guardado falla
- **Entonces** la hoja sigue abierta y ve:

| Respuesta | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `409` `IDEMPOTENCY_IN_PROGRESS` | "Tu pago todavía se está guardando. Espera unos segundos e inténtalo de nuevo." |
| `409` `OBLIGATION_ALREADY_PAID` | "Este gasto fijo ya está pagado. Para cambiar el pago, primero deshazlo." y la lista y el resumen se vuelven a pedir |
| `409` `OBLIGATION_EXPENSE_IN_USE` | "Con este gasto ya pagaste otro gasto fijo. Elige otro o registra uno nuevo." |
| `404` `TRANSACTION_NOT_FOUND` | "Este movimiento ya no existe. Elige otro." y la lista de movimientos se vuelve a pedir |
| `404` `PURCHASE_NOT_FOUND` | "Esta compra ya no existe. Elige otra." y la lista de compras se vuelve a pedir |
| `404` `OBLIGATION_NOT_FOUND` | "Este gasto fijo ya no existe." y la lista y el resumen se vuelven a pedir |
| `400`, `422`, `500` | "No pudimos guardar tu pago. Revisa los datos e inténtalo de nuevo." |

- **Y** con `OBLIGATION_ALREADY_PAID` u `OBLIGATION_NOT_FOUND` la única acción de la hoja es volver a la lista, ya pedida de nuevo ("Volver"): no se puede guardar otra vez.

### CA-RF40-F19 — Deshacer el pago avisa que el gasto se queda

- **Dado** la hoja de "Arriendo" (pagado)
- **Cuando** la ve
- **Entonces** tiene "Deshacer el pago" y no "Marcar como pagado".
- **Y** al tocarlo ve "¿Deshacer el pago?" y, si se pagó con un movimiento, "\"Arriendo\" quedará pendiente. El gasto no se borra: sigue en Movimientos. Si no lo hiciste, elimínalo allí."; si se pagó con tarjeta, "\"Arriendo\" quedará pendiente. La compra con tarjeta no se borra.", con "Cancelar" y "Deshacer el pago". "Cancelar" no llama al backend.

### CA-RF40-F20 — Confirmar y errores al deshacer

- **Dado** el diálogo
- **Cuando** confirma (aunque toque dos veces)
- **Entonces** se llama una sola vez a `undoFixedObligationPayment(id)`, con indicador; al responder se cierran el diálogo y la hoja y se vuelven a pedir la lista y el resumen.
- **Y** con `404` `OBLIGATION_NOT_FOUND` se cierran sin aviso y se actualiza; sin conexión ve el texto de conexión y con cualquier otro fallo, "No pudimos deshacer el pago. Inténtalo de nuevo en unos minutos.", con el diálogo abierto.

---

## Idioma y escritorio

### CA-RF42-F16 — En inglés

- **Dado** un dispositivo en inglés
- **Cuando** usa Presupuesto, los límites o un gasto fijo
- **Entonces** todos los textos salen en inglés, las categorías generales se traducen por `systemKey` y las propias se ven como llegan:

| Español | Inglés |
|---|---|
| Presupuesto | Budget |
| Te falta pagar / No tienes nada pendiente este mes. | Left to pay / You have nothing pending this month. |
| Gastos fijos sin pagar / Tarjetas (estimado) / Al día | Unpaid fixed expenses / Cards (estimate) / Up to date |
| Gastos fijos / + Agregar gasto fijo | Fixed expenses / + Add fixed expense |
| Pagado / Estimado · pendiente | Paid / Estimate · pending |
| Por categoría / Sin límite / Te pasaste por $ 20.000 | By category / No limit / Over by $ 20.000 |
| Presupuestado / Gastado / Proyectado | Budgeted / Spent / Projected |
| Editar límites por categoría / Límites por categoría / Quitar límite | Edit category limits / Category limits / Remove limit |
| Gasto fijo / Nombre / Valor estimado mensual / Quitar de este mes | Fixed expense / Name / Estimated monthly amount / Remove from this month |
| Marcar como pagado / Guardar pago / Deshacer el pago | Mark as paid / Save payment / Undo payment |
| Pagado · estimado $ X / Pagado con tarjeta · estimado $ X | Paid · estimate $ X / Paid by card · estimate $ X |
| Elige la fecha. | Choose the date. |
| ¿Cómo lo pagaste? | How did you pay? |
| Registrar el pago ahora | Record the payment now |
| Ya lo anoté en Movimientos | I already noted it in Transactions |
| Lo pagué con tarjeta de crédito | I paid with a credit card |
| Sin límite propio se usa la suma de tus gastos fijos. | With no limit of its own, the total of your fixed expenses is used. |

- **Y** los demás textos tienen su versión en inglés en el diccionario, sin ninguno en español en la pantalla.

### CA-RF42-F17 — Una sola columna en cualquier ancho

- **Dado** un ancho de 1280 px
- **Cuando** ve Presupuesto
- **Entonces** ve la misma columna centrada que en el teléfono, sin barra lateral (revisión visual).

> Decisión aprobada: D6.

---

## Adaptador

### CA-RF41-F04 — Lecturas

- **Dado** una sesión vigente
- **Cuando** se llama a `getBudgetSummary('2026-12')`, `listBudgets('2026-12')` y `listFixedObligations('2026-12')`
- **Entonces** hacen `GET /budgets/summary?period=2026-12`, `GET /budgets?period=2026-12` y `GET /fixed-obligations?period=2026-12` con el JWT; la primera entrega la respuesta completa y las otras el contenido de `items`, sin redondear.

### CA-RF39-F09 — Límites

- **Dado** una sesión vigente
- **Cuando** se llama a `putBudget(datos)` y `deleteBudget(id)`
- **Entonces** hacen `PUT /budgets` con `datos` como cuerpo y sin `Idempotency-Key`, y `DELETE /budgets/:id` sin cuerpo (termina bien con `204`).

### CA-RF40-F21 — Gastos fijos y pagos

- **Dado** una sesión vigente
- **Cuando** se llama a cada función de gastos fijos
- **Entonces** `createFixedObligation` hace `POST /fixed-obligations` y `payFixedObligation` `POST /fixed-obligations/:id/payment`, ambos con `Idempotency-Key` y exactamente lo recibido como cuerpo; `updateFixedObligation` hace `PATCH /fixed-obligations/:id`; `deleteFixedObligation` `DELETE /fixed-obligations/:id` y `undoFixedObligationPayment` `DELETE /fixed-obligations/:id/payment`, sin cuerpo.

### CA-RF40-F22 — Compras de una tarjeta y errores

- **Dado** una sesión vigente
- **Cuando** se llama a `listPurchases(cardId)`
- **Entonces** hace `GET /cards/:cardId/purchases?type=PURCHASE` y entrega `items`.
- **Y** en todas las funciones, un error llega como `ApiError` con su estado y `code`, y sin conexión como `NetworkError`.

---

## Decisiones aprobadas por el desarrollador (2026-12-16)

> Decisión aprobada: **D1 — Dónde se ve lo pendiente por pagar (RF-41 no está dibujado).**
> (a) **Aprobada:** un bloque arriba con el total, los gastos fijos sin pagar y las tarjetas, una fila por tarjeta.
> (b) Solo el total, sin desglose.
> (c) Ponerlo en el futuro Inicio y no en esta pantalla (el RF-41 quedaría sin cumplir en este paquete).

> Decisión aprobada: **D2 — Qué categorías van bajo "Gastos variables".** El resumen trae juntas las categorías con límite, gasto fijo o gasto; la app no puede separar lo variable de lo fijo sin restar (RNF-11).
> (a) **Aprobada:** mostrar todas las que llegan y titular la sección "Por categoría" (se aparta del texto del Figma, porque incluye gastos fijos).
> (b) Mostrar todas pero conservar el título "Gastos variables" (un arriendo aparecería como gasto variable).
> (c) Mostrar solo las que tienen límite propio (pide además `GET /budgets`, los totales no cuadrarían con las filas y se esconde gasto sin límite).

> Decisión aprobada: **D3 — Dónde se editan los límites (no hay wireframe).**
> (a) **Aprobada:** pantalla "Límites por categoría" del mes, con todas las categorías de egresos; tocar una abre una hoja con el valor, "Guardar" y "Quitar límite".
> (b) Una sola hoja con todos los campos y un "Guardar": varias solicitudes a la vez y fallos a medias.
> (c) Tocar la fila en Presupuesto: no permite poner un límite a una categoría sin gastos todavía.

> Decisión aprobada: **D4 — Cómo se marca un gasto fijo como pagado (no hay wireframe).** Riesgo principal: registrar dos veces un gasto que ya se anotó (infla el gasto real y baja el balance), o que un gasto pagado con tarjeta quede pendiente y se cuente dos veces.
> (a) Solo registrar un pago nuevo (efectivo, débito o transferencia). La más pequeña: un formulario; no necesita listas. Riesgo de duplicar, y lo pagado con tarjeta no se puede marcar.
> (b) Pago nuevo o movimiento ya anotado. Usa `listTransactions`, que la app ya consume. Lo pagado con tarjeta sigue sin poder marcarse.
> (c) **Aprobada:** pago nuevo, movimiento ya anotado o compra con tarjeta ya registrada. Además de (b): una función nueva (`listPurchases`, el backend ya tiene `GET /cards/:cardId/purchases`) y un selector de tarjeta y compra (`listCards` ya existe). Es la única que no deja doble conteo.

> Decisión aprobada: **D5 — Qué meses se pueden ver y qué muestra uno nuevo.**
> (a) **Aprobada:** abre en el mes actual, con el selector sin tope (permite planear el siguiente); un mes nuevo se ve vacío y avisa que los gastos fijos no se copian.
> (b) Sin meses futuros, como Reportes: no se puede preparar el mes que viene.
> Nota: "copiar los gastos fijos del mes anterior" no tiene soporte en el backend; no se construye aquí, solo se anota como pendiente (sin él hay que escribirlos cada mes).

> Decisión aprobada: **D6 — Escritorio (el Figma tiene dos columnas y barra lateral, que aún no existe).**
> (a) **Aprobada:** una sola columna en cualquier ancho, como las demás pantallas; las dos columnas llegan con la barra lateral.
> (b) Dos columnas ya, sin barra lateral: trabajo propio de diseño adaptable que ninguna otra pantalla tiene.

> Decisión aprobada: **D7 — Filas sin límite y categorías pasadas.** `budgeted` puede venir del límite o, si no hay, de la suma de los gastos fijos.
> (a) **Aprobada:** no distinguir el origen en la fila (la pantalla de límites muestra solo los límites propios); sin presupuestado, "Sin límite" y sin barra; pasado, "Te pasaste por $ X" además de la barra llena.
> (b) Como (a) pero marcar "Según tus gastos fijos" cuando no hay límite propio: pide además `GET /budgets` en la pantalla principal.

> Decisión aprobada: **D8 — Dónde se ven lo proyectado y los totales.**
> (a) **Aprobada:** totales (Presupuestado, Gastado, Proyectado) en la sección por categoría y "Proyectado: $ X" en cada fila solo si difiere de lo gastado.
> (b) "Proyectado" en todas las filas: más ruido.
> (c) Solo en los totales: RF-42 pide la proyección por categoría.

> Decisión aprobada: **D9 — Desde dónde se marca o deshace, y qué valor muestra un pagado.**
> (a) **Aprobada:** desde la hoja que abre la fila (la lista queda como el Figma); un pagado muestra lo pagado de verdad y, si difiere, el estimado.
> (b) Un botón "Pagar" en cada fila pendiente: un toque menos, filas más cargadas.
> (c) Mostrar siempre el estimado: la fila no diría cuánto salió.

> Decisión aprobada: **D10 — Qué movimientos se ofrecen para elegir.** El backend no exige mismo mes, categoría ni valor; sí filtra por tipo.
> (a) **Aprobada:** egresos ordinarios desde el primer día del mes anterior al más antiguo entre el del gasto fijo y el actual, con "Ver más"; se piden con `type: 'EXPENSE'` y `limit: 100`, y la app descarta abonos y pagos de tarjeta (una página puede quedar corta).
> (b) Solo los del mes del gasto fijo: no sirve para un arriendo pagado el día 30 anterior.
> (c) Todos, sin fecha: listas largas.
> Los ya usados en otro gasto fijo no se pueden saber de antemano: se explica al guardar (CA-RF40-F18).

> Decisión aprobada: **D11 — Por dónde se entra.**
> (a) **Aprobada:** un botón "Presupuesto" en el inicio provisional, como los demás módulos.
> (b) Esperar al menú "Más" (el diseño de la hoja no incluye Presupuesto): la pantalla quedaría sin acceso.

> Decisión aprobada: **D12 — Avisar qué no se debe agregar como gasto fijo.** Los cargos fijos de tarjeta se contarían dos veces y los abonos a préstamos con personas no sirven para marcar el pago.
> (a) **Aprobada:** la nota de una línea de CA-RF40-F03.
> (b) Sin nota.

> Decisión aprobada: **D13 — Fecha al pagar un gasto de otro mes.** En un mes distinto al actual no viene ninguna fecha elegida y se pide antes de guardar (CA-RF40-F23). En el mes actual "Hoy" sigue elegida.

> Decisión aprobada: **D14 — Qué se presupuesta sin límite propio.** La pantalla de límites dice "Sin límite propio se usa la suma de tus gastos fijos." (CA-RF39-F02).

> Decisión aprobada: **D15 — Valores con decimales que el usuario no toca (2026-12-16).** Un valor con decimales que el usuario no modificó se envía exactamente como llegó (120000,55 se envía como 120000.55), sin redondear ni multiplicar; "Guardar" sin cambios no llama al backend (CA-RF39-F04, CA-RF40-F09, CA-RF40-F13).

> Decisión aprobada: **D16 — Si "Ver más" falla (2026-12-16).** Se conservan las filas ya mostradas y se ofrece "Reintentar" con el aviso de fallo de siempre (CA-RF40-F14).

> Decisión aprobada: **D17 — "Volver" desde las compras de una tarjeta (2026-12-16).** Regresa a la lista de tarjetas y desde ahí, con otro "Volver", a "¿Cómo lo pagaste?" (CA-RF40-F16).
