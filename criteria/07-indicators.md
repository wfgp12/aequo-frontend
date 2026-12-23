# Criterios de aceptación — 7. Indicadores del mes en Reportes (paquete 7.3.2)

Estado: Aprobado (2026-12-18), modo ligero (pantalla de solo lectura, sin cálculos del cliente). Las decisiones D1 a D12 del final están decididas con la opción recomendada, incluida D11 (el tester agrega la simulación del adaptador nuevo a las pruebas existentes de Reportes).

Cubre RF-43 (indicadores del mes: ingreso propio y dinero recibido por separado, porcentaje del ingreso comprometido en egresos y porcentaje ahorrado) en el frontend. Aceptación de la EDT: el usuario ve en Reportes cuánto ingresó por su cuenta, cuánto recibió prestado, cuánto gastó de ese ingreso y cuánto ahorró, sin que el frontend calcule nada.

**Dónde va (decisión del desarrollador, 2026-12-18, opción A):** un bloque «Indicadores del mes» en la pantalla de Reportes (`app/reports.tsx`), **solo en la pestaña "Mes"** y con el mismo mes del selector. En la pestaña "Rango" el bloque no se pide ni se muestra (el endpoint solo acepta un mes). No se toca el Inicio (es una lista provisional; el Inicio real es otro paquete).

**Fuera de este paquete:** el Inicio y su selector de mes o rango; indicadores por rango (haría falta `from` y `to` en el endpoint, un cambio aparte); que Ahorro, Recomendaciones y Presupuesto usen el ingreso neto (la pantalla "Meta de ahorro" calcula con el ingreso sin aportes; pasarla al neto sería un cambio aparte que se pide al backend); barra de navegación, menú "Más" y barra lateral de escritorio; marcar o separar en Movimientos qué viene de aportes. Colores, tamaños, áreas de toque de 44 px, contraste, foco, solo tokens del tema, sin emojis ni degradados, y modo claro y oscuro: revisión visual, no se prueban con Jest.

**Fuentes:** RF-43, `coordination/contracts/indicadores.md` (implementado en el PR #104 del backend, incluida su sección «Observaciones del front»), ADR-014 (dinero recibido aparte), `criteria/03-reportes-dashboard.md` (selector de mes, pestañas y estados de las tarjetas), `criteria/07-income-contributions.md` (aportes y formato de textos), `app/reports.tsx` y los componentes de `components/reports/`. **No hay frame en Figma para este bloque** (el Inicio de Figma es anterior a ADR-014): la estructura del bloque es una propuesta (D1 a D8), no un diseño aprobado. Los textos que no vienen de un frame existente son propuestas y quedan aprobados con el criterio.

**Reglas que no cambian:**
- RNF-11: la app no suma, resta ni calcula montos ni porcentajes; muestra lo que llega y solo redondea al mostrar. Los únicos cálculos permitidos son de presentación: redondear, y comparar un valor del servidor con otro (o con 0 o 100) para decidir una frase (CA-RF43-F09, F11, F14 y F16).
- Los préstamos y avances (`borrowedMoney`) se muestran **siempre aparte** y nunca se llaman «ingreso» (ADR-014).
- Un porcentaje `null` significa «sin base» y **nunca** se muestra como 0 %.
- Los porcentajes no se redondean en el servidor: el cliente los redondea. `committedPercentage` puede pasar de 100 y `savedPercentage` puede ser negativo.
- El `401` lo resuelve el cliente HTTP: cierra la sesión y la app vuelve al login, sin aviso propio. Los avisos de error nunca muestran el `message` del servidor.
- La carga y el error del bloque son suyos: no afectan a las otras cuatro tarjetas de Reportes ni al revés.

**Interfaz pública propuesta** (los nombres son el contrato con las pruebas; el resto lo decide quien implementa):
- Adaptador nuevo `lib/api/indicators.ts` (sobre `authenticatedRequest`): tipo `Indicators` (`{ period, ownIncome, deductedContributions, netOwnIncome, borrowedMoney, expenses, savings, committedPercentage, savedPercentage }`, con los dos porcentajes `number | null`) y `getIndicators(month?)`.
- Componente nuevo `components/reports/indicators-panel.tsx`, `IndicatorsPanel`, con la prop `month` (`YYYY-MM`); la pantalla `app/reports.tsx` lo monta solo en modo "Mes".

**Convención de las pruebas:** hoy es el 18 de diciembre de 2026 (reloj simulado), así que el mes actual de Reportes es "Diciembre 2026". El adaptador `getIndicators` se simula en las pruebas de pantalla (y la prueba de la pantalla simula también los adaptadores de las otras tarjetas, como hoy); el adaptador se prueba simulando `fetch`.

**Datos de ejemplo** (`getIndicators('2026-12')`):

| Ejemplo | `ownIncome` | `deductedContributions` | `netOwnIncome` | `borrowedMoney` | `expenses` | `savings` | `committedPercentage` | `savedPercentage` |
|---|---|---|---|---|---|---|---|---|
| A. Con aportes y dinero recibido | 3500000 | 255660 | 3244340 | 1000000 | 2000000 | 1244340 | 61,648 | 38,352 |
| B. Sin aportes ni dinero recibido | 3000000 | 0 | 3000000 | 0 | 2550000 | 450000 | 85 | 15 |
| C. Mes vacío | 0 | 0 | 0 | 0 | 0 | 0 | `null` | `null` |

---

# RF-43 — Dónde se ve y qué mes pide

### CA-RF43-F01 — En modo "Mes" aparece el bloque y pide el mes del selector

- **Dado** una sesión vigente, que hoy es el 18 de diciembre de 2026 y la pantalla Reportes en la pestaña "Mes"
- **Cuando** el usuario la abre
- **Entonces** ve el bloque con el título "Indicadores del mes" encima de "Ingresos vs egresos" (D1) y se llama una sola vez a `getIndicators('2026-12')`.
- **Y** las otras tarjetas de Reportes no cambian ni cambian sus consultas: siguen pidiendo lo que piden hoy.
- **Y** la solicitud lleva siempre el mes de forma explícita (nunca sin `month`), igual que las otras tarjetas.

> Cambia en el paquete #123 (`07-indicators-rango.md`): en «Rango» el bloque ya no desaparece; es «Indicadores del periodo» con los indicadores del rango (no se piden los del mes).

### CA-RF43-F02 — En modo "Rango" no se pide ni se muestra

- **Dado** la pantalla en "Mes" con el bloque cargado
- **Cuando** el usuario toca la pestaña "Rango"
- **Entonces** el bloque "Indicadores del mes" desaparece, sin mensaje ni espacio vacío (D10), y no se hace ninguna consulta de indicadores; tampoco al cambiar "Desde" o "Hasta".
- **Y** si pasa a "Rango" y no vuelve a "Mes", después de la consulta del primer momento (la pantalla abre en "Mes") no se hace ninguna consulta de indicadores más.
- **Y** al volver a "Mes" ve el mes que había elegido (CA-RF14-14) y el bloque se vuelve a pedir para ese mes, mostrando el indicador de carga mientras llega.

### CA-RF43-F03 — Al cambiar de mes se pide el nuevo y no se ven cifras del anterior

- **Dado** el bloque cargado con "Diciembre 2026"
- **Cuando** el usuario toca "Mes anterior"
- **Entonces** se llama a `getIndicators('2026-11')`, el bloque muestra su indicador de carga (no las cifras de diciembre como si fueran de noviembre) y después las de noviembre.
- **Y** como el selector no pasa del mes actual (CA-RF14-05), nunca se pide un mes futuro: "Mes siguiente" sigue deshabilitado en "Diciembre 2026".

### CA-RF43-F04 — Gana siempre la última petición

- **Dado** que se pidió `2026-11` y, antes de que responda, el usuario cambió a `2026-10`
- **Cuando** la respuesta de noviembre llega después que la de octubre (o llega al final)
- **Entonces** el bloque sigue mostrando solo las cifras de octubre.
- **Y** un error de la petición vieja tampoco reemplaza lo que se ve; ni una respuesta vieja pisa un error vigente.

### CA-RF43-F05 — El bloque no mezcla ni cambia las otras tarjetas

- **Dado** el bloque cargado y las otras cuatro tarjetas
- **Cuando** el usuario ve la pantalla
- **Entonces** "Ingresos vs egresos" sigue sin mostrar "Dinero recibido" ni los demás totales (CA-RF17-31 no cambia); el bloque tampoco los repite como gráfica.
- **Y** si el bloque falla, las otras cuatro tarjetas se ven con sus datos; y si una de las otras falla, el bloque se ve con sus datos.
- **Y** "Reintentar" de otra tarjeta no vuelve a pedir los indicadores (ni al revés, CA-RF43-F08).

---

# RF-43 — Estados

### CA-RF43-F06 — Mientras carga (incluye el arranque en frío)

- **Dado** que el backend aún no responde (RNF-02)
- **Cuando** el usuario ve el bloque
- **Entonces** ve el título "Indicadores del mes" y el indicador "Cargando tus indicadores"; no ve filas, ni el aviso de vacío, ni errores.
- **Y** el selector de mes y las pestañas siguen usables mientras carga.

### CA-RF43-F07 — Si falla, avisa en lenguaje sencillo

- **Dado** que `getIndicators` falla
- **Cuando** termina
- **Entonces** ve el título y, sin filas, un aviso (`role="alert"`) con "Reintentar":

| Fallo | Qué ve |
|---|---|
| sin conexión (incluida una respuesta que no es JSON) | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `400` `VALIDATION_ERROR`, `500` (o cualquier otro error del servidor) | "No pudimos cargar tus indicadores. Inténtalo de nuevo en unos minutos." |

- **Y** nunca ve el `message` del servidor (en `VALIDATION_ERROR` es un arreglo y a veces está en inglés) ni un código técnico.
- **Y** con un `401` (`INVALID_SESSION`) la sesión se cierra y la app vuelve al login, sin aviso propio en el bloque.

### CA-RF43-F08 — "Reintentar" vuelve a pedir solo los indicadores, una vez

- **Dado** el bloque con su aviso de error y las otras tarjetas ya cargadas
- **Cuando** el usuario toca "Reintentar" (aunque lo toque dos veces seguidas)
- **Entonces** el aviso desaparece, ve el indicador de carga, se hace una sola consulta `getIndicators` con el mes que muestra el selector en ese momento (si cambió de mes mientras tanto, ese mes), y las otras tarjetas no consultan de nuevo ni vuelven a su indicador.
- **Y** si ahora responde, ve las filas.

### CA-RF43-F09 — Mes sin datos

- **Dado** que el backend responde `200` con el ejemplo C (todo en 0 y los dos porcentajes `null`)
- **Cuando** termina de cargar
- **Entonces** ve el título y "No hay movimientos en este periodo." (el mismo texto de las otras tarjetas, D8), sin filas, sin "0 %", sin `NaN` y sin error.
- **Y** el aviso de vacío sale cuando `ownIncome`, `borrowedMoney` y `expenses` son 0; si cualquiera de los tres es distinto de cero, ve las filas (CA-RF43-F14 y F15). Es una comparación de presentación con 0, no un cálculo.

---

# RF-43 — Qué muestra

### CA-RF43-F10 — Sin aportes: ingreso, lo que salió, lo que quedó y los dos porcentajes

- **Dado** el ejemplo B (sin aportes ni dinero recibido)
- **Cuando** termina de cargar
- **Entonces** ve, en este orden (D2): "Ingreso propio" "$ 3.000.000"; "Lo que salió" "$ 2.550.000"; "Te quedó este mes" "$ 450.000"; "Gastado de tu ingreso" "85 %"; "Ahorrado de tu ingreso" "15 %". Cada cifra está en la misma fila que su etiqueta.
- **Y** no ve "Aportes descontados", "Ingreso neto" ni "Dinero recibido": con 0 en `deductedContributions` no se muestra la diferencia entre bruto y neto (D2) y con 0 en `borrowedMoney` no hay fila de dinero recibido (D3).

### CA-RF43-F11 — Con aportes: explica la diferencia entre ingreso propio e ingreso neto

- **Dado** el ejemplo A (`deductedContributions` 255660)
- **Cuando** termina de cargar
- **Entonces** ve "Ingreso propio" "$ 3.500.000", "Aportes descontados" "$ 255.660" e "Ingreso neto" "$ 3.244.340", y la nota "Los aportes de seguridad social se descuentan de tu ingreso propio. Los porcentajes se calculan sobre tu ingreso neto. Ya están tomados en cuenta: no necesitas registrarlos como egreso." (D9).
- **Y** las cifras son las del servidor: la app no resta `deductedContributions` de `ownIncome` (con un ejemplo donde `netOwnIncome` no cuadra con la resta, por ejemplo 3244000, ve "$ 3.244.000").
- **Y** el bloque no sugiere en ningún lugar registrar el pago de la PILA como egreso ni lleva a registrar un egreso.
- **Y** la nota y las filas de aportes salen exactamente cuando `deductedContributions` es mayor que 0 (comparación de presentación con 0).

### CA-RF43-F12 — Dinero recibido siempre aparte y nunca como ingreso

- **Dado** el ejemplo A (`borrowedMoney` 1000000)
- **Cuando** termina de cargar
- **Entonces** ve, al final del bloque y separado de las filas de ingreso (D2), "Dinero recibido" "$ 1.000.000" con la nota "Préstamos y avances. No cuenta como ingreso propio."
- **Y** en ningún texto del bloque el dinero recibido se llama "ingreso" ni se suma al "Ingreso propio", al "Ingreso neto" ni a "Te quedó este mes" (ADR-014).
- **Y** con `borrowedMoney` 0 la fila no aparece (D3).

### CA-RF43-F13 — "Lo que salió" no se confunde con "Egresos"

- **Dado** que el bloque y la tarjeta "Ingresos vs egresos" están en la misma pantalla
- **Cuando** el usuario lee el bloque
- **Entonces** la fila se llama "Lo que salió" con la ayuda "Incluye lo que pagaste de tarjetas y a tus deudas." y no se llama "Egresos": el total del bloque (`expenses`: egresos, pagos de tarjeta y abonos a deudas) puede ser distinto del de la barra "Egresos" y no debe verse como el mismo número con dos nombres (D5).

### CA-RF43-F14 — Un solo "ahorro del mes": el neto, sin dos cifras distintas

- **Dado** el ejemplo A y la pantalla Reportes
- **Cuando** el usuario ve el bloque
- **Entonces** la cifra de ahorro es `savings` (neto de aportes), rotulada "Te quedó este mes" (D4), y es la única cifra de ahorro de la pantalla: no se llama a `getSavingsProgress` ni se muestra `monthSavings` ni el texto "Ahorro de este mes" en Reportes.
- **Y** con `deductedContributions` mayor que 0 ve también la nota "Aquí tu ahorro se calcula con tu ingreso neto. En «Meta de ahorro» se calcula con tu ingreso sin aportes."; con 0 (ejemplo B) no la ve, porque las dos cifras coinciden.

### CA-RF43-F15 — Los porcentajes se redondean al mostrar

- **Dado** el ejemplo A (`committedPercentage` 61,648 y `savedPercentage` 38,352)
- **Cuando** termina de cargar
- **Entonces** ve "Gastado de tu ingreso" "62 %" y "Ahorrado de tu ingreso" "38 %" (enteros, D6): el cliente redondea.
- **Y** con 33,333 y 66,667 ve "33 %" y "67 %"; con 99,5 ve "100 %".
- **Y** un valor entre -0,5 y 0 (por ejemplo -0,4) se ve "0 %", nunca "-0 %".
- **Y** los montos con decimales también se redondean al peso al mostrar (2000000,4 se ve "$ 2.000.000") y un cero nunca lleva signo.

### CA-RF43-F16 — Gastó más de lo que ingresó

- **Dado** que `netOwnIncome` es 2000000, `expenses` 2500000, `committedPercentage` 125 y `savedPercentage` -25
- **Cuando** termina de cargar
- **Entonces** ve "Gastado de tu ingreso" "125 %" (sin tope en 100), "Ahorrado de tu ingreso" "-25 %", "Te quedó este mes" "-$ 500.000" y la frase "Este mes gastaste más de lo que ganaste."
- **Y** la frase aparece solo cuando `committedPercentage` es mayor que 100 (comparación de presentación); con exactamente 100 o menos no aparece.

### CA-RF43-F17 — Porcentaje 0 con base no es "sin base"

- **Dado** que `netOwnIncome` es 3000000, `expenses` 0, `committedPercentage` 0 y `savedPercentage` 100
- **Cuando** termina de cargar
- **Entonces** ve "Gastado de tu ingreso" "0 %" y "Ahorrado de tu ingreso" "100 %", sin la frase de CA-RF43-F16: un 0 real se muestra como 0 %.

### CA-RF43-F18 — Sin base (`null`): nunca "0 %"

- **Dado** que los dos porcentajes llegan `null` y `ownIncome` o `expenses` no son 0 (por ejemplo `ownIncome` 0 y `expenses` 500000, o aportes que se llevan todo el ingreso)
- **Cuando** termina de cargar
- **Entonces** no ve "Gastado de tu ingreso" ni "Ahorrado de tu ingreso" ni ningún "0 %"; en su lugar ve "Sin ingreso este mes, no podemos calcular los porcentajes." (D7). Los montos que sí llegan se siguen mostrando ("Lo que salió" "$ 500.000", "Te quedó este mes" "-$ 500.000").
- **Y** si solo uno de los dos llegara `null` (no pasa hoy), solo ese se oculta y el otro se muestra.

### CA-RF43-F19 — Solo dinero recibido, sin ingreso propio

- **Dado** que `ownIncome` es 0, `borrowedMoney` 800000, `expenses` 0, `savings` 0 y los dos porcentajes `null`
- **Cuando** termina de cargar
- **Entonces** ve "Ingreso propio" "$ 0", "Lo que salió" "$ 0", "Te quedó este mes" "$ 0", el texto de sin base (CA-RF43-F18) y, aparte, "Dinero recibido" "$ 800.000"; no ve el aviso de mes vacío ni ninguna fila de ingreso con ese dinero.

### CA-RF43-F20 — Las cifras son las del servidor, sin cálculos del cliente

- **Dado** un ejemplo en el que `savings` no es `netOwnIncome` menos `expenses` y los porcentajes no cuadran con los montos (por ejemplo `savings` 100, `netOwnIncome` 1000, `expenses` 400, `committedPercentage` 10, `savedPercentage` 90)
- **Cuando** termina de cargar
- **Entonces** ve "$ 100", "10 %" y "90 %" tal como llegaron: la app no vuelve a calcular ninguno.

---

# RF-43 — Accesibilidad e idioma

### CA-RF43-F21 — Lectura en voz alta

- **Dado** el bloque cargado
- **Cuando** un lector de pantalla lo recorre
- **Entonces** el título "Indicadores del mes" se anuncia como encabezado, y cada fila se lee como una sola frase con su etiqueta y su valor ("Ingreso propio, $ 3.500.000"; "Gastado de tu ingreso, 62 %"; "Te quedó este mes, -$ 500.000"), no como dos textos sueltos.
- **Y** el indicador de carga se anuncia con "Cargando tus indicadores" y el aviso de error como alerta.

### CA-RF43-F22 — En inglés

- **Dado** un dispositivo en inglés
- **Cuando** ve el bloque
- **Entonces** todos los textos salen en inglés, sin ninguno en español:

| Español | Inglés |
|---|---|
| Indicadores del mes | This month's indicators |
| Cargando tus indicadores | Loading your indicators |
| No pudimos cargar tus indicadores. Inténtalo de nuevo en unos minutos. | We couldn't load your indicators. Try again in a few minutes. |
| Ingreso propio | Own income |
| Aportes descontados | Contributions deducted |
| Ingreso neto | Net income |
| Los aportes de seguridad social se descuentan de tu ingreso propio. Los porcentajes se calculan sobre tu ingreso neto. Ya están tomados en cuenta: no necesitas registrarlos como egreso. | Your social security contributions are deducted from your own income. Percentages are based on your net income. They are already counted: you don't need to record them as an expense. |
| Lo que salió / Incluye lo que pagaste de tarjetas y a tus deudas. | Money out / Includes what you paid on cards and toward your debts. |
| Te quedó este mes | Left this month |
| Gastado de tu ingreso / Ahorrado de tu ingreso | Spent of your income / Saved of your income |
| Este mes gastaste más de lo que ganaste. | This month you spent more than you earned. |
| Sin ingreso este mes, no podemos calcular los porcentajes. | With no income this month, we can't calculate the percentages. |
| Dinero recibido / Préstamos y avances. No cuenta como ingreso propio. | Money received / Loans and advances. It does not count as your own income. |
| Aquí tu ahorro se calcula con tu ingreso neto. En «Meta de ahorro» se calcula con tu ingreso sin aportes. | Here your savings are calculated with your net income. In "Savings goal" they are calculated with your income before contributions. |

- **Y** el porcentaje se ve "62 %" en español y "62%" en inglés (D6); los montos siguen el formato de pesos de la app, sin decimales.
- **Y** "No hay movimientos en este periodo.", "Reintentar" y los textos de conexión son los que la app ya tiene en los dos idiomas.

### CA-RF43-F23 — Sin emojis y una sola columna

- **Dado** el bloque en cualquier ancho
- **Cuando** el usuario lo ve
- **Entonces** no hay emojis ni íconos de texto en sus filas, y vive en la misma columna centrada de Reportes (revisión visual; el diseño de escritorio de Reportes llega con la barra lateral).

---

# RF-43 — Adaptador `getIndicators`

### CA-RF43-F24 — Con un mes se pide ese mes

- **Dado** una sesión vigente
- **Cuando** se llama a `getIndicators('2026-12')`
- **Entonces** se hace `GET /indicators?month=2026-12` con el JWT propio y `X-Time-Zone` con la zona del dispositivo, sin cuerpo y **sin** `Idempotency-Key` (es una lectura repetible).

### CA-RF43-F25 — Sin mes no hay parámetros

- **Dado** una sesión vigente
- **Cuando** se llama a `getIndicators()` sin mes
- **Entonces** se hace `GET /indicators` sin parámetros de consulta (el backend usa el mes actual de la zona del usuario).

### CA-RF43-F26 — La respuesta llega tal cual

- **Dado** que el backend responde `200` con las nueve claves, por ejemplo `ownIncome` 3500000,4, `committedPercentage` 61,648 y `savedPercentage` `null`
- **Cuando** el adaptador devuelve el resultado
- **Entonces** entrega las nueve claves con los mismos valores, sin redondear ni recalcular nada, y el `null` llega como `null` (no como 0).

### CA-RF43-F27 — Errores

- **Dado** una sesión vigente
- **Cuando** el backend responde un error o no responde
- **Entonces** `400` `VALIDATION_ERROR` llega como `ApiError` con su estado, su `code` y su `message` (el arreglo unido con coma); `500` `INTERNAL_ERROR` como `ApiError` con su estado; y sin conexión (o una respuesta que no es JSON, como un `502` del hosting) como `NetworkError`.

### CA-RF43-F28 — Un 401 cierra la sesión

- **Dado** que el backend responde `401` `INVALID_SESSION`
- **Cuando** se llama a `getIndicators`
- **Entonces** se cierra la sesión local y quien llamó recibe un `ApiError` con estado `401`.
- **Y** si ya no hay sesión (o venció localmente), no se llama al backend.

---

## Decisiones propuestas (pendientes de aprobación del desarrollador)

Cada decisión trae lo que el Figma, el contrato o el RF dicen y las opciones. Los criterios ya están escritos con la **Recomendada**.

> Decidido (2026-12-18, opción recomendada): **D1 — Dónde va el bloque dentro de Reportes (no hay frame).**
> (a) **Recomendada:** primero, encima de "Ingresos vs egresos": es el resumen numérico que el RF-20 pide y que Reportes aún no tiene, y lo primero que se lee es cuánto ingresó, gastó y le quedó (CA-RF43-F01).
> (b) Al final, debajo de "Comparar meses": no desplaza lo que ya existe, pero el resumen queda lejos.
> (c) Entre "Ingresos vs egresos" y "Egresos por categoría": parte la lectura de las gráficas.

> Decidido (2026-12-18, opción recomendada): **D2 — Filas y orden del bloque.** El contrato trae nueve claves y el RF pide ingreso propio y dinero recibido por separado.
> (a) **Recomendada:** (1) "Ingreso propio"; solo si `deductedContributions` > 0, "Aportes descontados" e "Ingreso neto" y su nota; (2) "Lo que salió"; (3) "Te quedó este mes"; (4) "Gastado de tu ingreso" y "Ahorrado de tu ingreso" (o la frase de sin base); (5) al final y aparte, "Dinero recibido" si es mayor que 0, con su nota. Más la frase de gastar de más y la nota de dos cifras de ahorro cuando corresponden (CA-RF43-F10 a F20).
> (b) Mostrar siempre "Ingreso neto", también sin aportes (igual al ingreso propio): una fila repetida que confunde a quien no tiene aportes.
> (c) Poner "Dinero recibido" justo debajo de "Ingreso propio": se acerca al ingreso y contradice la separación de ADR-014.

> Decidido (2026-12-18, opción recomendada): **D3 — "Dinero recibido" cuando es 0.**
> (a) **Recomendada:** no mostrar la fila: casi nadie lo tiene cada mes y una fila en $ 0 es ruido; sigue siendo siempre aparte cuando existe (CA-RF43-F10 y F12).
> (b) Mostrarla siempre, también en $ 0: enseña que existe, pero ocupa espacio.

> Decidido (2026-12-18, opción recomendada): **D4 — Qué cifra de ahorro se muestra y cómo se rotula** (el contrato pide decidirlo aquí). `savings` (neto) de este endpoint y `monthSavings` (bruto) de `/savings/progress`, que usa la pantalla "Meta de ahorro", difieren solo con aportes activos; Reportes hoy no muestra ahorro.
> (a) **Recomendada:** Reportes muestra solo `savings` (neto) con la etiqueta "Te quedó este mes" (sin la palabra "ahorro" para no competir con "Ahorro de este mes" de Meta de ahorro) y no llama a `/savings/progress`. Con aportes activos, una nota dice que aquí se usa el ingreso neto y que "Meta de ahorro" usa el ingreso sin aportes (CA-RF43-F14). Si "Meta de ahorro" debe pasar al neto, es un cambio aparte que se pide al backend; la nota no lo menciona.
> (b) Rotularla "Ahorro del mes" y dejar que las dos pantallas se contradigan: es lo que el contrato pide evitar.
> (c) Mostrar `monthSavings` (bruto) en Reportes: obliga a pedir también `/savings/progress`, y contradice los porcentajes del bloque, que son sobre el neto.

> Decidido (2026-12-18, opción recomendada): **D5 — Cómo rotular `expenses`.** El contrato dice que es el mismo `expenses` de `/savings/progress` (egresos, pagos de tarjeta y abonos a deudas) y no el de `/reports/period` (el de la barra "Egresos"): los dos números pueden ser distintos en la misma pantalla.
> (a) **Recomendada:** "Lo que salió", con la ayuda "Incluye lo que pagaste de tarjetas y a tus deudas." (CA-RF43-F13).
> (b) "Egresos": coincide con el vocabulario del RF, pero muestra dos "Egresos" distintos en una pantalla.
> (c) Pedir al backend que `GET /reports/period` use la misma definición: cambio de contrato, fuera del paquete.

> Decidido (2026-12-18, opción recomendada): **D6 — Cómo se presentan los porcentajes.** El RF los llama "comprometido" y "ahorrado".
> (a) **Recomendada:** filas con etiqueta "Gastado de tu ingreso" y "Ahorrado de tu ingreso" (lenguaje cotidiano, RNF-04; "comprometido" no lo es), enteros ("62 %"), con un espacio antes del % en español y sin él en inglés; sin barra ni gráfica. Los dos se muestran aunque sumen 100 porque el contrato los entrega a ambos.
> (b) Con un decimal ("61,6 %"): más fiel, pero más ruido para quien no lleva contabilidad.
> (c) Solo "Gastado de tu ingreso", porque el otro es su complemento: se pierde la lectura del ahorro como porcentaje.

> Decidido (2026-12-18, opción recomendada): **D7 — Texto cuando los porcentajes llegan `null`.**
> (a) **Recomendada:** "Sin ingreso este mes, no podemos calcular los porcentajes.", un solo texto para todos los casos sin base (mes sin ingreso propio, solo dinero recibido, aportes que se llevan todo el ingreso) (CA-RF43-F18).
> (b) Dos textos según el caso (sin ingreso propio / aportes que se lo llevan todo): más preciso, pero el cliente tendría que deducir el caso comparando `ownIncome` con 0 y `deductedContributions`; no lo justifica.

> Decidido (2026-12-18, opción recomendada): **D8 — Mes vacío.**
> (a) **Recomendada:** el mismo texto de las otras tarjetas, "No hay movimientos en este periodo.", sin filas (CA-RF43-F09); el mes se considera vacío cuando `ownIncome`, `borrowedMoney` y `expenses` son 0.
> (b) Mostrar las filas con ceros y el texto de sin base: más fiel al servidor, pero cinco filas en $ 0 no dicen nada.

> Decidido (2026-12-18, opción recomendada): **D9 — La nota de los aportes y el pago de la PILA.** El contrato pide que la pantalla evite sugerir registrar el pago de la PILA como egreso (los aportes se contarían dos veces).
> (a) **Recomendada:** además de no sugerirlo, la nota lo previene: "Ya están tomados en cuenta: no necesitas registrarlos como egreso." (CA-RF43-F11). Es un texto que va más allá de lo que el contrato exige.
> (b) Solo no sugerirlo (quitar esa frase): menos texto, pero el usuario que ve "Aportes descontados" puede duplicarlos por su cuenta.

> Decidido (2026-12-18, opción recomendada): **D10 — Qué ve el usuario en la pestaña "Rango".**
> (a) **Recomendada:** nada del bloque, sin aviso ni espacio (como CA-RF20-03: lo que no existe no se dibuja) (CA-RF43-F02).
> (b) Una línea "Los indicadores se ven por mes.": explica la ausencia, pero añade un texto que casi nadie busca.

> Decidido (2026-12-18, opción recomendada): **D11 — Las pruebas existentes de Reportes.** `reports-screen.test.tsx` e `idioma-reportes.test.tsx` simulan solo `@/lib/api/reports`; con el bloque nuevo, `app/reports.tsx` llamaría al adaptador de indicadores sin simular y mostraría un error de red que sus expectativas ("no ve avisos de error") no esperan.
> (a) **Recomendada:** el tester agrega a esas dos pruebas la simulación de `@/lib/api/indicators` (una respuesta cualquiera), sin cambiar nada de lo que esperan, y con tu aprobación.
> (b) Que el implementador lo resuelva: no puede, no toca pruebas.

> Decidido (2026-12-18, opción recomendada): **D12 — Contrato y estado del contrato.** El contrato está implementado y no tiene huecos; solo queda confirmar al backend, sin bloquear, que los nueve campos llegan como números (y `null` en los dos porcentajes) y que un mes sin datos responde `200`. Estos criterios lo suponen.

**Huecos entre el Figma, el contrato y el RF** (solo para que el desarrollador los conozca):
- No hay frame para este bloque: el frame "Origen de tus ingresos" de la sección 05 (ingreso propio contra préstamos o avances, % comprometido y % ahorrado) es el más cercano y no se usa tal cual por falta de datos del diseño; si el desarrollador pasa una captura, se ajustan D1 a D7.
- El RF-43 llama "comprometido" y "ahorrado" a los porcentajes; la propuesta usa palabras de todos los días (RNF-04).
- Con un mes sin aportes (`deductedContributions` 0), neto y bruto son iguales y por eso no se muestran dos filas.

## Resumen

- Criterios: 28 (CA-RF43-F01 a F28): dónde y qué mes 5 (F01 a F05), estados 4 (F06 a F09), qué muestra 11 (F10 a F20), accesibilidad e idioma 3 (F21 a F23), adaptador 5 (F24 a F28).
- Decisiones: D1 a D12, decididas con la opción recomendada; las que más cambian lo que se ve son D1 (posición), D4 (cuál ahorro y cómo se rotula), D5 (cómo rotular `expenses`) y D9 (la nota de los aportes).
- Cambios que pide a código existente: `app/reports.tsx` monta `IndicatorsPanel` solo en modo "Mes"; textos nuevos en `lib/domain/texts.ts` (los de CA-RF43-F22); las pruebas existentes de Reportes necesitan simular el adaptador nuevo (D11).
