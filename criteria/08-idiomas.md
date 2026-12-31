# Criterios de aceptación — Interfaz en español e inglés (issue #78, primera entrega)

Estado: Aprobado (2026-12-10)

Fuente: RF-47 (número propuesto), ADR-0018 y las decisiones del desarrollador del 2026-12-10. Los textos en español son los que hoy muestra la app y no cambian (única salvedad: CA-RF47-39). Los textos en inglés son los de la tabla del final y se aprueban junto con estos criterios.

## Alcance

**Entra:** detección del idioma, diccionario, fechas y meses, errores comunes, pantalla no encontrada, inicio de sesión (con la sesión de prueba), inicio, registro de ingreso y egreso completo (incluida la categoría nueva desde el selector, la compra con tarjeta y la tarjeta nueva desde ese paso) y movimientos (lista, filtros, edición y eliminación), con los componentes compartidos que usan y sus etiquetas de accesibilidad.

**Fuera (segunda entrega):** reportes, meta de ahorro y recomendaciones, tarjetas (lista, detalle, edición, eliminación, cargos fijos, pagos, avance en efectivo), préstamos (incluido su registro), Mis categorías y perfil (incluida la palabra de confirmación `ELIMINAR`). Las pantallas de esta entrega no tienen palabra de confirmación.

Entre las dos entregas, con el dispositivo en inglés, las pantallas de la segunda entrega pueden verse mezcladas (por los componentes compartidos). No se prueba ni se corrige hasta esa entrega.

## Cómo se fija el idioma en las pruebas

- La app lee el idioma con `getLocales()` de `expo-localization`, y usa `languageCode` del primer elemento.
- El simulacro que `jest-expo` trae por defecto devuelve **`en-US`**. Por eso la suite necesita un archivo de preparación (`__tests__/setup/idioma.ts`, lo escribe el tester) que fije `es-CO`, registrado en `setupFiles` de `jest.config.js` (lo agrega el implementer).
- Cada archivo de pruebas de pantallas en inglés simula `expo-localization` con `en-US` al inicio del archivo, con un idioma fijo para todo el archivo.
- La elección del idioma (CA-RF47-01 a 03) se prueba en un solo archivo, con una tabla de casos sobre `deviceLanguage()` de `lib/utils/language.ts`: no recibe nada, llama a `getLocales()` cada vez y devuelve `'es'` o `'en'`. El simulacro de ese archivo cambia la lista de idiomas en cada caso.
- Ninguna prueba existente cambia.

---

## Base

### CA-RF47-01 — Con el dispositivo en inglés, la app está en inglés

- **Dado** un dispositivo cuyo primer idioma es inglés
- **Cuando** el usuario abre la app
- **Entonces** ve los textos en inglés de la tabla, también en las etiquetas de accesibilidad.

Se prueba: `deviceLanguage()` devuelve `'en'` con `en-US`, `en-GB` y `en-CO`; los textos en pantalla, con los archivos de pruebas en inglés (`en-US`).

### CA-RF47-02 — Con el dispositivo en español, la app está en español

- **Dado** un dispositivo cuyo primer idioma es español
- **Cuando** el usuario abre la app
- **Entonces** ve los mismos textos en español de hoy.

Se prueba: `deviceLanguage()` devuelve `'es'` con `es-CO`, `es-ES` y `es-US`; los textos en pantalla, con la suite existente (`es-CO`).

### CA-RF47-03 — Cualquier otro idioma usa español

- **Dado** un dispositivo cuyo primer idioma no es inglés ni español, o que no informa ninguno
- **Cuando** el usuario abre la app
- **Entonces** la ve en español.

Se prueba: `deviceLanguage()` devuelve `'es'` con `fr-FR`, `pt-BR`, la lista `fr-FR` y `en-US` (en ese orden), `languageCode` `null`, `languageCode` vacío y una lista vacía.

> Decisión (D1, 2026-12-10): solo cuenta el idioma principal, sin mirar la región ni los idiomas secundarios; es lo que dice "cualquier otro idioma usa español".

### CA-RF47-04 — No hay selector y el idioma se decide al abrir la app

- **Dado** la app abierta
- **Cuando** el usuario recorre las pantallas
- **Entonces** no encuentra ninguna opción para cambiar el idioma.

> Decisión (D2, 2026-12-10): si cambia el idioma del dispositivo con la app abierta, se aplica la próxima vez que se abra (o al recargar en web); iOS ya reinicia la app y evita repintar todo en caliente.

### CA-RF47-05 — No puede faltar un texto en inglés

- **Dado** el diccionario propio (sin `i18next`)
- **Cuando** se agrega o queda un texto en español sin su par en inglés
- **Entonces** `npx tsc --noEmit` falla.

Se verifica con `tsc` en el CI y en la revisión del diff, no con Jest. Que cada frase en inglés lleve sus datos variables lo cubren las pruebas en inglés.

### CA-RF47-06 — La suite existente sigue en español sin cambios

- **Dado** las pruebas actuales con el dispositivo fijado en español
- **Cuando** se corre la suite completa
- **Entonces** todas pasan sin haber cambiado lo que esperan.

### CA-RF47-07 — El documento web declara su idioma

- **Dado** la versión web (existe `document`)
- **Cuando** la app carga con el primer idioma en inglés
- **Entonces** `document.documentElement.lang` es `en`; en español o en otro idioma es `es`.
- **Y** donde no hay `document` (Android e iOS) la app carga igual.

Se prueba en el entorno normal de `jest-expo`, sin entorno web: la prueba pone un `document` simulado antes de montar la app. Por eso la app decide por la existencia de `document`, no por `Platform.OS`. (El entorno `jsdom` por archivo no sirve: falla al cargar `expo-router`.)

Este criterio no toca el título de la pestaña. El único título que se traduce es el de la pantalla no encontrada (CA-RF47-08).

### CA-RF47-08 — Pantalla no encontrada

- **Dado** el dispositivo en inglés
- **Cuando** el usuario llega a una dirección que no existe
- **Entonces** ve el mensaje y el enlace en inglés, y el título de esa pantalla (el `title` de `+not-found`) es "Screen not found".

### CA-RF47-09 — Los montos y los datos del usuario no se traducen

- **Dado** el dispositivo en inglés
- **Cuando** el usuario ve montos, su nombre, nombres de tarjetas, notas y categorías propias
- **Entonces** los montos se ven igual que en español (`$ 1.200.000`, `+ $ 3.400.000`, `− $ 45.000`) y lo que escribió el usuario se muestra tal cual.
- **Y** el campo de monto acepta y muestra lo mismo que en español.

> Decisión (D3, 2026-12-10): los porcentajes (la tasa de la tarjeta) conservan la coma decimal también en inglés (`29,21 %`), por coherencia con los montos.

---

## Categorías generales

### CA-RF47-10 — Las categorías generales se traducen por `systemKey`

- **Dado** el dispositivo en inglés y categorías generales con su `systemKey` y su nombre en español
- **Cuando** el usuario las ve en el selector, el resumen, la confirmación, la lista de movimientos, la hoja de edición o el diálogo de eliminar
- **Entonces** ve `Food`, `Transport`, `Home`, `Health`, `Other expenses`, `Other income` o `Salary`.
- **Y** en español ve el nombre que manda el backend, como hoy.

> Decisión (D4, 2026-12-10): en inglés se conserva el orden del backend (no se reordena alfabéticamente).

### CA-RF47-11 — Las categorías propias se muestran como se escribieron

- **Dado** el dispositivo en inglés y una categoría con `systemKey: null` llamada "Alimentación" o "Mascotas"
- **Cuando** el usuario la ve
- **Entonces** ve exactamente ese nombre.

> Decisión (D5, 2026-12-10): en inglés se puede crear una categoría propia "Food" y quedará junto a la general "Food" (la propia lleva la marca "Personal"). Se acepta; el frontend no valida nombres repetidos.

### CA-RF47-12 — Una clave desconocida muestra el nombre del backend

- **Dado** una categoría con un `systemKey` que la app no conoce
- **Cuando** el usuario la ve en inglés
- **Entonces** ve su `name`.

### CA-RF47-13 — La búsqueda usa el nombre que se ve

- **Dado** el selector de categorías en inglés
- **Cuando** el usuario escribe "foo"
- **Entonces** aparece "Food"; si no hay coincidencias, ve "We couldn't find categories with that name."

---

## Fechas y meses

### CA-RF47-14 — Fecha larga

- **Dado** el dispositivo en inglés
- **Cuando** el usuario ve la fecha elegida en el paso de fecha o recorre los días del calendario con el lector de pantalla
- **Entonces** lee "Thursday, September 17, 2026".

> Decisión (D6, 2026-12-10): formato de fecha en inglés: mes antes del día y con el mes en letras (estilo estadounidense), para cualquier región; en los campos que hoy muestran `dd/mm/aaaa`, "Sep 17, 2026" en vez de números, así no hay confusión entre `dd/mm` y `mm/dd`.

### CA-RF47-15 — Calendario y selector de mes

- **Dado** el dispositivo en inglés
- **Cuando** el usuario abre un calendario o el selector del mes del primer pago
- **Entonces** el encabezado dice "September 2026", los días son `Mo Tu We Th Fr Sa Su` y las flechas se anuncian "Previous month" y "Next month".

> Decisión (D7, 2026-12-10): la semana empieza en lunes también en inglés, igual que en español (un solo calendario).

### CA-RF47-16 — Fecha en el resumen del registro

- **Dado** el resumen en inglés
- **Cuando** la fecha es hoy, ayer u otra
- **Entonces** ve "Today", "Yesterday" o "September 14, 2026".

### CA-RF47-17 — Encabezados de día en movimientos

- **Dado** movimientos de hoy, ayer y un día anterior
- **Cuando** el usuario abre la lista en inglés
- **Entonces** ve "TODAY · THURSDAY, SEP 17", "YESTERDAY · WEDNESDAY, SEP 16" y "MONDAY, SEP 14".

### CA-RF47-18 — Fechas de los filtros y de la edición

- **Dado** el dispositivo en inglés
- **Cuando** el usuario ve los filtros o el campo de fecha al editar
- **Entonces** las fechas se leen "Sep 17, 2026" y un filtro vacío muestra "Any date" (anunciado "From: no date").

---

## Errores comunes (RNF-04)

### CA-RF47-19 — Sin conexión o servidor arrancando

- **Dado** el dispositivo en inglés y una falla de conexión (incluido el `502`/`503` del arranque en frío)
- **Cuando** falla cargar o guardar en cualquier pantalla de esta entrega
- **Entonces** ve "We can't reach the server. Check your internet connection and try again.", conserva lo escrito y puede reintentar.

### CA-RF47-20 — En inglés nunca se muestra el texto del backend

- **Dado** un error 4xx con un `code` para el que la app no tiene texto propio, con `message` y `action` en español
- **Cuando** el usuario guarda o elimina en inglés
- **Entonces** ve el texto general en inglés de esa pantalla y no ve ni `message` ni `action`.

### CA-RF47-21 — En español los errores no cambian

- **Dado** ese mismo error con el dispositivo en español
- **Cuando** el usuario guarda o elimina
- **Entonces** ve el `message` y debajo el `action`, como hoy.

### CA-RF47-22 — Cada caso conocido tiene su texto en inglés

- **Dado** un error que hoy tiene texto propio (categoría, tarjeta o movimiento que ya no existe, nombre repetido, alias repetido, movimiento de otro módulo, guardado en proceso)
- **Cuando** ocurre en inglés
- **Entonces** ve la frase completa de la tabla, sin palabras en español.

---

## Inicio de sesión e inicio

### CA-RF47-23 — Pantalla de inicio de sesión

- **Dado** el dispositivo en inglés y sin sesión
- **Cuando** abre la app
- **Entonces** ve la frase de presentación, "Continue with Google" y el aviso de datos en inglés.

### CA-RF47-24 — Errores al iniciar sesión

- **Dado** el inicio de sesión en inglés
- **Cuando** falla por conexión, por un `401` o por cualquier otra causa
- **Entonces** ve el texto en inglés que corresponde.

### CA-RF47-25 — Sesión de prueba

- **Dado** un entorno de desarrollo en inglés
- **Cuando** el usuario toca "Use test session" y el backend responde `404`
- **Entonces** ve el aviso de desarrollo en inglés (los nombres de las variables no se traducen).

### CA-RF47-26 — Inicio

- **Dado** una sesión activa en inglés
- **Cuando** el usuario ve el inicio
- **Entonces** ve el saludo con su nombre y todos los botones en inglés.
- **Y** "Add income" y "Add expense" siguen abriendo el registro con `INCOME` y `EXPENSE`.

---

## Registro (en inglés)

### CA-RF47-27 — Encabezado y monto

- **Dado** el registro abierto desde "Add expense" o "Add income"
- **Cuando** ve el primer paso
- **Entonces** el título es "New expense" o "New income", con "1 of 5" (anunciado "Step 1 of 5"), "Close", la pregunta que corresponde al tipo, "Colombian pesos (COP)" y "Next".

### CA-RF47-28 — Categoría: carga, vacío, error y lista

- **Dado** el paso de categoría
- **Cuando** las categorías cargan, fallan o la búsqueda no encuentra nada
- **Entonces** el indicador, el aviso, "Try again", el buscador, la marca "Personal", "+ Add category" y "Back" están en inglés.

### CA-RF47-29 — Categoría nueva desde el selector

- **Dado** la hoja de categoría nueva
- **Cuando** el usuario guarda sin nombre, con más de 40 letras, con un nombre repetido, o el backend falla
- **Entonces** la hoja y sus avisos están en inglés.
- **Y** la categoría creada se envía y se muestra con el nombre escrito.

### CA-RF47-30 — Método de pago

- **Dado** el paso de método de pago
- **Cuando** es un egreso o un ingreso
- **Entonces** ve "How did you pay?" con `Cash`, `Debit card`, `Credit card` y `Bank transfer`, o "How did you receive it?" sin `Credit card`.

### CA-RF47-31 — Elegir la tarjeta

- **Dado** un egreso con tarjeta de crédito
- **Cuando** las tarjetas cargan, no hay ninguna, fallan o hay tarjetas
- **Entonces** ve el título "Credit card", la pregunta, el indicador, el estado vacío, el aviso y la tasa ("Yearly rate 29,21 %") en inglés.

### CA-RF47-32 — Tarjeta nueva desde el registro

- **Dado** la hoja que se abre con "+ Add card"
- **Cuando** el usuario la llena o la guarda con un dato inválido, un alias repetido o una falla
- **Entonces** campos, ejemplos, "Save card", "Back" y avisos están en inglés.

La edición de tarjeta (segunda entrega) usa la misma hoja y queda fuera.

### CA-RF47-33 — Cuotas y cuota estimada

- **Dado** el paso de cuotas
- **Cuando** el usuario elige 1, 3, 6, 12 u otra, y la cuota se calcula, llega o falla
- **Entonces** los botones se anuncian "1 installment", "3 installments", etc.; el campo y su aviso de rango, el mes del primer pago, "Calculating your installment", "Estimated installment", la nota y los errores están en inglés.
- **Y** con 1 cuota sin interés ve "1 installment: single payment, no interest."

### CA-RF47-34 — Fecha, nota y resumen

- **Dado** los pasos 4 y 5
- **Cuando** el usuario los recorre, con o sin tarjeta
- **Entonces** ve "Today", "Yesterday", "Another date", la nota opcional, todas las filas del resumen, los valores traducidos (categoría general, método, fecha, "12 installments", meses) y "Save".

### CA-RF47-35 — Confirmación

- **Dado** que se guardó un egreso, un ingreso, una compra a 1 cuota o a 12
- **Cuando** aparece la confirmación en inglés
- **Entonces** ve "All set!", la frase completa correspondiente de la tabla (con "1 installment" o "12 installments") y "Done".

### CA-RF47-36 — El idioma no cambia lo que se envía

- **Dado** el mismo registro hecho en inglés y en español
- **Cuando** el usuario toca guardar (también dos veces seguidas)
- **Entonces** se envía una sola solicitud con el mismo cuerpo: los mismos `type`, `paymentMethod`, `categoryId`, `amount` y `date`; la nota viaja como se escribió.

### CA-RF47-37 — Compra con tarjeta sin nota

- **Dado** una compra con tarjeta, sin nota, en una categoría general que en pantalla se ve "Food"
- **Cuando** el usuario guarda en inglés
- **Entonces** el resumen y la confirmación dicen "Food", y la `description` que se envía es el `name` del backend ("Alimentación"), igual que en español (RNF-12, CA-RF47-36).

> Decisión (D8, 2026-12-10): opción **(a)**. Hoy, sin nota, se envía el nombre de la categoría como `description`, y queda guardado. Opciones: **(a)** enviar siempre el `name` del backend, sin importar el idioma (elegida: lo guardado es igual en todos los dispositivos); **(b)** enviar el nombre que el usuario ve ("Food"), y entonces lo guardado depende del idioma del dispositivo que registró.
>
> Para la segunda entrega (con la opción a): al mostrar esa `description` en el detalle de la tarjeta en inglés se traduce con la misma regla de D9 (solo si coincide exacta con el texto que pone el sistema; lo demás se muestra tal cual).

---

## Movimientos (en inglés)

### CA-RF47-38 — Estados de la lista

- **Dado** la pantalla de movimientos
- **Cuando** carga, está vacía, falla, carga más o falla al cargar más
- **Entonces** el título, "Back", el indicador, el estado vacío, "Loading more…", los avisos y "Try again" están en inglés.

### CA-RF47-39 — Filtros de fecha en Movimientos y en Reportes

- **Dado** los filtros de fecha de Movimientos, o los de Reportes en modo rango (usan el mismo componente)
- **Cuando** el usuario los ve y los usa
- **Entonces** en inglés las etiquetas visibles son "From" y "To", con "Clear this date"; en español son **"Desde"** y **"Hasta"**, en las dos pantallas.

Hoy en español se ve "From" y "To" en ambas: es un error que quedó del cambio de nombres a inglés (issue #76) y este criterio lo corrige. El resto de Reportes sigue siendo de la segunda entrega.

### CA-RF47-40 — Filas de la lista

- **Dado** movimientos normales, sin categoría, dinero recibido, pagos de tarjeta y abonos
- **Cuando** el usuario los ve en inglés
- **Entonces** los títulos, los métodos de pago y los rótulos "Money received", "Card payment", "Debt payment" y "No category" están en inglés.

### CA-RF47-41 — Descripciones que pone el backend

- **Dado** un movimiento que no es normal cuya `description` es exactamente la que el backend pone por defecto ("Avance en efectivo", "Pago de tarjeta", "Préstamo recibido" o "Abono a deuda")
- **Cuando** el usuario lo ve en inglés
- **Entonces** el título es "Cash advance", "Card payment", "Loan received" o "Debt payment".
- **Y** cualquier otra descripción, o la misma en un movimiento normal, se muestra tal cual.

> Decisión (D9, 2026-12-10): se traducen como se describe; sin esto, la lista en inglés mostraría esos títulos en español cada vez que el usuario no escriba nota. Riesgo aceptado: si el backend cambia el texto, vuelve a verse en español.

### CA-RF47-42 — Hoja de edición

- **Dado** un movimiento tocado en inglés
- **Cuando** se abre la hoja y el usuario despliega cada campo
- **Entonces** título, tipo, etiquetas, "Choose", ejemplos, opciones, calendario y botones están en inglés.

### CA-RF47-43 — Avisos y errores al editar

- **Dado** la hoja de edición en inglés
- **Cuando** falta la categoría del tipo nuevo, se toca "Credit card", o el guardado falla por un caso conocido o desconocido
- **Entonces** ve el aviso en inglés; el aviso de la tarjeta nombra el botón "Add expense" como se ve en el inicio.

### CA-RF47-44 — Eliminar

- **Dado** el diálogo de eliminar en inglés
- **Cuando** el usuario lo abre, elimina (también con doble toque) o la eliminación falla
- **Entonces** ve "Delete this transaction?", el detalle "Food · $ 45.000 · Sep 17. This can't be undone.", "Cancel", "Delete" y los avisos en inglés, y se envía una sola solicitud.

---

## Textos (español → inglés)

`{…}` es un dato variable. En inglés cada frase se escribe completa: no se arma juntando palabras traducidas ni en español.

### Comunes

| Español | Inglés |
|---|---|
| Atrás | Back |
| Volver | Back |
| Siguiente | Next |
| Guardar | Save |
| Cancelar | Cancel |
| Eliminar | Delete |
| Cerrar | Close |
| Reintentar | Try again |
| Ingreso / Egreso | Income / Expense |
| Efectivo | Cash |
| Tarjeta débito | Debit card |
| Tarjeta crédito (método) | Credit card |
| Tarjeta de crédito (título) | Credit card |
| Transferencia | Bank transfer |
| Hoy / Ayer / Otra fecha | Today / Yesterday / Another date |
| No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo. | We can't reach the server. Check your internet connection and try again. |

### Categorías generales

| `systemKey` | Español (backend) | Inglés |
|---|---|---|
| FOOD | Alimentación | Food |
| TRANSPORT | Transporte | Transport |
| HOME | Hogar | Home |
| HEALTH | Salud | Health |
| OTHER_EXPENSES | Otros egresos | Other expenses |
| OTHER_INCOME | Otros ingresos | Other income |
| SALARY | Salario | Salary |

### Fechas y meses

| Español | Inglés |
|---|---|
| enero … diciembre | January, February, March, April, May, June, July, August, September, October, November, December |
| ene … dic | Jan, Feb, Mar, Apr, May, Jun, Jul, Aug, Sep, Oct, Nov, Dec |
| domingo … sábado | Sunday, Monday, Tuesday, Wednesday, Thursday, Friday, Saturday |
| Lu Ma Mi Ju Vi Sa Do | Mo Tu We Th Fr Sa Su |
| jueves, 17 de septiembre de 2026 | Thursday, September 17, 2026 |
| 14 de septiembre de 2026 | September 14, 2026 |
| septiembre 2026 | September 2026 |
| Septiembre de 2026 (encabezado del calendario) | September 2026 |
| HOY · JUEVES 17 SEP | TODAY · THURSDAY, SEP 17 |
| AYER · MIÉRCOLES 16 SEP | YESTERDAY · WEDNESDAY, SEP 16 |
| LUNES 14 SEP | MONDAY, SEP 14 |
| 17 sep. | Sep 17. |
| 17/09/2026 | Sep 17, 2026 |
| dd/mm/aaaa | Any date |
| Mes anterior / Mes siguiente | Previous month / Next month |

### Pantalla no encontrada

| Español | Inglés |
|---|---|
| Pantalla no encontrada | Screen not found |
| Esta pantalla no existe. | This screen doesn't exist. |
| Volver al inicio | Back to home |

### Inicio de sesión

| Español | Inglés |
|---|---|
| Aequo | Aequo |
| Tus finanzas claras, sin hojas de cálculo. | Your money made clear, no spreadsheets. |
| Continuar con Google | Continue with Google |
| Al continuar aceptas el tratamiento de tus datos. | By continuing, you agree to how we handle your data. |
| Entrar con sesión de prueba | Use test session |
| No pudimos verificar tu cuenta. Inténtalo de nuevo. | We couldn't verify your account. Please try again. |
| No pudimos iniciar tu sesión. Inténtalo de nuevo en unos minutos. | We couldn't sign you in. Please try again in a few minutes. |
| La sesión de prueba no está disponible. En el backend revisa NODE_ENV=development y DEV_SESSION_ENABLED=true. | The test session isn't available. In the backend, check NODE_ENV=development and DEV_SESSION_ENABLED=true. |

### Inicio

| Español | Inglés |
|---|---|
| Hola, {nombre} | Hi, {name} |
| Registrar ingreso | Add income |
| Registrar egreso | Add expense |
| Movimientos | Transactions |
| Reportes | Reports |
| Meta de ahorro | Savings goal |
| Tarjetas | Cards |
| Préstamos | Loans |
| Mis categorías | My categories |
| Mi perfil | My profile |

### Registro: encabezado, monto y categoría

| Español | Inglés |
|---|---|
| Nuevo egreso / Nuevo ingreso | New expense / New income |
| {n} de 5 | {n} of 5 |
| Paso {n} de 5 | Step {n} of 5 |
| ¿Cuánto gastaste? | How much did you spend? |
| ¿Cuánto recibiste? | How much did you receive? |
| Monto en pesos | Amount in pesos |
| Pesos colombianos (COP) | Colombian pesos (COP) |
| ¿Qué tipo de egreso es? | What kind of expense is it? |
| ¿Qué tipo de ingreso es? | What kind of income is it? |
| Cargando categorías | Loading categories |
| Buscar categoría | Search category |
| No encontramos categorías con ese nombre. | We couldn't find categories with that name. |
| Personal | Personal |
| Agregar categoría / + Agregar categoría | Add category / + Add category |
| No pudimos cargar tus categorías. Inténtalo de nuevo en unos minutos. | We couldn't load your categories. Please try again in a few minutes. |

### Categoría nueva

| Español | Inglés |
|---|---|
| Nueva categoría | New category |
| Tipo | Type |
| Nombre | Name |
| Ej. Mascotas | E.g. Pets |
| Escribe un nombre para la categoría. | Enter a name for the category. |
| El nombre puede tener hasta 40 letras. | The name can have up to 40 characters. |
| Ya existe una categoría con ese nombre. Prueba con otro. | A category with that name already exists. Try another one. |
| Tu categoría todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your category is still being saved. Wait a few seconds and try again. |
| No pudimos guardar la categoría. Revisa el nombre e inténtalo de nuevo. | We couldn't save the category. Check the name and try again. |

### Método de pago y tarjeta

| Español | Inglés |
|---|---|
| ¿Cómo pagaste? | How did you pay? |
| ¿Cómo lo recibiste? | How did you receive it? |
| ¿Con cuál tarjeta fue? | Which card did you use? |
| Cargando tus tarjetas | Loading your cards |
| Todavía no tienes tarjetas. Agrega la primera para continuar. | You don't have any cards yet. Add your first one to continue. |
| + Agregar tarjeta | + Add card |
| Tasa {tasa} % E.A. | Yearly rate {rate} % |
| No pudimos cargar tus tarjetas. Inténtalo de nuevo en unos minutos. | We couldn't load your cards. Please try again in a few minutes. |
| Nueva tarjeta | New card |
| Alias | Nickname |
| Ej: Visa Bancolombia | E.g. Visa Bancolombia |
| Tasa de interés E.A. | Yearly rate |
| Ej: 24% | E.g. 24% |
| Compras a 1 cuota sin intereses | No interest on 1-installment purchases |
| Guardar tarjeta | Save card |
| Escribe un alias para tu tarjeta. | Enter a nickname for your card. |
| El alias no puede tener más de 50 caracteres. | The nickname can't be longer than 50 characters. |
| Escribe la tasa de interés. Si tu tarjeta no cobra intereses, escribe 0. | Enter the interest rate. If your card doesn't charge interest, enter 0. |
| La tasa no puede pasar de 100. | The rate can't be more than 100. |
| Ya tienes una tarjeta con ese alias. Elige otro. | You already have a card with that nickname. Choose another one. |
| Tu tarjeta todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your card is still being saved. Wait a few seconds and try again. |
| No pudimos guardar tu tarjeta. Revisa los datos e inténtalo de nuevo. | We couldn't save your card. Check the details and try again. |

### Cuotas

| Español | Inglés |
|---|---|
| ¿Cuántas cuotas? | How many installments? |
| 1 cuota / {n} cuotas | 1 installment / {n} installments |
| Otra | Other |
| Número de cuotas | Number of installments |
| Las cuotas van de 1 a 60. | Choose from 1 to 60 installments. |
| ¿En qué mes pagas la primera cuota? | In which month do you pay the first installment? |
| Calculando tu cuota | Calculating your installment |
| Cuota estimada | Estimated installment |
| $ {cuota} x {n} | $ {installment} x {n} |
| 1 cuota: pago único, sin interés. | 1 installment: single payment, no interest. |
| Estimado con la tasa de tu tarjeta. El valor real de tu extracto puede variar. | Estimated with your card's rate. The actual amount on your statement may differ. |
| Esta tarjeta ya no existe. Vuelve atrás y elige otra. | This card no longer exists. Go back and choose another one. |
| No pudimos calcular tu cuota. Inténtalo de nuevo. | We couldn't calculate your installment. Please try again. |

### Fecha, nota, resumen y confirmación

| Español | Inglés |
|---|---|
| ¿Cuándo fue? | When was it? |
| ¿Quieres agregar una nota? | Want to add a note? |
| Opcional | Optional |
| Ej: almuerzo con el equipo | E.g. lunch with the team |
| Nota | Note |
| Resumen | Summary |
| Valor | Amount |
| Categoría | Category |
| Método | Method |
| Tarjeta | Card |
| Cuotas | Installments |
| Cuota estimada | Estimated installment |
| Primer pago | First payment |
| Último pago | Last payment |
| Fecha | Date |
| ¡Listo! | All set! |
| Listo | Done |
| Registramos tu egreso de $ {monto} en {categoría}. | We recorded your $ {amount} expense in {category}. |
| Registramos tu ingreso de $ {monto} en {categoría}. | We recorded your $ {amount} income in {category}. |
| Registramos tu compra de $ {monto} en {categoría} con {tarjeta}, en 1 cuota de $ {cuota}. | We recorded your $ {amount} purchase in {category} with {card}, paid in 1 installment of $ {installment}. |
| Registramos tu compra de $ {monto} en {categoría} con {tarjeta}, a {n} cuotas de $ {cuota}. | We recorded your $ {amount} purchase in {category} with {card}, split into {n} installments of $ {installment}. |

### Errores al guardar el registro

| Español | Inglés |
|---|---|
| Tu movimiento todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your transaction is still being saved. Wait a few seconds and try again. |
| Tu compra todavía se está guardando. Espera unos segundos e inténtalo de nuevo. | Your purchase is still being saved. Wait a few seconds and try again. |
| Esta categoría ya no existe. Vuelve atrás y elige otra. | This category no longer exists. Go back and choose another one. |
| La tarjeta o la categoría que elegiste ya no existe. Vuelve atrás y elige otra. | The card or category you chose no longer exists. Go back and choose another one. |
| No pudimos guardar tu movimiento. Revisa los datos e inténtalo de nuevo. | We couldn't save your transaction. Check the details and try again. |
| No pudimos guardar tu compra. Revisa los datos e inténtalo de nuevo. | We couldn't save your purchase. Check the details and try again. |

### Movimientos

| Español | Inglés |
|---|---|
| Movimientos | Transactions |
| Desde / Hasta | From / To |
| Desde: {fecha} / Hasta: {fecha} | From: {date} / To: {date} |
| sin fecha | no date |
| Quitar esta fecha | Clear this date |
| Cargando tus movimientos | Loading your transactions |
| No hay movimientos en este periodo. | No transactions in this period. |
| Cargando más… | Loading more… |
| No pudimos cargar tus movimientos. Inténtalo de nuevo en unos minutos. | We couldn't load your transactions. Please try again in a few minutes. |
| No pudimos cargar más movimientos. Inténtalo de nuevo en unos minutos. | We couldn't load more transactions. Please try again in a few minutes. |
| Sin categoría | No category |
| Dinero recibido | Money received |
| Pago de tarjeta | Card payment |
| Abono a una deuda | Debt payment |
| Avance en efectivo (descripción por defecto) | Cash advance |
| Préstamo recibido (descripción por defecto) | Loan received |
| Abono a deuda (descripción por defecto) | Debt payment |

### Editar y eliminar

| Español | Inglés |
|---|---|
| Editar movimiento | Edit transaction |
| Valor | Amount |
| Método de pago | Payment method |
| Elegir | Choose |
| {etiqueta}, {valor} (lector de pantalla) | {label}, {value} |
| Descripción (opcional) | Description (optional) |
| Agrega una nota | Add a note |
| Guardar cambios | Save changes |
| Eliminar movimiento | Delete transaction |
| Las compras con tarjeta de crédito se registran desde «Registrar egreso». Aquí elige otro método. | Credit card purchases are added with “Add expense”. Choose another method here. |
| Elige una categoría de ingreso para guardar. | Choose an income category to save. |
| Elige una categoría de egreso para guardar. | Choose an expense category to save. |
| Esta categoría ya no existe. Elige otra. | This category no longer exists. Choose another one. |
| Este movimiento ya no existe. | This transaction no longer exists. |
| Este movimiento viene de tarjetas o deudas y no se puede cambiar aquí. | This transaction comes from cards or debts and can't be changed here. |
| No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo. | We couldn't save your changes. Check the details and try again. |
| ¿Eliminar este movimiento? | Delete this transaction? |
| {título} · $ {monto} · {fecha} Esta acción no se puede deshacer. | {title} · $ {amount} · {date} This can't be undone. |
| Este movimiento viene de tarjetas o deudas y no se puede eliminar aquí. | This transaction comes from cards or debts and can't be deleted here. |
| No pudimos eliminar el movimiento. Inténtalo de nuevo en unos minutos. | We couldn't delete the transaction. Please try again in a few minutes. |
