# Criterios de aceptación — Deuda total en el Inicio y en Reportes · issue #134

Estado: Aprobado (decisiones D1 a D5 y D8 por delegación del desarrollador en el arquitecto; D6, D7 y D9 a D12 del tester, aprobadas por el arquitecto; D13 decidida por el arquitecto tras la puerta A). Paquete #134, modo aislado (dinero).

Cumple RF-48 (provisional), RNF-04 (lenguaje cotidiano), RNF-11 (el frontend no calcula) y RNF-12. Parte de #131: ya existe `getDebtSummary()` en `@/lib/api/debt-summary` (`GET /debt-summary` → `{ cards, loans, total }`, sin redondear, ya sumado por el backend) y tiene sus pruebas (`api-debt-summary.test.ts`, CA-RF48-F01 a F03). Diseño de referencia: `docs/ui/figma/reports-desktop-37-836.jpg` (solo la tarjeta «Deuda total»; el resto de ese marco, incluido «Presupuesto del mes», queda fuera) y `docs/ui/figma/home-mobile-month-37-517.png` (tarjeta «Deuda pendiente»).

**Numeración:** serie CA-RF48-G (la F es la de #131; la 01 a 83 es la del backend).

Hoy el Inicio muestra «Deuda pendiente» con dos enlaces y sin montos (CA-RF20-20) y Reportes no habla de deuda. Con este paquete ambos muestran lo que el backend ya sumó: cuánto se debe en tarjetas, cuánto en préstamos y el total. Nada se calcula en el cliente: solo se redondea al peso al mostrar (`$ 7.850.000` para `7850000`).

## Decisiones

- **D1 — Decidido.** Inicio, modo Mes, móvil y escritorio: la tarjeta «Deuda pendiente» muestra el total (`total`) y, debajo, «Tarjetas $ X» y «Préstamos $ Y», con la nota «Incluye los intereses de las cuotas futuras.». Los enlaces «Ver tarjetas» y «Ver préstamos» siguen igual (CA-RF20-20: enlaces con ese nombre, el texto visible «Tarjetas» y «Préstamos» sale dos veces —la fila de la cifra y el acceso—, abren `/cards` y `/loans`). Modo Rango: sin cambios (no hay tarjeta).
- **D2 — Decidido.** Reportes, pestaña «Mes» (móvil y escritorio): tarjeta nueva «Deuda total» con «Tarjetas», «Préstamos» y «Total», y el subtítulo «A hoy, sin importar el mes elegido.». No cambia al cambiar de mes. No aparece en «Rango».
- **D3 — Decidido.** Cada tarjeta de deuda carga y falla por su cuenta: indicador propio; aviso corto con «Reintentar» que solo repite esa consulta; un 401 no da aviso propio (la sesión expira como en el resto de la app). Se vuelve a pedir al recuperar el foco, sin ocultar el resto. Deuda 0 se muestra «$ 0», no es un estado vacío.
- **D4 — Decidido.** Sin cálculos en el cliente: el total es el `total` del backend (aunque no coincida con la suma de las otras dos por redondeo); solo se redondea al mostrar.
- **D5 — Decidido.** Textos: «Deuda total» / «Total debt», «Tarjetas» / «Cards» y «Préstamos» / «Loans» (ya existen), «Incluye los intereses de las cuotas futuras.» / «Includes interest on future installments.», «A hoy, sin importar el mes elegido.» / «As of today, whatever month you pick.». Accesibilidad: cada cifra se lee como «etiqueta, valor»; los títulos son encabezados.
- **D8 — Decidido.** La tarjeta del Inicio solo vive en el modo Mes de la vista completa: en el esqueleto de la primera carga, en el estado vacío general y en el modo Rango no se ve ni se pide `/debt-summary`.

### Decisiones del tester (aprobadas por el arquitecto)

- **D6 — Nombre del hook.** `useDebtSummary()` en `@/lib/hooks/use-debt-summary`, sin argumentos, lo usan el Inicio y Reportes. Devuelve `{ data, loading, retrying, failure, reload }` como `useRemoteResource`: `data` es `{ cards, loans, total }` tal cual lo da el adaptador; `failure` es `{ message, retry: true }` (o `null`); `reload()` repite la consulta. Pide al montar y cada vez que la pantalla recupera el foco (`useFocusEffect`); **no** depende del mes elegido.
- **D7 — Textos nuevos que D5 no listó.** Mientras carga: «Cargando tu deuda» / «Loading your debt» (nombre accesible del indicador). Si falla: «No pudimos cargar tu deuda. Inténtalo de nuevo en unos minutos.» / «We couldn't load your debt. Try again in a few minutes.»; sin conexión, el aviso de siempre («No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.»). El botón de reintento se llama «Reintentar deuda» / «Retry debt» (nombre accesible; el texto visible sigue siendo «Reintentar»), tanto en el Inicio como en Reportes, para que no se confunda con el «Reintentar» de las otras tarjetas. La etiqueta del total en las dos pantallas es «Total» / «Total».
- **D9 — Los enlaces no desaparecen.** En el Inicio, «Ver tarjetas» y «Ver préstamos» se ven siempre (también mientras la deuda carga o si falla): son navegación, no cifras. Lo mismo la nota: solo se ve con las cifras.
- **D10 — Orden en el Inicio.** Dentro de «Deuda pendiente», de arriba abajo: el título, el total, «Tarjetas» y «Préstamos» con sus montos, la nota y, al final, los dos enlaces. El total va como cifra grande (como «Balance del mes») y se lee «Total, $ 7.850.000».
- **D11 — Lugar en Reportes.** En «Mes» la tarjeta «Deuda total» va después de las demás tarjetas del mes (al final en móvil; en escritorio, en la última celda de la cuadrícula, como en el Figma). No cambia nada de las otras.
- **D12 — La tarjeta de Reportes se pide aunque otras fallen.** Cada tarjeta es independiente en las dos pantallas.

- **D13 — Decidido (arquitecto, puerta A).** La tarjeta «Deuda total» de Reportes muestra también la nota «Incluye los intereses de las cuotas futuras.» (contrato §1: deuda comprometida), además del subtítulo «A hoy, sin importar el mes elegido.». La nota solo se ve con las cifras.

## Pruebas vigentes que cambian con este paquete (CAMBIA con #134)

| Criterio vigente | Qué cambia |
|---|---|
| CA-RF20-03 «no dibuja las tarjetas que aún no existen» (`reports-screen.test.tsx`) | Se quita solo la exigencia de que Reportes no muestre «Deuda total»: la tarjeta existe (CA-RF48-G15). «Método de pago», «Presupuesto del mes» y «próximamente» siguen sin verse. |
| CA-RF20-58 «el modo Mes sale en inglés» (`home-english.test.tsx`) | «Cards» y «Loans» salen dos veces (cifra y acceso), no una. |
| CA-RF20-20 «Deuda pendiente muestra solo los accesos, sin montos ni consultas» (`home-layout.test.tsx`) | Ahora la tarjeta muestra el total, «Tarjetas $ …», «Préstamos $ …» y la nota (CA-RF48-G05), y el Inicio pide `GET /debt-summary` (nunca `/cards` ni `/debts`). Los enlaces y su destino no cambian. |
| CA-RF20-12 «el Inicio no pide nada que no sea de sus cinco consultas» (`home-states.test.tsx`) | La lista de rutas conocidas suma `/debt-summary`. |
| Simulaciones de `expo-router` de las suites que dibujan Reportes (`reports-screen`, `reports-desktop`, `indicators-reports`, `indicators-range-reports`, `language-indicators-range`, `idioma-reportes`, `idioma-movimientos`, `idioma-espanol`) | Suman `useFocusEffect` (la tarjeta de deuda lo usa) y simulan `@/lib/api/debt-summary`: no cambian sus expectativas. |
| `helpers/home.tsx` y `helpers/generation-fetch.ts` | `fetch` responde `/debt-summary` (cifras del Figma por defecto; en las respuestas vacías de las pruebas de integración, ceros). |

## El hook

### CA-RF48-G01 — `useDebtSummary` pide el resumen al montar y lo entrega tal cual

- **Dado** que `getDebtSummary` responde `{ cards: 1850000, loans: 6000000, total: 7850001 }`
- **Cuando** se usa el hook
- **Entonces** pide una sola vez; mientras tanto `loading` es verdadero y `data` es `null`; al llegar, `data` es exactamente esas tres cifras (sin sumar, sin redondear) y `failure` es `null`. No recibe el mes ni depende de él.

### CA-RF48-G02 — Se vuelve a pedir al recuperar el foco y no se ve un parpadeo

- **Dado** el hook con el resumen ya a la vista
- **Cuando** la pantalla recupera el foco
- **Entonces** se pide otra vez; mientras llega lo nuevo se sigue viendo lo anterior (sin `loading`) y al llegar se reemplaza; una respuesta atrasada de una consulta anterior no pisa la más nueva.

### CA-RF48-G03 — Cómo falla

- **Dado** que `getDebtSummary` falla
- **Cuando** el error es 500, 400, 404 o cualquier otro, `failure` es `{ message: «No pudimos cargar tu deuda. Inténtalo de nuevo en unos minutos.», retry: true }` y `data` es `null`; si es falta de conexión, el mensaje es «No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.» (con `retry: true`); nunca el texto técnico del servidor.
- **Y** si es un 401 no hay aviso propio (`failure` es `null`).

### CA-RF48-G04 — `reload` pide una sola vez más

- **Dado** el hook con un fallo o con datos
- **Cuando** se llama a `reload()`
- **Entonces** se pide una sola vez más; tras un fallo vuelve a cargar hasta tener las cifras; con datos a la vista los mantiene mientras llega lo nuevo.

## Inicio

### CA-RF48-G05 — «Deuda pendiente» muestra el total, las dos partes y la nota

- **Dado** que `GET /debt-summary` responde `{ cards: 1850000, loans: 6000000, total: 7850000 }`
- **Cuando** el usuario abre el Inicio en modo Mes (móvil o escritorio)
- **Entonces** en la tarjeta «Deuda pendiente» ve «$ 7.850.000» como total, «Tarjetas» con «$ 1.850.000», «Préstamos» con «$ 6.000.000» y «Incluye los intereses de las cuotas futuras.», en ese orden (D10), entre «Egresos» y «Ahorro del mes» (móvil) o debajo de las cuatro cifras (escritorio), como hoy.

### CA-RF48-G06 — Cada cifra se lee como «etiqueta, valor» y los enlaces siguen

- **Dado** la tarjeta con cifras
- **Cuando** un lector de pantalla la recorre
- **Entonces** el título «Deuda pendiente» es un encabezado y las cifras se leen «Total, $ 7.850.000», «Tarjetas, $ 1.850.000» y «Préstamos, $ 6.000.000»; los enlaces «Ver tarjetas» y «Ver préstamos» siguen siendo enlaces y abren `/cards` y `/loans`; no hay «Ver detalle ›».

### CA-RF48-G07 — El total es el del backend, no una suma

- **Dado** que el backend responde `cards: 1000000.4`, `loans: 2000000.4` y `total: 3000005` en el Inicio (en Reportes, `1100000.4`, `2100000.4` y `3200005`, para no chocar con «$ 3.000.000» de los indicadores); en ambos casos el total no coincide con la suma de las otras dos, ni siquiera redondeadas (1.000.000 + 2.000.000 = 3.000.000)
- **Cuando** el usuario mira la tarjeta
- **Entonces** el total es «$ 3.000.005» (nunca «$ 3.000.000»; en Reportes «$ 3.200.005», nunca «$ 3.200.000»), «Tarjetas» es «$ 1.000.000» y «Préstamos» es «$ 2.000.000» (en Reportes «$ 1.100.000» y «$ 2.100.000») (cada cifra redondeada sola al mostrar).

### CA-RF48-G08 — Se pide una vez, y cambiar de mes no la vuelve a pedir

- **Dado** el Inicio en modo Mes
- **Cuando** el usuario abre la pantalla
- **Entonces** se hace una sola consulta `GET /debt-summary` (sin parámetros), a la vez que las demás tarjetas, y ninguna a `/cards`, `/debts` ni `/loans`.
- **Y** al cambiar de mes («Mes anterior» / «Mes siguiente») no se vuelve a pedir, no aparece su indicador de carga y sus cifras no cambian.

### CA-RF48-G09 — Cifras límite

- **Dado** que el backend responde deuda 0 (`cards`, `loans` y `total` en 0), o cifras grandes con decimales (`cards: 1234567890123.4`)
- **Cuando** el usuario mira la tarjeta
- **Entonces** con 0 ve «$ 0» en las tres cifras y la nota, no un estado vacío ni «Sin deuda» inventado; con la cifra grande, «$ 1.234.567.890.123», sin notación científica, sin coma ni «NaN».

### CA-RF48-G10 — Mientras carga

- **Dado** que `GET /debt-summary` tarda (arranque en frío, RNF-02)
- **Cuando** el usuario mira el Inicio (con las demás tarjetas ya cargadas)
- **Entonces** en «Deuda pendiente» ve su indicador «Cargando tu deuda», sin cifras ni nota ni aviso; los enlaces «Ver tarjetas» y «Ver préstamos» y las demás tarjetas se ven y funcionan; al llegar la respuesta el indicador desaparece y salen las cifras.

### CA-RF48-G11 — Si falla, solo esa tarjeta lo dice

- **Dado** que `GET /debt-summary` responde 500, 400 o no hay conexión
- **Cuando** el usuario abre el Inicio
- **Entonces** en «Deuda pendiente» ve «No pudimos cargar tu deuda. Inténtalo de nuevo en unos minutos.» (con la falta de conexión, el aviso de sin conexión), sin el texto del servidor, y un botón «Reintentar deuda»; las demás tarjetas, los enlaces «Ver tarjetas» y «Ver préstamos» y los botones del Inicio se ven y funcionan; ningún otro aviso aparece.
- **Y** al tocar «Reintentar deuda» (aunque sea dos veces seguidas) se hace una sola consulta nueva a `/debt-summary` y ninguna a las demás, y salen las cifras.

### CA-RF48-G12 — Sesión vencida

- **Dado** que `GET /debt-summary` responde 401
- **Cuando** el usuario abre el Inicio
- **Entonces** la sesión se cierra y se ve el login, como con las otras consultas; no queda ningún aviso de la deuda.

### CA-RF48-G13 — Al volver al Inicio se vuelve a pedir

- **Dado** el Inicio con la deuda a la vista
- **Cuando** el usuario va a otra pantalla (por ejemplo «Movim.») y vuelve a «Inicio», y mientras tanto la deuda cambió
- **Entonces** se pide otra vez y se ven las cifras nuevas, sin las viejas.

### CA-RF48-G14 — No hay tarjeta de deuda en Rango, ni en el esqueleto ni en el vacío (D8)

- **Dado** el Inicio
- **Cuando** el usuario elige «Rango» (3, 6 o 12 meses); o aún no llegan los movimientos; o no tiene ningún movimiento
- **Entonces** no ve «Deuda pendiente», cifras de deuda, la nota, «Cargando tu deuda» ni «Reintentar deuda», y no se pide `GET /debt-summary` en ese estado (en Rango no se hace ninguna consulta nueva a `/debt-summary`).

## Reportes

### CA-RF48-G15 — La tarjeta «Deuda total» en la pestaña «Mes»

- **Dado** que `GET /debt-summary` responde `{ cards: 1850000, loans: 6000000, total: 7850000 }`
- **Cuando** el usuario abre Reportes en «Mes» (móvil o escritorio)
- **Entonces** ve la tarjeta «Deuda total» (encabezado) con «A hoy, sin importar el mes elegido.» y, en ese orden, «Tarjetas» con «$ 1.850.000», «Préstamos» con «$ 6.000.000» y «Total» con «$ 7.850.000», y la nota «Incluye los intereses de las cuotas futuras.» (D13), después de las demás tarjetas del mes (D11); el total es el `total` del backend (D4).
- **Y** cada cifra se lee «Tarjetas, $ 1.850.000», «Préstamos, $ 6.000.000» y «Total, $ 7.850.000».

### CA-RF48-G16 — No cambia al cambiar de mes

- **Dado** Reportes en «Mes» con la deuda a la vista (el mes actual es septiembre de 2026 y «Mes siguiente» está deshabilitado en el mes actual)
- **Cuando** el usuario retrocede a meses pasados («Mes anterior», por ejemplo a julio) y vuelve al actual («Mes siguiente»)
- **Entonces** `GET /debt-summary` no se vuelve a pedir, no aparece su indicador y las cifras son las mismas; las otras tarjetas sí cambian de mes.

### CA-RF48-G17 — No aparece en «Rango»

- **Dado** Reportes
- **Cuando** el usuario elige la pestaña «Rango» (con fechas válidas)
- **Entonces** no ve «Deuda total» ni sus cifras ni su nota ni su subtítulo y no se hace ninguna consulta a `/debt-summary` en esa pestaña; al volver a «Mes», la tarjeta vuelve.

### CA-RF48-G18 — Mientras carga y si falla, solo esa tarjeta

- **Dado** que `GET /debt-summary` tarda, o falla (500, 400, sin conexión), o responde 401
- **Cuando** el usuario mira Reportes en «Mes»
- **Entonces** mientras tarda, la tarjeta «Deuda total» muestra «Cargando tu deuda» y su subtítulo, sin cifras ni nota; si falla, «No pudimos cargar tu deuda. Inténtalo de nuevo en unos minutos.» (con la falta de conexión, el aviso de sin conexión) y «Reintentar deuda», sin texto del servidor; con un 401 no hay aviso propio. Las otras tarjetas se ven y funcionan en todos los casos, y su falla no oculta la deuda.
- **Y** al tocar «Reintentar deuda» (aunque sea dos veces seguidas) se hace una sola consulta nueva a `/debt-summary` y ninguna a las otras tarjetas.

### CA-RF48-G19 — Al volver a Reportes se vuelve a pedir

- **Dado** Reportes con la deuda a la vista
- **Cuando** el usuario vuelve a la pantalla (recupera el foco) y la deuda cambió
- **Entonces** se pide otra vez; mientras llega se siguen viendo las cifras anteriores, sin indicador, y al llegar se reemplazan.

### CA-RF48-G20 — Cifras límite

- **Dado** deuda 0, o cifras grandes con decimales
- **Cuando** el usuario mira la tarjeta
- **Entonces** con 0 ve «$ 0» en «Tarjetas», «Préstamos» y «Total» (no un estado vacío); con cifras grandes, sin notación científica, redondeadas al peso.

## Idioma, lenguaje cotidiano y accesibilidad

### CA-RF48-G21 — Todo sale en inglés con el dispositivo en inglés

- **Dado** el dispositivo en inglés
- **Cuando** el usuario ve la tarjeta del Inicio y la de Reportes, con cifras, cargando y con falla
- **Entonces** ve «Debt you owe», «Total debt», «Cards», «Loans», «Total», «Includes interest on future installments.», «As of today, whatever month you pick.», «Loading your debt», «We couldn't load your debt. Try again in a few minutes.» y «Retry debt», y ningún texto en español.

### CA-RF48-G22 — Lenguaje cotidiano y accesibilidad

- **Dado** cualquiera de estos estados (con cifras, cargando, con falla)
- **Cuando** el usuario o un lector de pantalla leen la tarjeta
- **Entonces** no hay nombres de campos del backend (`cards`, `loans`, `total`, `debt-summary`), «undefined», «NaN», «null» ni códigos de estado, ni el mensaje del servidor; los títulos son encabezados y el indicador y el botón de reintento tienen nombre propio.

## Textos (D5, D7)

| Clave | Español | Inglés |
|---|---|---|
| Título en Reportes | Deuda total | Total debt |
| Título en el Inicio (ya existe) | Deuda pendiente | Debt you owe |
| Tarjetas / Préstamos (ya existen) | Tarjetas / Préstamos | Cards / Loans |
| Total (nuevo, D7) | Total | Total |
| Nota del Inicio | Incluye los intereses de las cuotas futuras. | Includes interest on future installments. |
| Subtítulo en Reportes | A hoy, sin importar el mes elegido. | As of today, whatever month you pick. |
| Carga (D7) | Cargando tu deuda | Loading your debt |
| Falla (D7) | No pudimos cargar tu deuda. Inténtalo de nuevo en unos minutos. | We couldn't load your debt. Try again in a few minutes. |
| Reintento (D7) | Reintentar deuda | Retry debt |

## No cubierto por pruebas

- La disposición exacta (la cifra grande del total, las dos partes en una fila, el ancho de la celda de Reportes en escritorio), los tamaños de toque de 44 px, el contraste, los colores y el orden visual fino: son medidas y estilo.
- Que `cards`, `loans` y `total` estén bien calculados (intereses de cuotas futuras incluidos): lo cubren los criterios del backend.
- «Presupuesto del mes» de Reportes en escritorio (Figma) y el resto de ese marco: fuera de este paquete.

> Pendiente de decisión: si «Deuda total» de Reportes debe mostrarse también cuando el mes elegido no tiene movimientos (hoy se asume que sí, porque la deuda es «a hoy»).
