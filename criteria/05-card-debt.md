# Criterios de aceptación — Cupo, día de corte, día de pago y deuda de las tarjetas · issue #131

Estado: Aprobado (decisiones D1 a D7, D9 a D14 por delegación del desarrollador en el arquitecto; D8 reemplazada por D11). Paquete #131, modo aislado (dinero).

Cumple RF-48 (provisional) y RNF-04 (lenguaje cotidiano), RNF-11 (el frontend no calcula) y RNF-12. Contrato: `coordination/contracts/deuda-tarjetas.md`, secciones 1 y 2 (Swagger, tags `debt-summary` y `cards`). Diseño de referencia: `docs/ui/figma/cards-desktop-138-385.png` (solo la lista, el total y las fichas del detalle; no el panel lateral ni «Marcar como pagada»).

**Numeración:** serie CA-RF48-F (la serie CA-RF48-01 a 83 es la del backend).

Hoy «Mis tarjetas» muestra nombre y tasa por tarjeta (`05-tarjetas-pantallas.md`), el detalle muestra lo que se paga cada mes (`05-detalle-de-tarjeta.md`) y el formulario tiene alias, tasa y el interruptor de la cuota única. El backend (#105 y #107) ahora entrega, por tarjeta, `creditLimit`, `cutoffDay`, `paymentDay`, `totalDebt`, `availableCredit` y `nextPayment`, y un resumen de deuda en `GET /debt-summary`. Aquí se dice qué se ve y qué se envía. Nada se suma ni se calcula en el cliente: solo se redondea al peso al mostrar (`$ 1.234.568` para `1234567.89`).

## Decisiones (aprobadas por delegación)

- **D1 — Decidido.** El tipo `Card` gana `creditLimit: number | null`, `cutoffDay: number | null`, `paymentDay: number | null`, `totalDebt: number`, `availableCredit: number | null` y `nextPayment: { amount: number, date: 'YYYY-MM-DD' } | null`. Adaptador nuevo `getDebtSummary()` en `@/lib/api/debt-summary`: `GET /debt-summary` → `{ cards, loans, total }`, autenticado, sin `Idempotency-Key`.
- **D2 — Decidido.** La hoja «Nueva tarjeta» / «Editar tarjeta» (móvil y escritorio) suma tres campos opcionales: «Cupo (opcional)», «Día de corte (opcional)» y «Día de pago (opcional)». El cupo es un campo de pesos enteros como los demás de la app (máximo 999.999.999.999). Los días son enteros de 1 a 31; fuera de eso el cliente avisa «El día debe estar entre 1 y 31.» y no llama al backend. Al crear, un campo vacío no se envía. Al editar se envían solo los cambios: vaciar un campo que tenía dato envía `null` y un campo sin tocar no se envía (aunque el cupo guardado tenga decimales). Un 400 del backend se muestra como los demás fallos de guardar.
- **D3 — Decidido.** Cada fila de «Mis tarjetas» muestra el nombre, la tasa como hoy, «Corte 15 · Pago 28» cuando hay días (solo «Corte 15» o «Pago 28» si hay uno; nada si ninguno) y a la derecha la deuda de la tarjeta (`totalDebt` redondeado; con 0, «$ 0»).
- **D4 — Decidido.** Arriba de la lista, «Deuda total en tarjetas» con `cards` de `/debt-summary`. Carga y falla por su cuenta (aviso corto con «Reintentar», sin ocultar la lista; un 401 no tiene aviso propio). Se vuelve a pedir al volver a la pantalla y tras cambiar una tarjeta. Con cero tarjetas no se muestra ni se pide.
- **D5 — Decidido.** El detalle `/cards/[id]` muestra «Deuda total» (`totalDebt`); «Cupo disponible (estimado)» solo si `availableCredit` no es null (negativo, con su signo); «Próximo pago estimado» solo si hay `nextPayment` («$ 310.000 · 28 de octubre»); y «Corte X · Pago Y» si hay días. Se actualiza tras registrar un pago o editar la tarjeta.
- **D6 — Decidido.** Textos en español y en inglés (ver la tabla al final).
- **D7 — Decidido (fuera de alcance).** El panel lateral de escritorio del Figma, «Marcar como pagada», la lista de cuotas pendientes y la deuda en Reportes e Inicio.

### Decisiones del tester que hay que aprobar (no estaban en D1 a D7)

- **D8 — Reemplazada por D11.** (Proponía el valor accesible; react-native-web no anuncia `accessibilityValue` en un botón.)
- **D9 — Aprobada por delegación.** Los textos de la deuda total de la lista que D6 no listó: mientras carga, el indicador se anuncia «Cargando la deuda de tus tarjetas» (en: «Loading your card debt»); si falla, «No pudimos cargar tu deuda en tarjetas.» (en: «We couldn't load your card debt.») con «Reintentar». En inglés, el próximo pago del detalle dice «$ 310.000 · October 28».
- **D10 — Aprobada por delegación.** El cupo de la hoja usa el campo de pesos de la app, que no deja escribir un 0 (lo convierte en vacío): el 0 se ve como «$ 0» cuando viene guardado de antes, y no se puede teclear. Más de 12 dígitos no se pueden escribir (la regla de máximo la cumple el propio campo).

- **D11 — Decidido (cambia D8 y F15).** La deuda y los días van en el **nombre accesible** de la fila, como ya hace `ListRow` con `right`/`rightLabel`: «Visa Bancolombia, Tasa 29,21 % E.A., Deuda $ 1.234.568, Corte 15 · Pago 28» (sin días, termina en la deuda; en inglés «Visa Bancolombia, Yearly rate 29,21 %, Debt $ 1.234.568, Statement 15 · Payment 28»). Las pruebas vigentes que usan el nombre exacto de la fila de «Mis tarjetas» se actualizan.
- **D12 — Decidido.** Los campos de día aceptan solo dígitos, máximo 2 (se filtra al escribir); nunca se envía un valor distinto del que se ve. Fuera de 1 a 31 avisa como en F08.
- **D13 — Decidido.** La deuda, el cupo y el próximo pago del detalle se actualizan también tras **eliminar** un pago y al **volver a la pantalla** (por ejemplo desde cargos fijos). Si falla la recarga de la tarjeta tras pagar, editar, eliminar un pago o volver, sale el aviso de siempre con «Reintentar» y no se deja la deuda vieja. Una respuesta atrasada de `/debt-summary` o de la tarjeta se ignora. Mientras se recarga el total o la tarjeta se sigue viendo lo anterior, sin indicador, y se reemplaza al llegar.
- **D14 — Decidido.** El botón de agregar de la lista lleva un solo «+» («+ Agregar tarjeta»). Hoy en escritorio se pinta «+ + Agregar tarjeta» (defecto previo): la prueba lo exige.

## Pruebas vigentes que cambian con este paquete (CAMBIA con #131)

| Criterio vigente | Qué cambia |
|---|---|
| CA-RF24-F10 «no muestra deuda, corte ni pago» (`cards-list.test.tsx`) | Ahora cada fila sí muestra la deuda; queda «sin días ni cupo en los datos, no hay “Corte”, “Pago” ni “Cupo”». |
| CA-RF24-F51 «la lista y los formularios no muestran ningún monto» (`cards-list.test.tsx`) | La lista muestra la deuda de cada tarjeta y el total; los formularios siguen sin montos. |
| CA-RF24-F14 (dos pruebas) y CA-RF24-F50 «Editar» (`cards-form.test.tsx`, `cards-list.test.tsx`) | Los tres campos «Cupo (opcional)», «Día de corte (opcional)» y «Día de pago (opcional)» ahora existen. |
| CA-RF30-F33 «el detalle no muestra cupo, deuda total…» (`card-detail-screen.test.tsx`) | «Deuda total» ya sale cuando hay tarjeta; «Cupo disponible», «Próximo pago estimado» y los días solo con datos. |
| CA-RF30 «sin montos» (`card-detail-months.test.tsx`, `card-detail-states.test.tsx`) | Con la tarjeta cargada hay un monto más, la deuda total; se descuenta antes de mirar que no haya otros. |
| CA-RF32-F43 (`card-payment-accessibility.test.tsx`) | Se quita «deuda total» de lo prohibido. |
| CA-RF32-F29, F33 (`card-payment-detail.test.tsx`, tres comprobaciones «ningún `$`» con la tarjeta cargada) | Se descuenta la «Deuda total» del detalle (F22/F28); cualquier otro monto sigue prohibido. |
| Nombre exacto de la fila de «Mis tarjetas» (`cards-list.test.tsx` `rowOf`: CA-RF24-F49 y CA-RF30-F01; `cards-cash-advance-button.test.tsx` CA-RF28-F01; `cards-desktop.test.tsx` CA-RNF05-85; `idioma-tarjetas.test.tsx` CA-RF47-62) | D11: el nombre suma «, Deuda $ …» (y los días si hay). |
| CA-RF24-F51 (`cards-list.test.tsx`) | Solo se descuentan los montos de deuda esperados de las filas, no cualquier monto. |

## API

### CA-RF48-F01 — `getDebtSummary` pide `GET /debt-summary` sin cuerpo y sin clave

- **Dado** una sesión activa
- **Cuando** se llama a `getDebtSummary()`
- **Entonces** se hace `GET /debt-summary` (sin parámetros de consulta) con el JWT, la zona horaria en `X-Time-Zone`, sin cuerpo y sin `Idempotency-Key`.

### CA-RF48-F02 — Entrega las tres cifras tal cual

- **Dado** que el backend responde `{ cards: 2428233.68186937, loans: 2820000, total: 5248233.68186937 }`
- **Cuando** se llama a `getDebtSummary()`
- **Entonces** devuelve exactamente esas tres claves, sin redondear ni sumar nada.

### CA-RF48-F03 — Los fallos llegan como errores

- **Dado** una sesión activa
- **Cuando** el backend responde 500, no hay conexión, la respuesta no es JSON o responde 401
- **Entonces** el adaptador lanza `ApiError` (con su estado y `code`) o `NetworkError`; un 401 cierra la sesión; sin sesión vigente no llama al backend.

### CA-RF48-F04 — La tarjeta entrega sus doce claves tal cual

- **Dado** que el backend responde tarjetas con `creditLimit`, `cutoffDay`, `paymentDay`, `totalDebt`, `availableCredit` y `nextPayment` (algunas en `null`)
- **Cuando** se llaman `listCards`, `getCard`, `createCard` o `updateCard`
- **Entonces** devuelven la tarjeta tal cual (con los `null` como `null`, sin redondear) y `GET /cards` lleva `X-Time-Zone` (la deuda depende del día de hoy en esa zona).

### CA-RF48-F05 — Lo nuevo viaja en el cuerpo

- **Dado** un alta o un cambio de tarjeta con cupo y días
- **Cuando** se llama a `createCard(data, clave)` o `updateCard(id, cambios)`
- **Entonces** el cuerpo lleva exactamente lo dado: en el alta, solo las claves que vienen; en el cambio, solo lo cambiado, con `null` donde se borra el dato.

## Formulario de la tarjeta

### CA-RF48-F06 — «Nueva tarjeta» trae los tres campos opcionales, vacíos

- **Dado** «Mis tarjetas» (móvil)
- **Cuando** el usuario toca «+ Agregar tarjeta»
- **Entonces** ve «Alias», «Tasa de interés E.A.», el interruptor y, además, «Cupo (opcional)», «Día de corte (opcional)» y «Día de pago (opcional)», vacíos y en ese orden después de la tasa; en escritorio, lo mismo en el panel «Nueva tarjeta».

### CA-RF48-F07 — Al crear se envía lo que se llenó y nada de lo vacío

- **Dado** el alta de una tarjeta
- **Cuando** el usuario llena alias y tasa y, además, cupo `$ 2.500.000`, corte 15 y pago 28 (o solo algunos de ellos)
- **Entonces** `createCard` recibe `creditLimit: 2500000`, `cutoffDay: 15` y `paymentDay: 28` solo para los campos llenados; los vacíos no van en el cuerpo (con solo alias y tasa, el cuerpo es el de hoy); un campo que se escribió y luego se borró tampoco se envía.

### CA-RF48-F08 — Los días van de 1 a 31

- **Dado** el formulario con alias y tasa válidos
- **Cuando** el usuario escribe un día 0 o 32 (en corte o en pago) y toca «Guardar tarjeta»
- **Entonces** ve «El día debe estar entre 1 y 31.», no se llama al backend y la hoja sigue abierta; al corregirlo el aviso desaparece, y con 1 y con 31 se guarda. Lo mismo al editar, cambiando un solo día (0 o 32) con los demás datos válidos.
- **Y** (D12) en los campos de día solo se escriben dígitos, máximo dos: «abc» queda vacío, «1a5» queda «15», «123» queda «12»; lo que se envía es lo que se ve.

### CA-RF48-F09 — «Editar tarjeta» muestra lo guardado

- **Dado** una tarjeta con cupo `2500000`, corte 15 y pago 28 (y otra con cupo `1500000.5`, y otra con cupo `0`)
- **Cuando** el usuario abre «Editar tarjeta» desde el detalle
- **Entonces** ve «$ 2.500.000», 15 y 28; el cupo con decimales se ve redondeado al peso («$ 1.500.001») y el cupo 0 se ve «$ 0»; una tarjeta sin esos datos los muestra vacíos.

### CA-RF48-F10 — Al editar se envía solo lo que cambió

- **Dado** el formulario de una tarjeta con cupo, corte y pago guardados
- **Cuando** el usuario cambia solo el día de corte a 20 (o solo el alias)
- **Entonces** `updateCard` recibe solo ese cambio; un campo sin tocar no se envía, aunque el cupo guardado tenga decimales; si no cambió nada, se cierra sin llamar al backend. Con el cupo guardado en 0, cambiar solo el alias envía solo el alias y no toca el cupo.

### CA-RF48-F11 — Vaciar un campo envía `null`

- **Dado** una tarjeta con cupo, corte y pago guardados
- **Cuando** el usuario vacía el cupo (o el corte, o el pago) y guarda
- **Entonces** `updateCard` recibe `null` en ese campo y nada de los demás; vaciar un cupo guardado en «$ 0» también envía `null` (el 0 no se confunde con vacío).

### CA-RF48-F12 — Un 400 del backend se avisa como cualquier fallo de guardar

- **Dado** que el backend rechaza el cupo o un día con un 400 (con su mensaje técnico)
- **Cuando** el usuario guarda
- **Entonces** ve «No pudimos guardar tu tarjeta…» (el aviso de siempre, sin el texto del servidor ni códigos), el formulario queda como estaba y «Guardar tarjeta» vuelve a estar habilitado.

### CA-RF48-F13 — Doble toque en «Guardar tarjeta» con cupo y días

- **Dado** un alta con cupo y días
- **Cuando** el usuario toca «Guardar tarjeta» dos veces seguidas
- **Entonces** se envía una sola solicitud.

## Mis tarjetas

### CA-RF48-F14 — Cada fila muestra su deuda y, si hay, sus días

- **Dado** tarjetas con `totalDebt` `1234567.89` (corte 15, pago 28), `650000.4` (solo corte 5), `0` (solo pago 20) y `300000` (sin días)
- **Cuando** el usuario abre «Mis tarjetas»
- **Entonces** cada fila muestra a la derecha «$ 1.234.568», «$ 650.000», «$ 0» y «$ 300.000» y, bajo la tasa, «Corte 15 · Pago 28», «Corte 5», «Pago 20» y nada; no aparece ningún «null», «undefined» ni «NaN».

### CA-RF48-F15 — La fila se anuncia con su nombre, su tasa, su deuda y sus días

- **Dado** la lista con una tarjeta con deuda y días
- **Cuando** un lector de pantalla llega a la fila
- **Entonces** su nombre accesible es «Visa Bancolombia, Tasa 29,21 % E.A., Deuda $ 1.234.568, Corte 15 · Pago 28» (sin días: «Amex, Tasa 24,21 % E.A., Deuda $ 300.000»); tocarla sigue abriendo su detalle (D11).

### CA-RF48-F16 — «Deuda total en tarjetas» arriba de la lista

- **Dado** que `/debt-summary` responde `cards: 2428233.68186937`
- **Cuando** el usuario abre «Mis tarjetas» con tarjetas
- **Entonces** ve «Deuda total en tarjetas» y, junto, «$ 2.428.234» (solo `cards`, sin `loans` ni `total`); en móvil, arriba de la primera fila; en escritorio, en la cabecera, después del título y antes de «+ Agregar tarjeta». Se pidió una sola vez. Con 0 se ve «$ 0». El botón de agregar dice «+ Agregar tarjeta», con un solo «+», en móvil y en escritorio (D14).

### CA-RF48-F17 — Mientras carga el total, la lista ya se ve

- **Dado** que `/debt-summary` tarda
- **Cuando** el usuario abre «Mis tarjetas»
- **Entonces** ve las filas y, en el lugar del total, el indicador «Cargando la deuda de tus tarjetas»; al llegar, el indicador desaparece y sale el monto.

### CA-RF48-F18 — Si el total falla, la lista se queda y se puede reintentar

- **Dado** que `/debt-summary` responde 500, 400 o no hay conexión
- **Cuando** el usuario abre «Mis tarjetas»
- **Entonces** ve las filas completas y, en el lugar del total, «No pudimos cargar tu deuda en tarjetas.» (sin el texto del servidor) con «Reintentar»; al tocarlo se pide `/debt-summary` otra vez (solo ese, no las tarjetas) y sale el monto.
- **Y** si el fallo es un 401 no sale ningún aviso propio (ni alerta ni «Reintentar»); las filas se quedan, y el indicador puede seguir como en el resto de la app.

### CA-RF48-F19 — El total se vuelve a pedir al volver y tras cambiar una tarjeta

- **Dado** «Mis tarjetas» con el total a la vista
- **Cuando** el usuario vuelve a la pantalla desde otra, o crea una tarjeta
- **Entonces** se pide `/debt-summary` de nuevo; mientras llega se sigue viendo el monto anterior, sin indicador, y al llegar se reemplaza (D13). Si una respuesta atrasada llega después de la más nueva, se ignora. Al crear la primera tarjeta desde la lista vacía, el total se pide y se muestra.

### CA-RF48-F20 — Sin tarjetas, ni se pide ni se muestra el total

- **Dado** el usuario sin tarjetas (o con el fallo de la lista de tarjetas)
- **Cuando** abre «Mis tarjetas»
- **Entonces** no ve «Deuda total en tarjetas» y no se llama a `/debt-summary`; ve lo de siempre («Todavía no tienes tarjetas…» o el aviso con «Reintentar»).

### CA-RF48-F21 — Las filas y el total fallan cada uno por su cuenta

- **Dado** que `GET /cards` responde bien y `/debt-summary` tarda o falla
- **Cuando** el usuario mira la pantalla
- **Entonces** el «Avance en efectivo» y las filas siguen funcionando (tocar una fila abre su detalle) y el único aviso es el del total.

## Detalle de la tarjeta

### CA-RF48-F22 — «Deuda total» siempre que hay tarjeta

- **Dado** una tarjeta con `totalDebt: 1234567.89`
- **Cuando** el usuario abre su detalle
- **Entonces** ve «Deuda total» con «$ 1.234.568» (con 0, «$ 0»); mientras la tarjeta carga o si ya no existe no ve nada de esto.

### CA-RF48-F23 — «Cupo disponible (estimado)» solo con cupo

- **Dado** una tarjeta con `availableCredit: 1265432.11`, otra con `availableCredit: -200000`, otra con `0` y otra con `null`
- **Cuando** el usuario abre cada detalle
- **Entonces** ve «Cupo disponible (estimado)» con «$ 1.265.432», «-$ 200.000» y «$ 0»; con `null`, no ve esa ficha.

### CA-RF48-F24 — «Próximo pago estimado» solo con próximo pago

- **Dado** una tarjeta con `nextPayment: { amount: 310000.4, date: '2026-10-28' }`, otra con monto 0 y otra con `null`
- **Cuando** el usuario abre cada detalle
- **Entonces** ve «Próximo pago estimado» con «$ 310.000 · 28 de octubre» y «$ 0 · 28 de octubre»; con `null`, no ve esa ficha ni una fecha suelta.

### CA-RF48-F25 — «Corte X · Pago Y» si hay días

- **Dado** una tarjeta con corte 15 y pago 28, otra solo con corte 15, otra solo con pago 28 y otra sin días
- **Cuando** el usuario abre cada detalle
- **Entonces** ve «Corte 15 · Pago 28», «Corte 15», «Pago 28» y nada.

### CA-RF48-F26 — Tras registrar un pago, el detalle se actualiza

- **Dado** el detalle con «Deuda total» de `$ 1.234.568` y que, después del pago, el backend responde `totalDebt: 934567.89`
- **Cuando** el usuario registra un pago
- **Entonces** el detalle vuelve a pedir la tarjeta y muestra «$ 934.568» (sin quedarse con el monto viejo). Lo mismo al **eliminar** un pago (D13). Si la recarga de la tarjeta falla, sale el aviso de siempre con «Reintentar», sin la deuda vieja; al reintentar sale la nueva.

### CA-RF48-F27 — Tras editar la tarjeta, el detalle se actualiza

- **Dado** el detalle de una tarjeta sin días
- **Cuando** el usuario la edita (corte 15, pago 28, cupo `$ 2.500.000`) y guarda
- **Entonces** el detalle vuelve a pedir la tarjeta y muestra «Corte 15 · Pago 28» y, con el nuevo `availableCredit` del backend, «Cupo disponible (estimado)». Si la recarga falla, mismo aviso con «Reintentar» y sin datos viejos.

### CA-RF48-F28 — Si falla la proyección, la ficha de la tarjeta se queda

- **Dado** que `getCard` responde y la proyección falla
- **Cuando** el usuario abre el detalle
- **Entonces** ve el aviso de siempre con «Reintentar» y, de la tarjeta, la deuda total.

### CA-RF48-F31 — Al volver a la pantalla, el detalle se actualiza

- **Dado** el detalle con «Deuda total» de `$ 1.234.568`
- **Cuando** el usuario vuelve a la pantalla (por ejemplo desde «Cargos fijos») y el backend responde `totalDebt: 934567.89`
- **Entonces** el detalle vuelve a pedir la tarjeta; mientras llega se sigue viendo lo anterior, sin indicador, y al llegar se reemplaza por «$ 934.568». Si la tarjeta falla, sale el aviso de siempre con «Reintentar» y no se deja la deuda vieja.

### CA-RF48-F32 — Una respuesta atrasada de la tarjeta se ignora

- **Dado** que una primera consulta de la tarjeta sigue pendiente y una segunda ya respondió con la deuda nueva
- **Cuando** llega tarde la respuesta de la primera
- **Entonces** se sigue viendo la deuda nueva.

## Idioma, lenguaje cotidiano y accesibilidad

### CA-RF48-F29 — Todo sale en inglés con el dispositivo en inglés

- **Dado** el dispositivo en inglés
- **Cuando** el usuario ve la hoja, la lista y el detalle
- **Entonces** ve «Credit limit (optional)», «Statement day (optional)», «Payment day (optional)», «The day must be between 1 and 31.», «Total card debt», «Statement 15 · Payment 28», «Total debt», «Available credit (estimated)», «Estimated next payment» («$ 310.000 · October 28»), «Loading your card debt» y «We couldn't load your card debt.», y ningún texto en español.

### CA-RF48-F30 — Lenguaje cotidiano

- **Dado** cualquiera de estos estados (lista con datos, con falla del total, detalle completo, hoja con aviso)
- **Cuando** el usuario lee los textos
- **Entonces** no hay nombres de campos del backend (`creditLimit`, `totalDebt`, `nextPayment`…), códigos, «null», «undefined» ni «NaN», ni el mensaje del servidor.

## Textos (D6 y D9)

| Clave | Español | Inglés |
|---|---|---|
| Cupo | Cupo (opcional) | Credit limit (optional) |
| Día de corte | Día de corte (opcional) | Statement day (optional) |
| Día de pago | Día de pago (opcional) | Payment day (optional) |
| Día inválido | El día debe estar entre 1 y 31. | The day must be between 1 and 31. |
| Total de la lista | Deuda total en tarjetas | Total card debt |
| Fila | Corte 15 · Pago 28 | Statement 15 · Payment 28 |
| Detalle: deuda | Deuda total | Total debt |
| Detalle: cupo | Cupo disponible (estimado) | Available credit (estimated) |
| Detalle: próximo pago | Próximo pago estimado | Estimated next payment |
| Carga del total (D9) | Cargando la deuda de tus tarjetas | Loading your card debt |
| Falla del total (D9) | No pudimos cargar tu deuda en tarjetas. | We couldn't load your card debt. |
| Fila (D11) | …, Deuda $ 1.234.568, Corte 15 · Pago 28 | …, Debt $ 1.234.568, Statement 15 · Payment 28 |

## No cubierto por pruebas

- La disposición exacta (el total junto al título en una fila, las fichas del detalle en columnas), los tamaños de toque de 44 px, el contraste, los colores y el orden visual fino: son medidas y estilo.
- Que `availableCredit`, `totalDebt` y `nextPayment` estén bien calculados: lo cubren los criterios del backend (CA-RF48-01 a 83).
- Escribir un 0 como cupo en el campo de pesos (D10).
- El máximo de 999.999.999.999 en el cupo: lo hace el propio campo de pesos de la app.

> Pendiente de decisión: la ubicación exacta de las fichas «Deuda total», «Cupo disponible (estimado)», «Próximo pago estimado» y «Corte X · Pago Y» en el detalle móvil (el Figma solo las muestra en el panel de escritorio, que está fuera de alcance). Las pruebas solo piden que estén en la pantalla del detalle una vez cargada la tarjeta.
