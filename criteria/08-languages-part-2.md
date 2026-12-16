# Criterios de aceptación — Interfaz en español e inglés (issue #78, segunda entrega)

Estado: Aprobado (2026-12-16)

Fuente: RF-47 (número propuesto), ADR-0018, issue #78 y la primera entrega (`08-idiomas.md`, D1 a D9). Los textos en español son los que hoy muestra la app y no cambian. Los textos en inglés son los de las tablas del final, aprobados con estos criterios.

## Alcance

**Entra:** reportes (tarjetas y gráficas), meta de ahorro (progreso, meta, ahorro anotado y recomendaciones), tarjetas (lista, edición, eliminación, cargos fijos, detalle, pagos y avance en efectivo), préstamos (lista, detalle, registro y abonos), Mis categorías y perfil, con los componentes compartidos y sus etiquetas de accesibilidad. Con esto no queda texto fijo en español en la app.

**Fuera:**
- `app/dev-charts.tsx` (pantalla solo de desarrollo).
- El menú "Más", la barra de navegación y el botón "+": todavía no existen en el código. Sus textos se traducen cuando se construyan.
- "Aequo", "Google", los nombres de las variables de desarrollo y los mensajes internos que el usuario no ve.

## Reglas que se heredan de la primera entrega

No se repiten aquí: detección del idioma (CA-RF47-01 a 04), diccionario completo (CA-RF47-05), la suite en español sin cambios (CA-RF47-06), montos y datos del usuario sin traducir (CA-RF47-09, con D3: la coma decimal se conserva), categorías generales por `systemKey` (CA-RF47-10 a 12), fechas y meses (CA-RF47-14 a 16), error de conexión (CA-RF47-19), en inglés nunca se muestra el texto del backend (CA-RF47-20), en español los errores no cambian (CA-RF47-21) y la hoja de tarjeta nueva y de categoría nueva (CA-RF47-29 y 32).

En las pruebas, cada archivo en inglés simula `expo-localization` con `en-US`, igual que en la primera entrega. "En inglés" significa: el dispositivo en inglés. Ninguna prueba existente cambia.

---

## Comunes

### CA-RF47-45 — Marco, carga y confirmación de borrado compartidos

- **Dado** cualquier pantalla de esta entrega, en inglés
- **Cuando** carga, falla la carga o el usuario abre un diálogo de borrado
- **Entonces** el botón de volver se anuncia "Back", el reintento dice "Try again" y los diálogos comunes de eliminar (tarjeta, cargo fijo, pago, abono, préstamo, categoría y ahorro anotado) muestran "Cancel" y "Delete". Quitar la meta usa "Remove" (CA-RF47-56) y eliminar la cuenta, "Delete account" (CA-RF47-85).
- **Y** sin conexión (incluido el arranque en frío) ve "We can't reach the server. Check your internet connection and try again." y con otro fallo, el texto general en inglés de esa pantalla.

### CA-RF47-46 — El idioma no cambia lo que se envía

- **Dado** la misma acción hecha en inglés y en español: guardar (tarjeta, cargo fijo, pago, avance, préstamo, abono, meta, ahorro anotado o categoría) o borrar (tarjeta, cargo fijo, pago, abono, préstamo, categoría, meta, ahorro anotado o cuenta)
- **Cuando** el usuario guarda o confirma el borrado, también con doble toque
- **Entonces** se envía una sola solicitud con los mismos datos; lo que escribió viaja tal cual.

---

## Reportes

### CA-RF47-47 — Encabezado, periodo y aviso de rango

- **Dado** la pantalla de reportes en inglés
- **Cuando** el usuario cambia entre mes y rango
- **Entonces** ve "Reports", las pestañas "Month" y "Range", el mes como "September 2026" y las flechas "Previous month" y "Next month".
- **Y** si falta una fecha ve "Choose both dates to see your report." y si "From" es posterior a "To", "The From date can't be after the To date."

### CA-RF47-48 — Ingresos frente a egresos

- **Dado** esa tarjeta en inglés
- **Cuando** carga, no hay movimientos, falla o llegan cifras
- **Entonces** título, indicador, vacío, error, etiquetas de las barras ("Income", "Expenses") y la descripción de la gráfica están en inglés.

### CA-RF47-49 — Egresos por categoría

- **Dado** esa tarjeta en inglés, con categorías generales, una propia y gasto sin categoría
- **Cuando** carga, no hay egresos, falla o llegan cifras
- **Entonces** título, indicador, vacío y error están en inglés; las generales se ven traducidas (D11), la propia tal cual y la de `categoryId: null` dice "No category", también en la etiqueta accesible de cada fila.
- **Y** si una categoría llega sin `systemKey`, se ve el `name` del backend.

La ayuda "Tap a category to see its transactions" va en el diccionario, pero no se exige en pantalla: hoy `app/reports.tsx` no pasa `onSelectCategory` y no se ve.

### CA-RF47-50 — Evolución del balance

- **Dado** esa tarjeta en inglés
- **Cuando** carga, no hay movimientos, falla o llegan puntos
- **Entonces** ve "Balance trend", "Last 6 months up to September", los meses del eje como "Apr" a "Sep" y la gráfica descrita "Balance trend from April to September".
- **Y** si cruza de año, "Balance trend from October 2025 to March 2026".

### CA-RF47-51 — Comparar meses

- **Dado** esa tarjeta en inglés
- **Cuando** el usuario cambia entre las tres comparaciones y abre un mes por categoría
- **Entonces** título, subtítulo, pestañas, filas (visibles y accesibles), vacío, carga y error están en inglés; las categorías siguen la regla de CA-RF47-49.
- **Y** si una categoría llega sin `systemKey`, se ve el `name` del backend.

### CA-RF47-52 — Cada reporte explica su fallo en inglés

- **Dado** que falla uno de los cuatro reportes, en inglés
- **Cuando** el usuario ve su tarjeta
- **Entonces** ve el texto en inglés de ese reporte y "Try again" lo vuelve a pedir.

---

## Meta de ahorro

### CA-RF47-53 — Encabezado y avance del mes

- **Dado** la pantalla en inglés
- **Cuando** el progreso carga, falla o llega
- **Entonces** ve "Savings goal", "September 2026", "This month's savings", la barra anunciada "Savings goal progress" y, según el caso, lo que falta, la meta cumplida, el excedente, "sin meta" o "sin ingresos", todo en inglés.

### CA-RF47-54 — Formulario de la meta

- **Dado** el formulario en inglés, con meta o sin ella
- **Cuando** el usuario cambia entre monto y porcentaje
- **Entonces** ve "Amount" y "Percentage", la ayuda de cada uno, "Monthly goal", "Percentage of your income", "This goal is for September 2026. You can set a new one every month.", "Save goal" y "Remove goal".

### CA-RF47-55 — Avisos al guardar la meta

- **Dado** el formulario en inglés
- **Cuando** el valor no es válido, se guarda, la meta ya existía, ya no existe, sigue en proceso o falla
- **Entonces** ve el aviso correspondiente en inglés.

### CA-RF47-56 — Quitar la meta

- **Dado** el diálogo de quitar la meta en inglés
- **Cuando** el usuario lo abre, confirma o falla (incluida una meta con ahorro anotado)
- **Entonces** título, detalle, "Cancel", "Remove", errores y el aviso "Goal removed." están en inglés.

### CA-RF47-57 — Ahorro anotado

- **Dado** esa sección en inglés
- **Cuando** carga, no hay meses, falla o hay meses con y sin ahorro anotado
- **Entonces** ve "Savings you've recorded", "Total recorded", "Not recorded" o "You recorded $ 300.000", "So far $ 500.000", "Record" o "Change", y las etiquetas accesibles en inglés (botón "Record savings for September 2026").

### CA-RF47-58 — Hoja para anotar o borrar el ahorro

- **Dado** la hoja de un mes, en inglés
- **Cuando** el usuario guarda vacío, guarda, borra lo anotado o algo falla
- **Entonces** título, campo, ayuda, botones, diálogo y avisos están en inglés.

### CA-RF47-59 — Sección de recomendaciones

- **Dado** la pantalla en inglés
- **Cuando** las recomendaciones cargan, fallan o llegan
- **Entonces** el indicador, el error, "Try again" (anunciado "Try loading recommendations again") y el título "Recommendations for your savings" están en inglés; un código desconocido se sigue ignorando.

### CA-RF47-60 — Cada recomendación se arma en inglés desde `code` y `data`

- **Dado** el dispositivo en inglés y las cinco recomendaciones, con su `message` en español y sus cifras sin redondear
- **Cuando** el usuario las ve
- **Entonces** ve la frase de la tabla para cada `code`, con las cifras de `data` redondeadas al peso (el porcentaje, al entero), sin calcular nada y sin ver el `message`.
- **Y** la de categoría usa el nombre traducido si es general (D11).
- **Y** si la categoría llega sin `systemKey`, la frase usa el `name` del backend.

### CA-RF47-61 — En español las recomendaciones no cambian

- **Dado** el dispositivo en español
- **Cuando** llegan las recomendaciones
- **Entonces** ve el `message` del backend tal cual (D12).

---

## Tarjetas

### CA-RF47-62 — Mis tarjetas

- **Dado** la lista en inglés
- **Cuando** carga, está vacía, falla o tiene tarjetas
- **Entonces** ve "My cards", "Yearly rate 29,21 %", "+ Add card", "Cash advance" y los estados en inglés.

### CA-RF47-63 — Editar tarjeta

- **Dado** la hoja de una tarjeta existente, en inglés
- **Cuando** el usuario la abre o la guarda con un error
- **Entonces** ve "Edit card", la nota sobre la tasa, "Fixed charges", "Delete card" y los avisos en inglés (incluido "This card no longer exists.").

### CA-RF47-64 — Eliminar tarjeta

- **Dado** el diálogo de eliminar tarjeta en inglés
- **Cuando** se abre o la eliminación falla (con compras o pagos, u otro error)
- **Entonces** título, detalle con el alias y errores están en inglés.

### CA-RF47-65 — Cargos fijos

- **Dado** la pantalla en inglés
- **Cuando** carga, está vacía, falla o tiene cargos activos e inactivos
- **Entonces** ve "Fixed charges", "ACTIVE THIS MONTH", "INACTIVE", "$ 45.000 a month", "+ Add fixed charge" y los estados en inglés.

### CA-RF47-66 — Crear, editar y eliminar un cargo fijo

- **Dado** la hoja de cargo fijo en inglés
- **Cuando** el usuario crea, edita o elimina, con datos inválidos o con fallos
- **Entonces** títulos, campos, ejemplo, "Active this month", botones, diálogo y avisos están en inglés.

### CA-RF47-67 — Detalle: cifras del mes

- **Dado** el detalle en inglés, en el mes actual y en otro mes
- **Cuando** llegan las cifras
- **Entonces** ve "You pay this month" o "You pay in October 2026", cuotas, cargos fijos, lo pagado, la diferencia, "Left to pay after this month" (o "after October 2026"), las notas y sus etiquetas accesibles en inglés.
- **Y** "Add payment", "Edit card", "View fixed charges" y el encabezado están en inglés.

### CA-RF47-68 — Detalle: cuotas y próximos meses

- **Dado** el detalle en inglés con compras a 1 y a varias cuotas y meses siguientes
- **Cuando** el usuario los ve
- **Entonces** ve "Installments this month" (o "Installments in October 2026"), "single payment", "installment 2 of 12" (visible "installment 2/12"), "Coming months" y cada fila en inglés.

### CA-RF47-69 — Detalle: descripciones que pone el sistema

- **Dado** el dispositivo en inglés y, entre las cuotas, un avance con `description` "Avance en efectivo" y una compra cuya `description` es el nombre de una categoría general ("Alimentación")
- **Cuando** el usuario las ve
- **Entonces** ve "Cash advance" y "Food"; cualquier otra descripción se ve tal cual.

Viene de D8 y D9 (primera entrega): solo se traduce la coincidencia exacta.

### CA-RF47-70 — Detalle: carga, vacío y error

- **Dado** el detalle en inglés
- **Cuando** carga, no hay pagos pendientes, falla o la tarjeta ya no existe
- **Entonces** ve el texto en inglés que corresponde.

### CA-RF47-71 — Pagos del mes y eliminar un pago

- **Dado** pagos registrados, en inglés
- **Cuando** el usuario los ve, abre el diálogo de eliminar o este falla
- **Entonces** ve "Your payments this month" (o "Your payments in October 2026"), la fecha y el método, "Delete", el diálogo y los errores en inglés; la descripción por defecto "Pago de tarjeta" se ve "Card payment" (D13).

### CA-RF47-72 — Nuevo pago y su confirmación

- **Dado** la hoja de pago en inglés
- **Cuando** el usuario guarda vacío, con fallo o con éxito
- **Entonces** campos, métodos, nota, botón, avisos, "All set!", la frase con el monto y la tarjeta, lo estimado, lo pagado y la diferencia están en inglés.

### CA-RF47-73 — Avance en efectivo: pasos y resumen

- **Dado** el avance en efectivo en inglés
- **Cuando** el usuario recorre los pasos
- **Entonces** ve el título "Cash advance", las dos preguntas propias, el aviso de dinero recibido y el resto de pasos en inglés.

### CA-RF47-74 — Avance en efectivo: confirmación y errores

- **Dado** el resumen del avance en inglés
- **Cuando** se guarda (a 1 o a 12 cuotas) o falla
- **Entonces** ve la confirmación completa o el aviso en inglés.

---

## Préstamos

### CA-RF47-75 — Mis préstamos

- **Dado** la lista en inglés
- **Cuando** carga, está vacía, falla o tiene deudas (con y sin interés, pagadas, con saldo a favor)
- **Entonces** ve "My loans", "Total you owe", el subtítulo de cada deuda ("No interest · 2 loans · Paid off"), los saldos accesibles, "+ Add loan" y las notas en inglés.

### CA-RF47-76 — Detalle de una deuda

- **Dado** el detalle en inglés
- **Cuando** el usuario lo ve, pendiente o pagada
- **Entonces** condiciones, resumen, "Add payment", historial, vacío, préstamos recibidos, botones de eliminar y sus etiquetas accesibles están en inglés.
- **Y** la carga, el error y "This loan no longer exists." también.

### CA-RF47-77 — Detalle: notas por defecto

- **Dado** un abono con `description` "Abono a deuda" y un préstamo con "Préstamo recibido"
- **Cuando** el usuario los ve en inglés
- **Entonces** ve "Debt payment" y "Loan received"; cualquier otra nota se ve tal cual (D13).

### CA-RF47-78 — Eliminar un abono o un préstamo

- **Dado** los diálogos del detalle, en inglés
- **Cuando** se abren (incluido el único préstamo de la deuda) o la eliminación falla
- **Entonces** título, detalle y errores están en inglés.

### CA-RF47-79 — Pagar una deuda

- **Dado** la hoja de abono en inglés
- **Cuando** el usuario guarda vacío, de más, con la deuda ya pagada o borrada, con otro fallo o con éxito
- **Entonces** hoja, avisos y confirmación (con lo que queda o "ya no debes nada") están en inglés.

### CA-RF47-80 — Registrar un préstamo: pasos

- **Dado** el registro en inglés
- **Cuando** el usuario recorre quién prestó y el interés (las tres opciones)
- **Entonces** título "Loan received", preguntas, "+ New lender", campos, ayudas, carga, error y botones están en inglés.

### CA-RF47-81 — Registrar un préstamo: resumen, confirmación y errores

- **Dado** el resumen en inglés, de una persona nueva o a la que ya se le debe
- **Cuando** se guarda o falla
- **Entonces** filas, condiciones, ejemplo de la nota, aviso, confirmación y errores están en inglés.

---

## Mis categorías

### CA-RF47-82 — Lista de categorías

- **Dado** la pantalla en inglés
- **Cuando** carga, falla, no hay propias o hay propias y generales
- **Entonces** ve "My categories", "Expenses" e "Income", "YOUR CATEGORIES", "GENERAL", "0 transactions" o "1 transaction", el botón de nueva categoría según el tipo y la nota; las generales se ven traducidas por `systemKey` y las propias tal cual.

### CA-RF47-83 — Editar y eliminar una categoría

- **Dado** la hoja de una categoría propia, en inglés
- **Cuando** el usuario guarda, elimina (con 0, 1 o varios movimientos) o algo falla
- **Entonces** hoja, diálogo y avisos están en inglés; el destino se nombra "Other expenses" u "Other income" y el nombre propio no se traduce.

---

## Perfil

### CA-RF47-84 — Pantalla de perfil

- **Dado** el perfil en inglés
- **Cuando** carga, falla o llega
- **Entonces** título, foto accesible, inicio de sesión, "Sign out", zona de peligro y errores están en inglés; el nombre y el correo no cambian.

### CA-RF47-85 — Diálogo de eliminar la cuenta

- **Dado** el diálogo en inglés
- **Cuando** se abre o la eliminación falla
- **Entonces** título, explicación, campo, botones, ayuda y error están en inglés.
- **Y** si la eliminación falla por falta de conexión, ve el mensaje de red en los dos idiomas: "We can't reach the server. Check your internet connection and try again." o "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." Con otro fallo, el texto general de la eliminación, como hoy.

Por D14, es un cambio en español: hoy, sin conexión, se ve "No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos."

### CA-RF47-86 — Palabra de confirmación

- **Dado** el diálogo en inglés
- **Cuando** el usuario escribe "DELETE"
- **Entonces** se habilita "Delete account"; con "delete", "DELETE " o "ELIMINAR" sigue deshabilitado.
- **Y** en español sigue siendo "ELIMINAR" (D10).

---

## Decisiones tomadas (aprobadas por el desarrollador el 2026-12-16)

- **D10 — palabra de confirmación:** "DELETE" en inglés y "ELIMINAR" en español, para que la persona escriba una palabra de su idioma que además dice lo que va a pasar (CA-RF47-86).
- **D11 — categorías generales en reportes y recomendaciones:** el backend agrega `systemKey` (`string | null`) a cada categoría de `GET /reports/categories`, `GET /reports/comparison` y al `data` de `CATEGORY_SPIKE` (cambio aditivo del contrato). Es la misma regla de CA-RF47-10 a 12; mientras no lo mande, se ve el `name` tal cual (CA-RF47-49, 51 y 60).
- **D12 — recomendaciones en español:** se sigue mostrando el `message` del backend; solo en inglés se arma en el front desde `code` y `data` (CA-RF47-61). Se aparta del texto de ADR-0018, que hay que precisar.
- **D13 — notas por defecto en pagos y préstamos:** "Pago de tarjeta", "Préstamo recibido" y "Abono a deuda" se traducen con la regla de D9, solo por coincidencia exacta (CA-RF47-71 y 77).
- **D14 — eliminar la cuenta sin conexión:** se muestra el mensaje de red en los dos idiomas; el español cambia en ese caso (CA-RF47-85).

---

## Textos (español → inglés)

`{…}` es un dato variable. Cada frase se escribe completa en cada idioma. Los textos que ya están en la primera entrega (Atrás, Volver, Siguiente, Guardar, Cancelar, Eliminar, Cerrar, Reintentar, Ingreso, Egreso, métodos de pago, Hoy, Ayer, error de conexión, Meta de ahorro, Reportes, Préstamos, Mis categorías, cuotas, filas del resumen, confirmación "¡Listo!" y categorías generales) se reutilizan y no se repiten.

### Reportes

| Español | Inglés |
|---|---|
| Mes / Rango | Month / Range |
| Elige las dos fechas para ver tu reporte. | Choose both dates to see your report. |
| La fecha Desde no puede ser posterior a la fecha Hasta. | The From date can't be after the To date. |
| Ingresos vs egresos | Income vs expenses |
| Ingresos / Egresos | Income / Expenses |
| Cargando ingresos y egresos | Loading income and expenses |
| No hay movimientos en este periodo. | No transactions in this period. |
| Ingresos de {monto} y egresos de {monto} | Income of {amount} and expenses of {amount} |
| No pudimos cargar tus ingresos y egresos. Inténtalo de nuevo en unos minutos. | We couldn't load your income and expenses. Please try again in a few minutes. |
| Egresos por categoría | Expenses by category |
| Toca una categoría para ver sus movimientos (hoy no se ve en la app) | Tap a category to see its transactions |
| Cargando egresos por categoría | Loading expenses by category |
| No hay egresos en este periodo. | No expenses in this period. |
| No pudimos cargar tus egresos por categoría. Inténtalo de nuevo en unos minutos. | We couldn't load your expenses by category. Please try again in a few minutes. |
| Evolución del balance | Balance trend |
| Últimos 6 meses hasta {mes} | Last 6 months up to {month} |
| Cargando evolución del balance | Loading balance trend |
| No hay movimientos en estos meses. | No transactions in these months. |
| Evolución del balance de {mes} a {mes} | Balance trend from {month} to {month} |
| {mes} de {año} (al cruzar de año) | {month} {year} |
| No pudimos cargar la evolución de tu balance. Inténtalo de nuevo en unos minutos. | We couldn't load your balance trend. Please try again in a few minutes. |
| Comparar meses | Compare months |
| Tipo de comparación | Comparison type |
| Balance / Ingresos y egresos / Por categoría | Balance / Income and expenses / By category |
| Cargando comparación de meses | Loading month comparison |
| {mes}, balance {monto} | {month}, balance {amount} |
| {mes}, ingresos {monto}, egresos {monto} | {month}, income {amount}, expenses {amount} |
| {mes}, total {monto} | {month}, total {amount} |
| Sin gastos este mes. | No expenses this month. |
| No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos. | We couldn't load the month comparison. Please try again in a few minutes. |

### Meta de ahorro: avance y meta

| Español | Inglés |
|---|---|
| Cargando tu meta de ahorro | Loading your savings goal |
| No pudimos cargar tu meta de ahorro. Inténtalo de nuevo en unos minutos. | We couldn't load your savings goal. Please try again in a few minutes. |
| Cargando tu progreso de ahorro | Loading your savings progress |
| Reintentar progreso de ahorro | Try loading savings progress again |
| No pudimos cargar tu progreso de ahorro. Inténtalo de nuevo en unos minutos. | We couldn't load your savings progress. Please try again in a few minutes. |
| Ahorro de este mes | This month's savings |
| Avance de tu meta de ahorro | Savings goal progress |
| Te faltan {monto} para tu meta | You need {amount} more to reach your goal |
| ¡Cumpliste tu meta de este mes! | You reached this month's goal! |
| Ahorraste {monto} más de lo que querías. | You saved {amount} more than you planned. |
| Todavía no fijaste tu meta de este mes. Hazlo más abajo y verás tu avance aquí. | You haven't set this month's goal yet. Set it below to see your progress here. |
| Todavía no hay ingresos este mes para medir tu meta. Cuando registres uno, verás tu avance. | There's no income this month to measure your goal yet. Add one to see your progress. |
| Monto / Porcentaje | Amount / Percentage |
| Es lo que quieres que te quede cada mes después de restar tus egresos a tus ingresos. | It's what you want to have left each month after subtracting your expenses from your income. |
| Es la parte de tus ingresos que quieres que te quede cada mes, después de restar tus egresos. | It's the share of your income you want to have left each month, after subtracting your expenses. |
| Meta mensual | Monthly goal |
| Porcentaje de tus ingresos | Percentage of your income |
| % de tus ingresos | % of your income |
| Esta meta es para {mes} de {año}. Cada mes puedes fijar la tuya. | This goal is for {month} {year}. You can set a new one every month. |
| Guardar meta | Save goal |
| Quitar meta | Remove goal |
| Escribe un monto mayor que cero. | Enter an amount greater than zero. |
| Escribe un porcentaje mayor que 0. | Enter a percentage greater than 0. |
| El porcentaje no puede pasar de 100. | The percentage can't be more than 100. |
| Meta guardada. / Meta quitada. | Goal saved. / Goal removed. |
| Ya tienes una meta para este mes. Te mostramos la que está guardada. | You already have a goal for this month. Here's the saved one. |
| Esta meta ya no existe. Vuelve a guardarla para crearla de nuevo. | This goal no longer exists. Save it again to create it. |
| Tu meta todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your goal is still being saved. Wait a few seconds and try again. |
| No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo. | We couldn't save your goal. Check the value and try again. |
| ¿Quitar tu meta de ahorro? | Remove your savings goal? |
| Se quitará la meta de {mes} de {año}. Esta acción no se puede deshacer. | The goal for {month} {year} will be removed. This can't be undone. |
| Quitar | Remove |
| Ya anotaste ahorro en este mes, así que la meta no se puede quitar. Borra primero lo anotado. | You already recorded savings this month, so the goal can't be removed. Delete what you recorded first. |
| No pudimos quitar tu meta. Inténtalo de nuevo en unos minutos. | We couldn't remove your goal. Please try again in a few minutes. |

### Meta de ahorro: ahorro anotado

| Español | Inglés |
|---|---|
| Ahorro que has anotado | Savings you've recorded |
| Cargando tu ahorro anotado | Loading your recorded savings |
| Reintentar ahorro anotado | Try loading recorded savings again |
| No pudimos cargar tu ahorro anotado. Inténtalo de nuevo en unos minutos. | We couldn't load your recorded savings. Please try again in a few minutes. |
| Todavía no hay meses con meta. Cuando fijes tu meta, podrás anotar aquí cuánto ahorraste. | No months with a goal yet. Once you set your goal, you can record here how much you saved. |
| Total anotado / Total anotado, {monto} | Total recorded / Total recorded, {amount} |
| Sin anotar | Not recorded |
| Anotaste {monto} | You recorded {amount} |
| Llevas {monto} | So far {amount} |
| Anotar / Cambiar | Record / Change |
| {mes}, sin anotar, llevas {monto} (lector de pantalla) | {month}, not recorded, so far {amount} |
| {mes}, anotaste {monto}, llevas {monto} (lector de pantalla) | {month}, you recorded {amount}, so far {amount} |
| Anotar el ahorro de {mes} / Cambiar el ahorro de {mes} | Record savings for {month} / Change savings for {month} |
| Ahorro de {mes} | Savings for {month} |
| ¿Cuánto pudiste ahorrar? | How much did you manage to save? |
| Es lo que de verdad lograste guardar ese mes. Lo escribes tú. | It's what you actually managed to put aside that month. You enter it. |
| Guardar ahorro | Record savings |
| Escribe cuánto ahorraste. | Enter how much you saved. |
| Ese mes ya no tiene meta, así que no se puede anotar el ahorro. | That month no longer has a goal, so savings can't be recorded. |
| No pudimos guardar tu ahorro. Inténtalo de nuevo en unos minutos. | We couldn't record your savings. Please try again in a few minutes. |
| Borrar lo anotado | Delete what you recorded |
| ¿Borrar lo anotado? | Delete what you recorded? |
| Se borrará el ahorro anotado de {mes}. La meta de ese mes no cambia. | The savings recorded for {month} will be deleted. That month's goal stays the same. |
| No pudimos borrar lo anotado. Inténtalo de nuevo en unos minutos. | We couldn't delete what you recorded. Please try again in a few minutes. |

### Recomendaciones

| Español | Inglés |
|---|---|
| Recomendaciones para tu ahorro | Recommendations for your savings |
| Cargando tus recomendaciones | Loading your recommendations |
| Reintentar recomendaciones | Try loading recommendations again |
| No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos. | We couldn't load your recommendations. Please try again in a few minutes. |

En español se ve el `message` del backend; en inglés, según `code`:

| `code` | Datos usados | Inglés |
|---|---|---|
| NO_GOAL | — | You haven't set a savings goal for this month. Set one to know how much you can spend without touching your savings. |
| EXPENSES_EXCEED_INCOME | `excess` | This month your expenses are $ {excess} higher than your own income. |
| GOAL_AT_RISK | `missing` | Your savings goal is at risk: you're $ {missing} short. |
| CATEGORY_SPIKE | `name`, `increase`, `increasePercentage` | Your {name} spending went up $ {increase} ({percentage} %) compared with last month. |
| GOAL_MET | `goalAmount` | You've already covered your $ {goalAmount} savings goal. |

### Tarjetas, edición y cargos fijos

| Español | Inglés |
|---|---|
| Mis tarjetas | My cards |
| Todavía no tienes tarjetas. Agrega la primera para empezar. | You don't have any cards yet. Add your first one to get started. |
| Avance en efectivo | Cash advance |
| Editar tarjeta | Edit card |
| Cargos fijos / Eliminar tarjeta | Fixed charges / Delete card |
| Si cambias la tasa, aplica solo a las compras nuevas. Las anteriores conservan la que tenían. | If you change the rate, it only applies to new purchases. Earlier ones keep the rate they had. |
| Esta tarjeta ya no existe. | This card no longer exists. |
| ¿Eliminar esta tarjeta? | Delete this card? |
| {alias}. Se eliminarán también sus cargos fijos. Esta acción no se puede deshacer. | {nickname}. Its fixed charges will be deleted too. This can't be undone. |
| Esta tarjeta ya tiene compras o pagos registrados y no se puede eliminar. | This card already has purchases or payments and can't be deleted. |
| No pudimos eliminar tu tarjeta. Inténtalo de nuevo en unos minutos. | We couldn't delete your card. Please try again in a few minutes. |
| Cargando tus cargos fijos | Loading your fixed charges |
| Esta tarjeta no tiene cargos fijos. Agrega los que te cobran cada mes, como una suscripción. | This card has no fixed charges. Add the ones you're billed every month, like a subscription. |
| ACTIVOS ESTE MES / INACTIVOS | ACTIVE THIS MONTH / INACTIVE |
| $ {valor} al mes | $ {value} a month |
| + Agregar cargo fijo | + Add fixed charge |
| Nuevo cargo fijo / Editar cargo fijo | New fixed charge / Edit fixed charge |
| Descripción | Description |
| Ej: Netflix | E.g. Netflix |
| Valor al mes | Amount per month |
| Activo este mes | Active this month |
| Guardar cargo fijo / Eliminar cargo fijo | Save fixed charge / Delete fixed charge |
| Escribe una descripción para el cargo. | Enter a description for the charge. |
| La descripción no puede tener más de 100 caracteres. | The description can't be longer than 100 characters. |
| Escribe un valor mayor que cero. | Enter an amount greater than zero. |
| Tu cargo fijo todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your fixed charge is still being saved. Wait a few seconds and try again. |
| Este cargo fijo ya no existe. | This fixed charge no longer exists. |
| No pudimos guardar el cargo fijo. Revisa los datos e inténtalo de nuevo. | We couldn't save the fixed charge. Check the details and try again. |
| No pudimos cargar los cargos fijos. Inténtalo de nuevo en unos minutos. | We couldn't load the fixed charges. Please try again in a few minutes. |
| ¿Eliminar este cargo fijo? | Delete this fixed charge? |
| {descripción} · $ {valor} al mes. Esta acción no se puede deshacer. | {description} · $ {value} a month. This can't be undone. |
| No pudimos eliminar el cargo fijo. Inténtalo de nuevo en unos minutos. | We couldn't delete the fixed charge. Please try again in a few minutes. |

### Detalle de tarjeta

| Español | Inglés |
|---|---|
| Tarjeta (encabezado sin nombre) | Card |
| Registrar un pago | Add payment |
| Ver cargos fijos | View fixed charges |
| Cargando tu tarjeta | Loading your card |
| No pudimos cargar tu tarjeta. Inténtalo de nuevo en unos minutos. | We couldn't load your card. Please try again in a few minutes. |
| Este mes pagas / Pagas en {mes} | You pay this month / You pay in {month} |
| Cuotas $ {monto} | Installments $ {amount} |
| Cargos fijos $ {monto} | Fixed charges $ {amount} |
| Este mes has pagado / Has pagado en {mes} | Paid this month / Paid in {month} |
| Te falta pagar $ {monto} | You still owe $ {amount} |
| Pagaste de más $ {monto} | You paid $ {amount} extra |
| Pagaste justo lo estimado | You paid exactly the estimate |
| Te queda por pagar después de este mes / después de {mes} | Left to pay after this month / Left to pay after {month} |
| Suma las cuotas que faltan, con sus intereses. No incluye los cargos fijos. | Adds up the remaining installments, with interest. Fixed charges aren't included. |
| No tienes pagos pendientes con esta tarjeta. Cuando registres compras a cuotas o cargos fijos, los verás aquí. | You have nothing left to pay on this card. Installment purchases and fixed charges you add will show up here. |
| Cuotas de este mes / Cuotas de {mes} | Installments this month / Installments in {month} |
| pago único | single payment |
| cuota {n} de {total} (lector de pantalla) | installment {n} of {total} |
| cuota {n}/{total} | installment {n}/{total} |
| Próximos meses | Coming months |
| Cuotas $ {monto} · Cargos fijos $ {monto} | Installments $ {amount} · Fixed charges $ {amount} |
| Avance en efectivo (descripción por defecto) | Cash advance |

### Pagos de la tarjeta

| Español | Inglés |
|---|---|
| Tus pagos de este mes / Tus pagos de {mes} | Your payments this month / Your payments in {month} |
| Eliminar el pago de $ {monto}, {fecha} | Delete the $ {amount} payment, {date} |
| ¿Eliminar este pago? | Delete this payment? |
| {nota} · $ {monto} · {fecha}. Esta acción no se puede deshacer. | {note} · $ {amount} · {date}. This can't be undone. |
| No pudimos eliminar el pago. Inténtalo de nuevo en unos minutos. | We couldn't delete the payment. Please try again in a few minutes. |
| Pago de tarjeta (descripción por defecto) | Card payment |
| Nuevo pago | New payment |
| Valor del pago | Payment amount |
| Fecha del pago | Payment date |
| Cómo pagaste | How you paid |
| Nota (opcional) / Nota | Note (optional) / Note |
| Guardar pago | Save payment |
| Tu pago todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your payment is still being saved. Wait a few seconds and try again. |
| No pudimos guardar tu pago. Revisa los datos e inténtalo de nuevo. | We couldn't save your payment. Check the details and try again. |
| Registramos tu pago de $ {monto} a {tarjeta}. | We recorded your $ {amount} payment to {card}. |
| Estimado de {mes}: $ {monto} | Estimate for {month}: $ {amount} |
| Pagado en {mes}: $ {monto} | Paid in {month}: $ {amount} |

### Avance en efectivo

| Español | Inglés |
|---|---|
| ¿Cuánto dinero necesitas? | How much money do you need? |
| ¿Con cuál tarjeta necesitas el avance? | Which card do you need the advance from? |
| Este dinero entra como dinero recibido: no cuenta como ingreso propio. | This counts as money received, not as your own income. |
| Registramos tu avance de $ {monto} con {tarjeta}, en 1 cuota de $ {cuota}. | We recorded your $ {amount} cash advance with {card}, paid in 1 installment of $ {installment}. |
| Registramos tu avance de $ {monto} con {tarjeta}, a {n} cuotas de $ {cuota}. | We recorded your $ {amount} cash advance with {card}, split into {n} installments of $ {installment}. |
| Tu avance todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your cash advance is still being saved. Wait a few seconds and try again. |
| No pudimos guardar tu avance. Revisa los datos e inténtalo de nuevo. | We couldn't save your cash advance. Check the details and try again. |

### Préstamos: lista y detalle

| Español | Inglés |
|---|---|
| Mis préstamos | My loans |
| Cargando tus préstamos | Loading your loans |
| No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos. | We couldn't load your loans. Please try again in a few minutes. |
| Debes en total / Debes en total, $ {monto} | Total you owe / Total you owe, $ {amount} |
| Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero. | You don't have any loans yet. Add your first one when someone lends you money. |
| Sin interés | No interest |
| Interés: {tasa} % al mes | Interest: {rate} % per month |
| Interés total: $ {monto} | Total interest: $ {amount} |
| 1 préstamo / {n} préstamos | 1 loan / {n} loans |
| Pagada | Paid off |
| A tu favor $ {monto} | In your favor $ {amount} |
| Saldo $ {monto} / Saldo a tu favor $ {monto} (lector de pantalla) | Left to pay $ {amount} / Balance in your favor $ {amount} |
| + Registrar préstamo | + Add loan |
| El dinero que te prestan cuenta como dinero recibido, no como ingreso propio. | Money lent to you counts as money received, not as your own income. |
| Préstamo (encabezado sin nombre) | Loan |
| Cargando el préstamo | Loading the loan |
| Este préstamo ya no existe. | This loan no longer exists. |
| Saldo pendiente / Saldo a tu favor | Left to pay / Balance in your favor |
| Prestado / Intereses / Abonado | Borrowed / Interest / Paid |
| Registrar abono | Add payment |
| Esta deuda ya está pagada: no necesita más abonos. | This debt is already paid off: it doesn't need more payments. |
| HISTORIAL DE ABONOS | PAYMENT HISTORY |
| Todavía no has registrado abonos. | You haven't added any payments yet. |
| LO QUE TE HAN PRESTADO | WHAT YOU'VE BORROWED |
| Eliminar el abono de $ {monto}, {fecha} | Delete the $ {amount} payment, {date} |
| Eliminar el préstamo de $ {monto}, {fecha} | Delete the $ {amount} loan, {date} |
| Préstamo recibido / Abono a deuda (notas por defecto) | Loan received / Debt payment |
| ¿Eliminar este abono? | Delete this payment? |
| Se quitará el abono de $ {monto} ({fecha}) y su movimiento. El saldo de la deuda volverá a subir. Esta acción no se puede deshacer. | The $ {amount} payment ({date}) and its transaction will be removed. What you owe will go back up. This can't be undone. |
| Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta. Salda o elimina primero la otra. | You already have another open debt with this person, so this one can't be reopened. Pay off or delete the other one first. |
| No pudimos eliminar el abono. Inténtalo de nuevo en unos minutos. | We couldn't delete the payment. Please try again in a few minutes. |
| ¿Eliminar este préstamo? | Delete this loan? |
| Se quitará el préstamo de $ {monto} ({fecha}) y su movimiento. Esta acción no se puede deshacer. | The $ {amount} loan ({date}) and its transaction will be removed. This can't be undone. |
| Se quitará el préstamo de $ {monto} ({fecha}) y su movimiento. Esta acción no se puede deshacer. Es el único, así que {persona} saldrá de tus préstamos. | The $ {amount} loan ({date}) and its transaction will be removed. This can't be undone. It's the only one, so {person} will be removed from your loans. |
| Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos. Elimina primero sus abonos. | This debt already has payments, so none of its loans can be deleted. Delete its payments first. |
| No pudimos eliminar el préstamo. Inténtalo de nuevo en unos minutos. | We couldn't delete the loan. Please try again in a few minutes. |

### Préstamos: abono y registro

| Español | Inglés |
|---|---|
| Pago de deuda | Debt payment |
| {persona} · Saldo $ {monto} | {person} · Left to pay $ {amount} |
| Monto del abono | Payment amount |
| Fecha | Date |
| Guardar abono | Save payment |
| Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor. | That payment is more than you owe. Check the amount and try a smaller one. |
| Tu abono todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your payment is still being saved. Wait a few seconds and try again. |
| No pudimos guardar tu abono. Revisa los datos e inténtalo de nuevo. | We couldn't save your payment. Check the details and try again. |
| Registramos tu abono de $ {monto} a {persona}. | We recorded your $ {amount} payment to {person}. |
| Ya no le debes nada a {persona}. | You no longer owe {person} anything. |
| Todavía le debes $ {monto}. | You still owe $ {amount}. |
| Préstamo recibido (título del registro) | Loan received |
| ¿Cuánto te prestaron? | How much did you borrow? |
| ¿Quién te prestó? | Who lent you the money? |
| + Nuevo prestamista | + New lender |
| ¿Cómo se llama? | What's their name? |
| ¿Tiene interés? | Is there interest? |
| Sin interés / Cada mes / Valor fijo | No interest / Monthly / Fixed amount |
| Porcentaje de interés al mes | Monthly interest percentage |
| Ej: 2 es 2 % al mes | E.g. 2 means 2 % per month |
| Es el interés total, no por mes | It's the total interest, not per month |
| Te prestó | Lent by |
| Condiciones | Terms |
| Ej: para el arriendo | E.g. for the rent |
| Registramos que {persona} te prestó $ {monto}. | We recorded that {person} lent you $ {amount}. |
| Sumamos $ {monto} a lo que ya le debes a {persona}. | We added $ {amount} to what you already owe {person}. |
| Tu préstamo todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your loan is still being saved. Wait a few seconds and try again. |
| Ya le debes a esta persona con otro interés. Vuelve atrás y elígela en la lista para conservarlo. | You already owe this person with different interest. Go back and pick them from the list to keep it. |
| Se estaba guardando otro préstamo de esta persona. Inténtalo de nuevo. | Another loan from this person was being saved. Please try again. |
| No pudimos guardar tu préstamo. Revisa los datos e inténtalo de nuevo. | We couldn't save your loan. Check the details and try again. |

### Mis categorías

| Español | Inglés |
|---|---|
| Egresos / Ingresos (pestañas) | Expenses / Income |
| Cargando tus categorías | Loading your categories |
| TUS CATEGORÍAS / GENERALES | YOUR CATEGORIES / GENERAL |
| Todavía no tienes categorías propias. | You don't have your own categories yet. |
| 1 movimiento / {n} movimientos | 1 transaction / {n} transactions |
| + Nueva categoría de egreso / de ingreso | + New expense category / + New income category |
| Las categorías generales son de Aequo y no se pueden editar. | General categories come from Aequo and can't be edited. |
| Editar categoría / Eliminar categoría | Edit category / Delete category |
| Esta categoría ya no existe. | This category no longer exists. |
| ¿Eliminar "{nombre}"? | Delete "{name}"? |
| Lo que hayas anotado con esta categoría no se borra: pasará a la categoría "Otros egresos". | Anything you added under this category isn't deleted: it will move to "Other expenses". |
| Su movimiento no se borra: pasará a la categoría "Otros egresos". | Its transaction isn't deleted: it will move to "Other expenses". |
| Sus {n} movimientos no se borran: pasarán a la categoría "Otros egresos". | Its {n} transactions aren't deleted: they will move to "Other expenses". |
| (las tres, en categorías de ingreso) "Otros ingresos" | "Other income" |
| No pudimos eliminar la categoría. Inténtalo de nuevo en unos minutos. | We couldn't delete the category. Please try again in a few minutes. |

### Perfil

| Español | Inglés |
|---|---|
| Perfil | Profile |
| Cargando tu perfil | Loading your profile |
| Tu foto de perfil | Your profile photo |
| No pudimos cargar tu perfil. Inténtalo de nuevo en unos minutos. | We couldn't load your profile. Please try again in a few minutes. |
| Inicio de sesión | Sign-in |
| Tu nombre y foto vienen de tu cuenta de Google. | Your name and photo come from your Google account. |
| Cerrar sesión | Sign out |
| Zona de peligro | Danger zone |
| Eliminar tu cuenta borra para siempre todos tus movimientos, tarjetas, préstamos, presupuesto, categorías y metas. | Deleting your account permanently erases all your transactions, cards, loans, budget, categories and goals. |
| Eliminar mi cuenta | Delete my account |
| ¿Eliminar tu cuenta? | Delete your account? |
| Se borrarán para siempre tus movimientos, tarjetas, préstamos, presupuesto, categorías personalizadas y tu meta de ahorro. Esta acción no se puede deshacer. | Your transactions, cards, loans, budget, custom categories and savings goal will be permanently erased. This can't be undone. |
| Escribe ELIMINAR para confirmar | Type DELETE to confirm |
| ELIMINAR | DELETE |
| Eliminar cuenta | Delete account |
| El botón se habilita al escribir la palabra exacta. | The button turns on when you type the exact word. |
| No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos. | We couldn't delete your account. Please try again in a few minutes. |
