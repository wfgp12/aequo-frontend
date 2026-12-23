# Criterios de aceptación — 3.3.5 Inicio (dashboard) en móvil y escritorio

Estado: Aprobado (2026-12-22). Paquete 3.3.5, issue #95. Modo ligero (aprobado por el desarrollador el 2026-12-22). El desarrollador aprobó el 2026-12-22 los criterios y las respuestas a las dudas; las decisiones D1 a D17 están **decididas**; D18 (issue #102) la pidió el desarrollador el 2026-12-22 (D9 a D14 tal como las propuso el tester; D8, D10 y D11 con los ajustes de las respuestas).

Cumple RNF-05 (web responsive y la misma interfaz en Android e iOS), RNF-04 (lenguaje cotidiano), RNF-02 (carga al arrancar en frío) y RNF-11 (el frontend no calcula: presenta y redondea al peso). Diseño: Figma «Aequo — Design System», marcos 37:517 (móvil, Mes), 4:57 (móvil, Rango), 4:120 (móvil, vacío) y 99:264 (escritorio); capturas en `docs/ui/figma/` y resumen en `docs/ui/navigation-and-home.md`, secciones 3, 4, 7 y 8.

**Numeración:** los CA-RF20-01 a 11 ya los usa `03-reportes-dashboard.md` (la pantalla de Reportes). Este archivo continúa desde **CA-RF20-12**, sin chocar.

**Qué cambia en lo ya aprobado:** el Inicio de 3.3.4 «solo saluda» (CA-RNF05-35 y 36 de `03-navegacion.md`). Desde este paquete el Inicio muestra el resumen del mes. CA-RNF05-35 y la parte del Inicio de CA-RNF05-36 quedan **reemplazados por los criterios de este archivo** (ver «Impacto en pruebas existentes»); el resto de `03-navegacion.md` (barras, hoja «Más», rutas, flechas de volver) no cambia. CA-RF01-02 («al abrir la app se ve el Inicio con el saludo») se conserva.

**Fuera de este paquete:**
- Los montos de «Deuda pendiente» (tarjetas y préstamos): el backend no entrega un total de tarjetas más préstamos y el frontend no puede sumarlo (RNF-11). Llegan en un paquete posterior, cuando el backend dé un total (D1).
- Variación porcentual contra el periodo anterior («▲ 12 % vs agosto»), «Ahorro del periodo» y «Promedio mensual» del modo Rango: el backend no los da (D2 y D3).
- Indicadores nuevos (ingreso neto, aportes descontados, % comprometido) en el Inicio: siguen solo en Reportes (`07-indicators.md`).
- Foto del usuario en el círculo del saludo (el Figma solo dibuja un círculo gris).
- Escritorio de las demás pantallas (paquetes aparte).

## Convenciones de las pruebas

- «Móvil» = 360 px; «escritorio» = 1280 px; punto de corte de 768 px (D8 de `03-navegacion.md`).
- Hoy es el 17 de septiembre de 2026 (reloj simulado), para que el mes actual sea el «Septiembre 2026» del Figma. Sesión activa de «Ana Prueba» (saludo «Hola, Ana Prueba»), salvo que el criterio diga otra cosa.
- Las pruebas abren la app real (`renderRouter('app')`, como las de la navegación) y simulan el backend en `fetch`; no miran estructura interna ni clases. Las consultas que importan, con sus rutas reales:
  - `GET /reports/period?month=2026-09` (balance, ingresos y egresos del periodo) y, en Rango, `GET /reports/period?from=2026-07-01&to=2026-09-17`;
  - `GET /indicators?month=2026-09` (`ownIncome`, `borrowedMoney`, `expenses`, `savedPercentage`);
  - `GET /savings/progress?month=2026-09` (`monthSavings`, `goal`, `progressPercentage`);
  - `GET /reports/comparison?type=balance&from=2026-08&to=2026-08` (el balance del mes anterior);
  - `GET /transactions` sin `from` ni `to` (los más recientes primero).
- «Una consulta» significa una sola llamada a esa ruta con esos parámetros (no se piden meses de más ni consultas repetidas).
- Los montos se escriben como en el Figma, con el formato que ya usa el repo (`signedPesos`): «$ 1.250.000», «-$ 250.000», redondeados al peso solo al mostrar. Los porcentajes se redondean al entero («37 %» en español, «37%» en inglés, como `percentText`).
- **No se cubren con pruebas de Testing Library** (los revisa la puerta B, `ui-no-slop`, CLAUDE.md 5.2): la disposición (cuatro tarjetas en una fila en escritorio, tarjetas en columna en móvil, selector al centro del encabezado), el tamaño táctil de 44 px, el contraste AA, la paleta y el modo oscuro, el peso visual de los dos botones de registro (oscuro y gris), el largo real de la barra de avance, el círculo gris del usuario y que el contenido termine por encima de la barra inferior.

**Datos de ejemplo** (los del Figma; el backend simulado los «responde», el frontend no los calcula):

| Consulta | Respuesta del mes de septiembre de 2026 |
|---|---|
| `reports/period` | `income` 3400000, `expenses` 2150000, `cardPayments` 0, `debtPayments` 0, `borrowedMoney` 0, `balance` 1250000 |
| `indicators` | `ownIncome` 3400000, `deductedContributions` 0, `netOwnIncome` 3400000, `borrowedMoney` 0, `expenses` 2150000, `savings` 1250000, `committedPercentage` 63,2353, `savedPercentage` 36,7647 |
| `savings/progress` | `ownIncome` 3400000, `expenses` 2150000, `monthSavings` 1245000, `goal` de monto fijo con `goalAmount` 1500000, `available` -255000, `progressPercentage` 83 |
| `reports/comparison` (balance, agosto) | `periods: [{ period: '2026-08', balance: 1116071.4 }]` |
| `transactions` | siete movimientos, el más reciente primero |

La cifra de ahorro (1245000) es distinta a propósito del balance (1250000), para que cada tarjeta se pueda identificar por su monto; el backend la entrega así cuando los aportes están activos (ver dudas resueltas, 8).
| `reports/period` del Rango de 3 meses (`from=2026-07-01&to=2026-09-17`) | `income` 10200000, `expenses` 7020000, `balance` 3180000 |

## Decisiones

- **D1 — Decidido (2026-12-22).** «Deuda pendiente»: la tarjeta muestra solo los accesos «Tarjetas» y «Préstamos» (cada uno lleva a su lista), sin montos y sin «Ver detalle ›» (ver D15). Los montos llegan cuando el backend dé un total. (Dato para ese paquete: `GET /debts` ya trae `totalOwed` de los préstamos, pero el de tarjetas no existe.)
- **D2 — Decidido (2026-12-22).** Sin porcentaje de variación. En modo Mes, bajo el balance se muestra el balance del mes anterior como monto («<mes anterior>: $ …»), tomado de `GET /reports/comparison` tipo balance; no se calcula nada. Si el mes anterior no se puede obtener, la línea no se muestra y no hay error visible.
- **D3 — Decidido (2026-12-22).** Modo Rango: pestañas «Mes» | «Rango», con 3 / 6 / 12 meses y el texto del periodo. Muestra «Balance del periodo», «Ingresos» y «Egresos» con `GET /reports/period` pasando `from` y `to`. No muestra «Ahorro del periodo» ni «Promedio mensual». Los indicadores nuevos siguen solo en modo Mes (decisión del 2026-12-18).
- **D4 — Decidido (2026-12-22).** «Ahorro del mes» usa `GET /savings/progress`: monto ahorrado del mes (`monthSavings`) y, con meta, el avance (`progressPercentage`, barra y texto «x % de la meta de $ …»); sin meta, el monto y un acceso a definir la meta. El «% de ingresos» sale de `savedPercentage` de `GET /indicators` (`null` = sin base, no 0 %).
- **D5 — Decidido (2026-12-22).** La tarjeta «Ingresos» muestra `ownIncome`; si `borrowedMoney` > 0 agrega la línea «+ $ … de dinero recibido» (ADR-014); con 0 no hay línea.
- **D6 — Decidido (2026-12-22).** «Últimos movimientos»: bajo las tarjetas, los 5 más recientes de `GET /transactions` (sin filtro de periodo), con descripción o categoría, fecha y monto con signo, y un enlace «Ver todos» a Movimientos. Sin movimientos no hay lista (se ve el estado vacío general).
- **D7 — Decidido (2026-12-22).** En móvil el Inicio trae «+ Ingreso» y «− Egreso», que abren `/new-transaction` con tipo INCOME y EXPENSE; en escritorio el Inicio **no** repite esos botones (la barra lateral ya los tiene; desviación del Figma aprobada). «Ver reportes detallados →» lleva a Reportes en móvil y escritorio.
- **D8 — Decidido (2026-12-22).** Solo se comparte el mes del modo «Mes» entre el Inicio y Reportes (estado en memoria, no se guarda al cerrar la app; al cerrar sesión vuelve al mes actual, CA-RF20-39). El Rango del Inicio (3 / 6 / 12 meses) no se comparte con Reportes y el Inicio siempre abre en «Mes». En Reportes, el mes elegido se conserva al salir y volver a entrar mientras la app siga abierta (reformula CA-RF14-14 de `03-reportes-dashboard.md`).
- **D9 — Decidido. Textos nuevos en inglés.** Español (Figma) → inglés: «Balance del mes» → «This month's balance»; «Balance del periodo» → «Balance for the period»; «Ingresos» → «Income»; «Egresos» → «Expenses»; «Deuda pendiente» → «Debt you owe»; «Tarjetas» → «Cards»; «Préstamos» → «Loans»; «Ver detalle ›» → «See details ›»; «Ahorro del mes» → «This month's savings»; «Ver reportes detallados →» → «See detailed reports →»; «Últimos movimientos» → «Latest transactions»; «Ver todos» → «See all»; «+ Ingreso» → «+ Income»; «− Egreso» → «− Expense»; «Mes» y «Rango» ya existen («Month», «Range»); «3 meses», «6 meses», «12 meses» → «3 months», «6 months», «12 months»; «Aún no tienes movimientos» → «You have no transactions yet»; «Registra tu primer ingreso o egreso y aquí verás tu balance, tu ahorro y cómo va tu mes.» → «Add your first income or expense and you'll see your balance, your savings and how your month is going here.»; «+ $ … de dinero recibido» → «+ $ … received (loans and advances)»; «37 % de ingresos» → «37% of income»; «83 % de la meta de $ …» → «83% of your $ … goal»; «Definir mi meta de ahorro» → «Set my savings goal»; «Sin ingresos para calcular el porcentaje» → «No income to work out the percentage»; «Agosto: $ …» → «August: $ …»; periodo «Julio – Septiembre 2026» → «July – September 2026». Los textos de carga, error y «Reintentar …» de D13 y D14 se traducen en la misma línea (el implementador propone la redacción en inglés al agregarlos al diccionario; la prueba de inglés comprueba que no queda ningún texto en español).
- **D10 — Decidido. Fuente de «Egresos».** En modo Mes, «Egresos» muestra `expenses` de `GET /indicators` (egresos, pagos de tarjeta y abonos a deudas: el contrato dice que es el mismo `expenses` de `/savings/progress`), de modo que Ingresos − Egresos coincide con el balance del periodo. En modo Rango, `expenses` de `GET /reports/period` (solo egresos ordinarios). **Limitación conocida:** en Rango, con pagos de tarjeta o abonos a deudas, el «Balance del periodo» ya los restó y «Egresos» no, así que Ingresos − Egresos no da el balance. Queda pendiente del backend (que `GET /indicators` acepte `from` y `to`); el frontend no lo suma (RNF-11).
- **D11 — Decidido. Cuándo es «vacío total».** Solo cuando `GET /transactions` (sin filtro de periodo) responde sin movimientos: el usuario no ha registrado nada. Así el texto «Aún no tienes movimientos» siempre es verdad. En ese estado **no** se ven el selector de mes ni las pestañas «Mes» | «Rango» (como el Figma 4:120). Un mes o rango sin movimientos de un usuario que sí tiene historia **no** es vacío total: se ven las tarjetas con $ 0 y el selector. Mientras `GET /transactions` no responde no se sabe cuál de los dos es: se ve el esqueleto de D18, no la vista completa.
- **D12 — Decidido. Qué periodo es «3 / 6 / 12 meses».** Termina en el mes actual hasta hoy: `from` = día 1 del mes que está N − 1 meses antes del actual y `to` = hoy. Con hoy = 17/09/2026: 3 meses = `2026-07-01` a `2026-09-17` («Julio – Septiembre 2026», como el Figma), 6 meses = `2026-04-01` a `2026-09-17`, 12 meses = `2025-10-01` a `2026-09-17`. Al pasar a «Rango» queda seleccionado «3 meses». El texto del periodo: «Julio – Septiembre 2026» si ambos meses son del mismo año; «Octubre 2025 – Septiembre 2026» si no. Es solo elegir fechas, no calcula dinero.
- **D13 — Decidido. Nombres accesibles.** Para no repetir nombres que ya usa la navegación (CA-RNF05-10 y 27): los botones del Inicio se llaman «Ingreso» y «Egreso» (el texto visible lleva el signo: «+ Ingreso», «− Egreso»; el nombre accesible **no** es «Registrar ingreso» ni «Registrar egreso»); los accesos de «Deuda pendiente» son enlaces (`link`) con nombre «Ver tarjetas» y «Ver préstamos» (el texto visible sigue siendo «Tarjetas» y «Préstamos»); «Ver reportes detallados →» y «Ver todos» son enlaces; «Mes» y «Rango» son pestañas (`tab`, como en Reportes); «3 meses», «6 meses» y «12 meses» son opciones (`radio`) de un grupo, con la elegida marcada; las flechas son botones «Mes anterior» y «Mes siguiente» (como Reportes). Cada «Reintentar» tiene nombre propio que empieza por «Reintentar»: «Reintentar balance», «Reintentar ingresos», «Reintentar egresos», «Reintentar ahorro» y «Reintentar movimientos».
- **D14 — Decidido. Cargas, errores y textos nuevos.** Cada tarjeta o bloque carga y falla por su cuenta, con un indicador por bloque (RNF-02 y estado parcial). Indicador de carga con nombre accesible: «Cargando tu balance», «Cargando tus ingresos», «Cargando tus egresos», «Cargando tu ahorro» y «Cargando tus últimos movimientos». Aviso de error, sin el `message` del servidor: «No pudimos cargar tu balance. Inténtalo de nuevo en unos minutos.» (igual con «tus ingresos», «tus egresos», «tu ahorro» y «tus últimos movimientos»); sin conexión, el texto ya existente «No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.».
- **D15 — Decidido (2026-12-22). «Ver detalle ›» no se muestra.** Los accesos «Tarjetas» y «Préstamos» de «Deuda pendiente» ya llevan al detalle de cada una; el «Ver detalle ›» del Figma queda **fuera de este paquete** (no se muestra) hasta que haya un total de deuda.
- **D16 — Decidido (2026-12-22). Escritorio también tiene «Mes» | «Rango».** Por paridad entre plataformas (RNF-12; desviación aprobada del Figma de escritorio). Van en la barra superior del contenido, junto al selector de mes: el selector de mes (o, en Rango, las opciones 3 / 6 / 12 meses) arriba al centro y las pestañas junto a él. «Últimos movimientos» se ven en «Mes» y en «Rango».
- **D17 — Decidido (2026-12-22). Saludo sin nombre:** «Hola», a secas, sin coma ni correo (CA-RF20-61).
- **D18 — Decidido (2026-12-22, pedida por el desarrollador, issue #102). Primera carga sin destello.** Mientras llega la **primera** respuesta de `GET /transactions` (cargando y sin dato), el Inicio muestra el saludo y, debajo, un **esqueleto** con la forma de la vista completa: bloques grises estáticos (sin animación en bucle, regla 5.2) donde irán la barra de periodo y las tarjetas. El esqueleto es un solo contenedor con nombre accesible «Cargando tu resumen» (inglés «Loading your summary»), sin controles ni textos reales. Hasta que responda `GET /transactions` no se hace ninguna consulta de las tarjetas. Al responder: vacío → estado vacío (D11) y nunca se llegó a ver la vista completa; con movimientos → vista completa, cada tarjeta con su indicador propio (D14); si falla → vista completa con el aviso solo en «Últimos movimientos». Reintentar los movimientos no vuelve al esqueleto. Motivo: sin esto, un usuario sin movimientos veía un instante la vista completa y luego «Aún no tienes movimientos». El aspecto del esqueleto (bloques estáticos, tokens del tema, forma en móvil y escritorio) no se prueba con Testing Library: lo revisa la puerta B.

---

## Mes: al abrir y qué se ve

### CA-RF20-12 — Al abrir se ve el saludo, el mes actual y se piden sus datos una vez

- **Dado** una sesión activa de «Ana Prueba», que hoy es el 17 de septiembre de 2026 y que el backend responde con los datos de ejemplo
- **Cuando** el usuario abre la app en el Inicio («/»), en móvil o en escritorio
- **Entonces** ve «Hola, Ana Prueba», las pestañas «Mes» y «Rango» con «Mes» seleccionada y el selector «Septiembre 2026» entre «Mes anterior» y «Mes siguiente».
- **Y** (D18: las cuatro de las tarjetas se piden cuando ya respondieron los movimientos) se hace una consulta a cada una de: `reports/period?month=2026-09`, `indicators?month=2026-09`, `savings/progress?month=2026-09`, `reports/comparison?type=balance&from=2026-08&to=2026-08` y `transactions` sin `from` ni `to`; ninguna consulta sin periodo y ninguna de tarjetas ni de deudas.

### CA-RF20-13 — Los bloques del modo Mes, en el orden del diseño (móvil)

- **Dado** el Inicio cargado en modo Mes, en móvil
- **Cuando** el usuario lo recorre de arriba abajo
- **Entonces** ve, en este orden: «Hola, Ana Prueba», las pestañas, el selector de mes, «Balance del mes», «Ingresos», «Egresos», «Deuda pendiente», «Ahorro del mes», los botones «+ Ingreso» y «− Egreso», «Ver reportes detallados →» y «Últimos movimientos» con su lista.
- **Y** no ve «Balance del periodo», «Ahorro del periodo», «Promedio mensual», «Ver detalle ›» (D15), ningún porcentaje «vs …» ni los triángulos ▲▼ del Figma como texto.

### CA-RF20-14 — «Balance del mes» muestra el balance que da el backend

- **Dado** que `reports/period` responde `balance` 1250000
- **Cuando** termina de cargar
- **Entonces** «Balance del mes» muestra «$ 1.250.000» tal cual (el frontend no resta ingresos y egresos; con `balance` -250000 muestra «-$ 250.000»).

### CA-RF20-15 — Bajo el balance, el balance del mes anterior como monto (D2)

- **Dado** el Inicio en «Septiembre 2026» y que la comparación responde `periods: [{ period: '2026-08', balance: 1116071.4 }]`
- **Cuando** termina de cargar
- **Entonces** bajo «Balance del mes» ve «Agosto: $ 1.116.071» (redondeado al peso) y ningún porcentaje ni signo de subida o bajada. Con un balance anterior negativo ve «Agosto: -$ 200.000».

### CA-RF20-16 — Si el mes anterior no se puede obtener, la línea no se muestra y no hay error (D2)

- **Dado** el Inicio en «Septiembre 2026»
- **Cuando** la comparación del mes anterior falla (500, sin conexión) o responde `periods: []` (agosto sin movimientos)
- **Entonces** no ve la línea del mes anterior, ni un «$ 0» inventado, ni un aviso de error, ni «Reintentar» por esa causa; «Balance del mes» y todo lo demás se ven normal.

### CA-RF20-17 — «Ingresos» muestra el ingreso propio

- **Dado** que `indicators` responde `ownIncome` 3400000 y `borrowedMoney` 0
- **Cuando** termina de cargar
- **Entonces** la tarjeta «Ingresos» muestra «$ 3.400.000» y no muestra línea de dinero recibido.

### CA-RF20-18 — El dinero recibido va aparte y no se llama ingreso (D5, ADR-014)

- **Dado** que `indicators` responde `ownIncome` 3400000 y `borrowedMoney` 1000000
- **Cuando** termina de cargar
- **Entonces** «Ingresos» sigue mostrando «$ 3.400.000» (no suma el dinero recibido) y debajo ve la línea «+ $ 1.000.000 de dinero recibido». Ninguna cifra ni texto del Inicio llama «ingreso» al dinero recibido.

### CA-RF20-19 — «Egresos» muestra lo que da el backend (D10)

- **Dado** que `indicators` responde `expenses` 2150000
- **Cuando** termina de cargar
- **Entonces** la tarjeta «Egresos» muestra «$ 2.150.000».

> Decidido (D10): en Rango la fuente era `expenses` de `/reports/period`. Reemplazado en el paquete #123 (`07-indicators-rango.md`): ahora es `expenses` de `GET /indicators?from&to`, igual que en Mes.

### CA-RF20-20 — «Deuda pendiente»: solo los accesos, sin montos (D1)

- **Dado** el Inicio cargado en modo Mes
- **Cuando** el usuario mira la tarjeta «Deuda pendiente»
- **Entonces** ve «Tarjetas» y «Préstamos», y ningún monto en esa tarjeta. Al tocar el enlace «Ver tarjetas» queda abierta la ruta `/cards`; al tocar «Ver préstamos», `/loans`. El Inicio no consulta tarjetas ni deudas (ninguna consulta a `/cards` ni a `/debts`).

### CA-RF20-21 — «Ver detalle ›» no se muestra (D15)

- **Dado** el Inicio cargado en modo Mes, en móvil y en escritorio
- **Cuando** el usuario mira la tarjeta «Deuda pendiente»
- **Entonces** no ve «Ver detalle ›» (ni «See details ›» en inglés): los accesos «Tarjetas» y «Préstamos» ya llevan al detalle de cada una.

### CA-RF20-22 — «Ahorro del mes» con meta: monto, barra y avance (D4)

- **Dado** que `savings/progress` responde `monthSavings` 1245000, una meta con `goalAmount` 1500000 y `progressPercentage` 83, y `indicators` responde `savedPercentage` 36,7647
- **Cuando** termina de cargar
- **Entonces** «Ahorro del mes» muestra «$ 1.245.000», una barra de avance (`progressbar`, «Avance de tu meta de ahorro») y los textos «37 % de ingresos» y «83 % de la meta de $ 1.500.000». El monto de la meta es `goalAmount` (los pesos), no `targetValue` (que puede ser un porcentaje).

### CA-RF20-23 — «Ahorro del mes» sin meta (D4)

- **Dado** que `savings/progress` responde `goal: null` y `progressPercentage: null`
- **Cuando** termina de cargar
- **Entonces** «Ahorro del mes» muestra el monto ahorrado y un enlace «Definir mi meta de ahorro» que abre `/savings-goal`; no muestra barra ni «% de la meta».

### CA-RF20-24 — Con meta pero sin porcentaje de avance, no se inventa uno

- **Dado** una meta de porcentaje en un mes sin ingresos propios (`goal` presente, `progressPercentage: null`)
- **Cuando** termina de cargar
- **Entonces** «Ahorro del mes» muestra el monto, no muestra barra ni «% de la meta» ni «0 %», y el usuario puede tocar el enlace a «Meta de ahorro».

### CA-RF20-25 — El avance no se limita ni se oculta cuando pasa de 100 o es negativo

- **Dado** que `progressPercentage` es 150, o -125 con `monthSavings` -250000
- **Cuando** termina de cargar
- **Entonces** el texto dice «150 % de la meta de $ …» (o «-125 % de la meta de $ …») y el monto «-$ 250.000» para el negativo; la barra se ve llena en el primer caso y vacía en el segundo (valor entre 0 y 100 en `progressbar`), pero el texto muestra el porcentaje real.

### CA-RF20-26 — «% de ingresos»: valor, sin base o sin dato

- **Dado** el Inicio con `savings/progress` cargado
- **Cuando** `indicators` responde `savedPercentage` 36,7647, o -12,4, o `null`, o falla
- **Entonces** se ve «37 % de ingresos», o «-12 % de ingresos», o «Sin ingresos para calcular el porcentaje» (nunca «0 %»), o la línea no se ve; en todos los casos el monto y la barra de la meta siguen visibles. Un fallo de `indicators` no tumba la tarjeta de ahorro.

### CA-RF20-27 — «Últimos movimientos»: los 5 más recientes (D6)

- **Dado** que `transactions` responde siete movimientos, más reciente primero, entre ellos un egreso «Mercado» de $ 45.000 de hoy, un ingreso «Salario» de $ 3.400.000 de ayer y uno sin descripción de la categoría «Transporte»
- **Cuando** termina de cargar
- **Entonces** ve «Últimos movimientos» con solo los primeros cinco, en el orden en que llegan, cada uno con su descripción (o su categoría si no tiene descripción, como en Movimientos), su fecha («Hoy», «Ayer» o la fecha completa) y su monto con signo («+ $ 3.400.000», «− $ 45.000»), como en Movimientos; y el enlace «Ver todos». Los movimientos sexto y séptimo no se ven. Las filas solo se leen: no hay edición desde el Inicio.

### CA-RF20-28 — «Ver todos» lleva a Movimientos; la lista no depende del mes

- **Dado** el Inicio con «Últimos movimientos» cargados
- **Cuando** el usuario toca «Ver todos»
- **Entonces** queda abierta la ruta `/transactions`.
- **Y** al cambiar de mes en el Inicio, la lista no se vuelve a pedir ni muestra indicador de carga (no depende del periodo). Con menos de cinco movimientos, se ven los que hay.

### CA-RF20-29 — Móvil: «+ Ingreso» y «− Egreso» abren el registro con su tipo (D7)

- **Dado** el Inicio en móvil
- **Cuando** el usuario toca el botón «Ingreso» (o, en otra prueba, «Egreso»)
- **Entonces** queda abierta la ruta `/new-transaction` con el tipo INCOME (o EXPENSE), sin hoja intermedia, igual que los botones de la hoja del «+».
- **Y** los dos botones están a la vista a la vez, con textos «+ Ingreso» y «− Egreso».

### CA-RF20-30 — Doble toque en «Ingreso» o «Egreso» abre un solo registro

- **Dado** el Inicio en móvil
- **Cuando** el usuario toca dos veces seguidas «Ingreso» (y, en otra prueba, «Egreso»)
- **Entonces** se abre una sola entrada del registro: al tocar una vez «Cerrar» en el registro, vuelve a «/» y no queda otro registro debajo.

### CA-RF20-31 — Escritorio: el Inicio no repite «+ Ingreso» ni «− Egreso» (D7)

- **Dado** el Inicio cargado en escritorio
- **Cuando** el usuario mira el contenido
- **Entonces** el único botón «Ingreso» y el único botón «Egreso» de la pantalla son los de la barra lateral (cada nombre aparece una sola vez); en el contenido del Inicio no hay ningún otro.

### CA-RF20-32 — «Ver reportes detallados →» lleva a Reportes

- **Dado** el Inicio cargado, en móvil y en escritorio
- **Cuando** el usuario toca el enlace «Ver reportes detallados →»
- **Entonces** queda abierta la ruta `/reports` y la sección «Reportes» queda seleccionada.

---

## Selector de mes (compartido con Reportes)

### CA-RF20-33 — «Mes anterior» cambia el mes y vuelve a pedir lo del mes

- **Dado** el Inicio en «Septiembre 2026», cargado
- **Cuando** el usuario toca «Mes anterior»
- **Entonces** el selector dice «Agosto 2026»; se consultan `reports/period?month=2026-08`, `indicators?month=2026-08`, `savings/progress?month=2026-08` y la comparación de julio (`from=2026-07&to=2026-07`), una vez cada una; las tarjetas del mes muestran su indicador de carga y luego los datos de agosto (no se queda ninguna con los de septiembre); la línea del mes anterior ahora dice «Julio: …».

### CA-RF20-34 — «Mes siguiente» avanza y se detiene en el mes actual

- **Dado** el Inicio en «Julio 2026» (hoy es el 17 de septiembre de 2026)
- **Cuando** el usuario toca «Mes siguiente» dos veces
- **Entonces** el selector pasa a «Agosto 2026» y luego a «Septiembre 2026»; en «Septiembre 2026» el botón «Mes siguiente» está deshabilitado y tocarlo no cambia el mes ni hace consultas. Hacia atrás no hay límite.

### CA-RF20-35 — Toques seguidos en «Mes anterior»: se ve el último elegido

- **Dado** el Inicio en «Septiembre 2026»
- **Cuando** el usuario toca «Mes anterior» dos veces seguidas, antes de que respondan las consultas de agosto
- **Entonces** el selector dice «Julio 2026» y las tarjetas solo muestran datos de julio: la respuesta tardía de agosto no los pisa.

### CA-RF20-36 — Pasar de enero a diciembre del año anterior

- **Dado** que hoy es el 15 de enero de 2026 y el Inicio muestra «Enero 2026»
- **Cuando** el usuario toca «Mes anterior»
- **Entonces** ve «Diciembre 2025» y se consultan `month=2025-12` y la comparación de noviembre (`from=2025-11&to=2025-11`); y con «Enero 2026» la línea del mes anterior se pide con `2025-12`.

### CA-RF20-37 — Lo elegido en el Inicio es lo que ve Reportes (D8)

- **Dado** el Inicio en «Septiembre 2026»
- **Cuando** el usuario toca «Mes anterior» (queda «Agosto 2026») y abre «Reportes»
- **Entonces** Reportes muestra «Agosto 2026» seleccionado y sus consultas del mes piden `2026-08`.

### CA-RF20-38 — Lo elegido en Reportes es lo que ve el Inicio (D8)

- **Dado** Reportes en «Julio 2026» (elegido con «Mes anterior» dos veces)
- **Cuando** el usuario abre el «Inicio»
- **Entonces** el Inicio muestra «Julio 2026» y consulta `month=2026-07`.

> Decidido (D8): solo se comparte el mes en modo «Mes»; el Rango del Inicio (3 / 6 / 12 meses) y el de Reportes (Desde / Hasta) son distintos y no se comparten.

### CA-RF20-39 — Al cerrar sesión, el mes compartido vuelve al actual

- **Dado** que el usuario eligió «Agosto 2026» en el Inicio y cierra sesión
- **Cuando** vuelve a entrar con otra sesión
- **Entonces** el Inicio y Reportes muestran «Septiembre 2026».

> Decidido: el estado «no se guarda al cerrar la app»; esto lo extiende a cerrar sesión para que otra persona no vea el mes de la anterior.

---

## Modo Rango (D3, D12)

### CA-RF20-40 — La pestaña «Rango» muestra 3 / 6 / 12 meses y el texto del periodo

- **Dado** el Inicio en modo Mes, cargado, en móvil
- **Cuando** el usuario toca la pestaña «Rango»
- **Entonces** «Rango» queda seleccionada, el selector de mes con sus flechas desaparece, ve las opciones «3 meses», «6 meses» y «12 meses» con «3 meses» elegida, y el texto «Julio – Septiembre 2026».
- **Y** se consulta `reports/period?from=2026-07-01&to=2026-09-17` una vez y `indicators?from=2026-07-01&to=2026-09-17` una vez; no se consultan `savings/progress` ni la comparación, y la lista de «Últimos movimientos» no se vuelve a pedir.

> Cambia en el paquete #123 (`07-indicators-rango.md`): antes no se consultaban `indicators` en Rango.

> Decidido (D12 y D16): el periodo de 3 / 6 / 12 meses termina hoy y «Rango» existe también en escritorio (barra superior del contenido, junto al selector).

### CA-RF20-41 — En Rango se ven Balance, Ingresos y Egresos del periodo, y nada más del mes

- **Dado** el modo Rango con `reports/period` respondiendo `balance` 3180000 y `indicators?from&to` respondiendo `ownIncome` 10500000 y `expenses` 7300000
- **Cuando** termina de cargar
- **Entonces** ve «Balance del periodo» con «$ 3.180.000», «Ingresos» con «$ 10.500.000» y «Egresos» con «$ 7.300.000», los botones, «Ver reportes detallados →» y «Últimos movimientos».
- **Cambia en el paquete #123 (`07-indicators-rango.md`):** «Ingresos» y «Egresos» ya no son `income` y `expenses` de `reports/period` sino `ownIncome` y `expenses` de los indicadores del rango (que incluyen pagos de tarjeta y abonos a deudas); la limitación conocida de D10 desaparece.
- **Y** no ve «Balance del mes», «Deuda pendiente», «Ahorro del mes», «Ahorro del periodo», «Promedio mensual», la línea del mes anterior ni la línea de dinero recibido.

### CA-RF20-42 — 6 y 12 meses cambian el periodo y su texto

- **Dado** el modo Rango con «3 meses» elegido
- **Cuando** el usuario toca «6 meses», y después «12 meses»
- **Entonces** en cada caso la opción tocada queda elegida (y las otras no), el texto dice «Abril – Septiembre 2026» y luego «Octubre 2025 – Septiembre 2026», y se consulta `reports/period` con `from=2026-04-01&to=2026-09-17` y luego con `from=2025-10-01&to=2026-09-17`, mostrando el indicador de carga mientras llega.

### CA-RF20-43 — Volver a «Mes» conserva el mes elegido

- **Dado** el Inicio en «Agosto 2026» que pasó a «Rango» (con «6 meses»)
- **Cuando** el usuario toca «Mes»
- **Entonces** ve «Agosto 2026» y las tarjetas del mes se piden de nuevo para ese mes.

### CA-RF20-44 — Las pestañas y las opciones se anuncian como tales

- **Dado** el Inicio
- **Cuando** se consultan por rol
- **Entonces** «Mes» y «Rango» son pestañas (`tab`) y la elegida está seleccionada; en modo Rango «3 meses», «6 meses» y «12 meses» son opciones (`radio`) con la elegida marcada (D13).

---

## Estados: cargando, error, vacío, parcial

### CA-RF20-45 — Con los movimientos ya recibidos, cada tarjeta muestra su indicador y lo demás ya funciona (RNF-02)

- **Dado** que `GET /transactions` ya respondió con movimientos y que el backend aún no responde a las demás consultas (por ejemplo, el arranque en frío de Render)
- **Cuando** el usuario ve el Inicio
- **Entonces** ve el saludo, las pestañas, el selector de mes y los botones «+ Ingreso» y «− Egreso» (móvil), y cada tarjeta con su título y su indicador de carga con nombre accesible («Cargando tu balance», «Cargando tus ingresos», «Cargando tus egresos» y «Cargando tu ahorro»); «Últimos movimientos» ya muestra su lista (sus datos llegaron). No ve montos de $ 0, «Sin ingresos…», avisos de error, el estado vacío ni el esqueleto «Cargando tu resumen». «Mes anterior» se puede tocar sin esperar.

> Decidido (D14): un indicador por tarjeta o bloque. Reformulado por D18: antes de que respondan los movimientos no se ve esto, sino el esqueleto (CA-RF20-63).

### CA-RF20-63 — Mientras llegan los movimientos solo se ve el saludo y el esqueleto (D18, issue #102)

- **Dado** una sesión activa de «Ana Prueba» y que `GET /transactions` aún no responde (por ejemplo, el arranque en frío de Render)
- **Cuando** el usuario abre el Inicio, en móvil y en escritorio
- **Entonces** ve «Hola, Ana Prueba» y, debajo, un solo contenedor con nombre accesible «Cargando tu resumen» (el esqueleto).
- **Y** no ve las pestañas «Mes» y «Rango», ni el selector de mes, ni los títulos o indicadores de las tarjetas («Balance del mes», «Ingresos», «Egresos», «Deuda pendiente», «Ahorro del mes», «Cargando tu balance»…), ni «Últimos movimientos», ni montos, ni los botones «+ Ingreso» y «− Egreso», ni «Ver reportes detallados →», ni «Reintentar …», ni avisos de error, ni «Aún no tienes movimientos».
- **Y** en el esqueleto no hay ningún texto ni control: no se puede tocar nada de él.

### CA-RF20-64 — Hasta que responden los movimientos no se consulta nada de las tarjetas

- **Dado** que `GET /transactions` aún no responde
- **Cuando** pasa el tiempo en el esqueleto
- **Entonces** solo se ha hecho la consulta de `transactions` (una vez); no se pidió `reports/period`, `indicators`, `savings/progress` ni `reports/comparison`.
- **Y** cuando los movimientos responden con datos, el esqueleto desaparece, se ve la vista completa de CA-RF20-12 y cada una de esas cuatro consultas se hace una vez (del mes actual).

### CA-RF20-65 — Sin movimientos: del esqueleto directo al estado vacío, sin destello

- **Dado** que `GET /transactions` responde sin movimientos
- **Cuando** llega la respuesta
- **Entonces** el esqueleto es lo último que se ve antes de «Aún no tienes movimientos» (CA-RF20-50 y 51): en ningún momento aparecieron las pestañas, el selector, las tarjetas ni los botones de la vista completa.
- **Y** no se hizo ninguna consulta de `reports/period`, `indicators`, `savings/progress` ni `reports/comparison`.

### CA-RF20-66 — Si fallan los movimientos, se ve la vista completa con el aviso, no el esqueleto ni el vacío

- **Dado** que `GET /transactions` falla (500 o sin conexión)
- **Cuando** llega el fallo
- **Entonces** el esqueleto desaparece y se ve la vista completa (pestañas, selector, tarjetas con sus datos o su indicador, botones) y «Últimos movimientos» con su aviso («No pudimos cargar tus últimos movimientos. …» o el de sin conexión) y «Reintentar movimientos» (CA-RF20-46). Nunca se queda en «Cargando tu resumen» ni se ve «Aún no tienes movimientos». Las cuatro consultas de las tarjetas se hacen entonces, una vez cada una.

### CA-RF20-67 — Si la sesión vence (401) en la primera consulta, se ve el login sin aviso propio

- **Dado** que `GET /transactions` responde 401
- **Cuando** llega la respuesta
- **Entonces** la sesión se cierra y se ve el login («Continuar con Google»), sin el esqueleto, sin avisos de error y sin la barra de navegación (como CA-RF20-49).

### CA-RF20-68 — Reintentar los movimientos no devuelve al esqueleto

- **Dado** el Inicio con la vista completa porque los movimientos fallaron la primera vez
- **Cuando** el usuario toca «Reintentar movimientos»
- **Entonces** la vista completa sigue en pantalla (pestañas, selector, tarjetas) y solo «Últimos movimientos» muestra su indicador «Cargando tus últimos movimientos»; el esqueleto «Cargando tu resumen» no vuelve a aparecer.

> El esqueleto es solo de la primera carga de cada apertura del Inicio: si el usuario cambia de sección con la barra y vuelve, el Inicio se abre de nuevo y vuelve a ser una primera carga.

### CA-RF20-46 — Una consulta que falla solo afecta a sus tarjetas

- **Dado** el Inicio en modo Mes, móvil y escritorio
- **Cuando** falla (500), en pruebas separadas: `reports/period`, `indicators`, `savings/progress` o `transactions`; las demás responden bien
- **Entonces**
  - `reports/period` → «Balance del mes» muestra «No pudimos cargar tu balance. Inténtalo de nuevo en unos minutos.» con «Reintentar balance»; las demás tarjetas, sus datos;
  - `indicators` → «Ingresos» y «Egresos» muestran cada una su aviso («…tus ingresos…», «…tus egresos…») con su «Reintentar»; «Balance del mes» y «Ahorro del mes» siguen con sus datos (sin la línea «% de ingresos», CA-RF20-26);
  - `savings/progress` → solo «Ahorro del mes» muestra «No pudimos cargar tu ahorro. …» con «Reintentar ahorro»;
  - `transactions` → solo «Últimos movimientos» muestra «No pudimos cargar tus últimos movimientos. …» con «Reintentar movimientos», y no se ve el estado vacío general ni el esqueleto «Cargando tu resumen» (CA-RF20-66).
- **Y** los botones «+ Ingreso» y «− Egreso», los accesos de «Deuda pendiente», «Ver reportes detallados →» y el selector siguen funcionando. Ningún aviso muestra el `message` del servidor.

### CA-RF20-47 — «Reintentar» repite solo la consulta de esa tarjeta

- **Dado** que `savings/progress` falló y las demás ya cargaron
- **Cuando** el usuario toca «Reintentar ahorro»
- **Entonces** solo se vuelve a consultar `savings/progress?month=2026-09` (una vez); las otras no se vuelven a consultar ni muestran su indicador; «Ahorro del mes» muestra su indicador de carga y luego sus datos. Lo mismo para cada tarjeta; «Ingresos» y «Egresos» comparten la consulta de `indicators`: tocar el «Reintentar» de cualquiera hace una sola consulta nueva y las dos se recuperan.

### CA-RF20-48 — Sin conexión, cada tarjeta lo dice

- **Dado** que las consultas fallan por falta de conexión
- **Cuando** termina de cargar
- **Entonces** cada tarjeta con datos muestra «No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.» con su «Reintentar …»; el saludo, el selector, los botones, la navegación y «Ver reportes detallados →» se ven y se pueden usar. La línea del mes anterior no se muestra (CA-RF20-16).

### CA-RF20-49 — Si la sesión vence (401), se ve el login

- **Dado** el Inicio abierto
- **Cuando** una consulta responde 401
- **Entonces** la sesión se cierra, se ve el login («Continuar con Google») y no queda ninguna tarjeta, aviso ni barra, como en el resto de la app.

### CA-RF20-50 — Vacío total en móvil (Figma 4:120, D11)

- **Dado** una sesión activa en móvil y que `transactions` responde sin movimientos
- **Cuando** termina de cargar
- **Entonces** ve «Hola, Ana Prueba», el título «Aún no tienes movimientos», el texto «Registra tu primer ingreso o egreso y aquí verás tu balance, tu ahorro y cómo va tu mes.» y los botones «+ Ingreso» y «− Egreso» (que abren el registro con su tipo, CA-RF20-29); no ve las pestañas «Mes» y «Rango», ni el selector de mes, ni tarjetas de balance, ingresos, egresos, deuda o ahorro, ni «Últimos movimientos», ni «Ver reportes detallados →».

### CA-RF20-51 — Vacío total en escritorio: el texto sin botones en el contenido

- **Dado** el mismo caso en escritorio
- **Cuando** termina de cargar
- **Entonces** ve «Aún no tienes movimientos» y el texto de ayuda, sin los botones «+ Ingreso» y «− Egreso» en el contenido (D7; siguen en la barra lateral, una sola vez cada uno), sin las pestañas «Mes» y «Rango» ni el selector de mes.

### CA-RF20-52 — Un mes sin movimientos, pero con historia, no es vacío total

- **Dado** que `transactions` trae movimientos de otros meses, y `reports/period`, `indicators` y `savings/progress` del mes responden ceros (`savedPercentage` y `committedPercentage` `null`, sin meta, comparación `periods: []`)
- **Cuando** termina de cargar
- **Entonces** ve las tarjetas con «$ 0» (sin «-$ 0», sin `NaN`, sin `undefined`), «Ahorro del mes» con el enlace «Definir mi meta de ahorro» y «Sin ingresos para calcular el porcentaje» donde corresponda, la lista «Últimos movimientos» y ningún aviso de error ni el estado vacío.

### CA-RF20-53 — Cifras límite se presentan sin calcular

- **Dado** respuestas del backend con valores de borde
- **Cuando** se muestran
- **Entonces** cero se ve «$ 0»; un valor entre -0,5 y 0 se ve «$ 0» y nunca «-$ 0»; negativos «-$ 250.000»; un decimal se redondea al peso solo al mostrar (1250000,6 → «$ 1.250.001»); un monto grande no se corta ni usa notación científica (1234567890 → «$ 1.234.567.890»); y un porcentaje `null` nunca se ve como 0 %.

### CA-RF20-54 — Fallos en modo Rango

- **Dado** el modo Rango
- **Cuando** `reports/period` falla (500 o sin conexión)
- **Entonces** solo «Balance del periodo» muestra su aviso con «Reintentar balance»; tocarlo hace una sola consulta nueva de `reports/period`. «Ingresos» y «Egresos» se ven (salen de `indicators?from&to`), y «Últimos movimientos», los botones y el selector no se afectan. Mientras cargan el reporte y los indicadores, las tres tarjetas muestran su indicador de carga.

> Cambia en el paquete #123 (`07-indicators-rango.md`, CA-RF43-F36): antes las tres tarjetas salían de una sola consulta y fallaban juntas; si fallan los indicadores del rango, «Ingresos» y «Egresos» muestran su aviso con «Reintentar ingresos» / «Reintentar egresos» y el balance se ve.

---

## Reglas de presentación del Inicio (agregado en refuerzo, issue #102)

> Agregado en refuerzo: reglas que ya cumple el Inicio y que las pruebas de pantalla no fijan una por una; las prueba directamente `__tests__/home-domain.test.ts`. No cambian lo que ve el usuario.

### CA-RF20-69 — El periodo del Rango y su texto

- **Dado** que hoy es una fecha cualquiera y el usuario elige 3, 6 o 12 meses
- **Cuando** el Inicio arma el periodo
- **Entonces** empieza el día 1 del mes que está (N − 1) meses antes del actual y termina hoy (D12); el texto lleva el nombre de cada extremo con el año una sola vez si ambos son del mismo año («Julio – Septiembre 2026») y el año en cada extremo si cruza de año («Septiembre 2025 – Febrero 2026»). Las opciones son 3, 6 y 12 meses y «Últimos movimientos» muestra 5.

### CA-RF20-70 — Qué se guarda de un fallo de consulta

- **Dado** que una consulta del Inicio falla
- **Cuando** se guarda el fallo
- **Entonces** si fue falta de conexión se guarda el aviso de conexión; si fue otro error (por ejemplo un 500) no se guarda ningún texto (cada tarjeta pone el suyo, D14, y nunca el `message` del servidor). En ambos casos se puede reintentar.

### CA-RF20-71 — El aviso de cada tarjeta

- **Dado** el fallo guardado de una consulta y el aviso propio de la tarjeta
- **Cuando** la tarjeta muestra el error
- **Entonces** muestra el aviso de conexión si lo hay y, si no, el suyo.

### CA-RF20-72 — Qué se dibuja según los movimientos (D18)

- **Dado** el estado de la consulta de movimientos
- **Cuando** el Inicio decide qué dibujar
- **Entonces** mientras carga por primera vez, el esqueleto; ya respondida sin movimientos, el estado vacío; con movimientos o con un fallo, la vista completa. Al reintentar no vuelve al esqueleto.

---

## Móvil y escritorio

### CA-RF20-55 — Escritorio: mismo contenido, sin botones de registro, con la barra lateral

- **Dado** el Inicio cargado en escritorio (1280 px), modo Mes
- **Cuando** el usuario lo recorre
- **Entonces** ve «Hola, Ana Prueba», las pestañas «Mes» y «Rango» (junto al selector, D16) y el selector de mes («Septiembre 2026» con «Mes anterior» y «Mes siguiente»), y después «Balance del mes», «Ingresos», «Egresos», «Ahorro del mes», «Deuda pendiente» y «Ver reportes detallados →», en ese orden en el árbol; ve «Últimos movimientos» (D6). Ve la barra lateral con «Inicio» seleccionado y no ve ninguna pestaña de la barra inferior (`tab` «Inicio», «Movim.», «Reportes» o «Más») ni el botón «Registrar movimiento».
- Que las cuatro primeras tarjetas estén en una fila y el selector arriba al centro lo revisa la puerta B.

> Decidido (D16): las pestañas «Mes» | «Rango» también están en escritorio, en la barra superior del contenido junto al selector.

### CA-RF20-56 — Un solo juego de controles a la vez y el mes sobrevive al cambio de ancho

- **Dado** el Inicio en «Agosto 2026», con 360 px
- **Cuando** la ventana se ensancha a 1280 px y se vuelve a estrechar
- **Entonces** en cada ancho hay una sola barra (la inferior en 360, la lateral en 1280), el Inicio sigue en «Agosto 2026» y muestra los datos de agosto, y en escritorio no aparecen los botones del Inicio (CA-RF20-31).

### CA-RF20-57 — Lo que ya no está en el Inicio (reemplaza a CA-RNF05-35 y 36 en la parte del Inicio)

- **Dado** el Inicio con sesión activa
- **Cuando** el usuario lo mira, en móvil y en escritorio
- **Entonces** sigue sin ver la lista provisional («Registrar ingreso», «Registrar egreso», «Movimientos», «Meta de ahorro», «Mis tarjetas», «Mis préstamos», «Presupuesto», «Ingresos recurrentes», «Seguridad social», «Mis categorías», «Mi perfil») ni el título «Aequo» (el logo solo vive en la barra lateral: en escritorio el texto «Aequo» aparece una sola vez, en móvil ninguna). Los únicos enlaces del contenido son «Ver tarjetas», «Ver préstamos», «Ver reportes detallados →», «Ver todos» y, sin meta, «Definir mi meta de ahorro».

### CA-RF20-61 — Saludo sin nombre (D17)

- **Dado** una sesión activa de un usuario sin nombre (texto vacío)
- **Cuando** el usuario abre el Inicio
- **Entonces** ve «Hola», a secas: sin coma, sin el correo y sin la palabra «undefined».

### CA-RF20-62 — El Inicio siempre abre en «Mes» y el Rango no se comparte con Reportes (D8)

- **Dado** el Inicio en modo «Rango» con «6 meses»
- **Cuando** el usuario abre «Reportes» (barra inferior) y vuelve al «Inicio»
- **Entonces** Reportes abre en «Mes» con el mes actual (consulta `month=2026-09`, no un rango), y el Inicio vuelve en modo «Mes» («Balance del mes» visible, «Balance del periodo» no).

---

## Idioma y accesibilidad

### CA-RF20-58 — El Inicio sale en inglés cuando el dispositivo está en inglés (D9)

- **Dado** una sesión activa y el dispositivo en inglés
- **Cuando** el usuario ve el Inicio en modo Mes y en modo Rango (móvil), y el vacío total
- **Entonces** todos los textos salen en inglés según D9 (incluidos el nombre del mes, el periodo «July – September 2026», los avisos de carga y de error y el esqueleto: «Loading your summary») y no queda ningún texto en español. Los nombres, descripciones y categorías que vienen del backend o del usuario se muestran como son.

### CA-RF20-59 — Se puede usar con lector de pantalla

- **Dado** el Inicio cargado
- **Cuando** se consulta por rol y nombre
- **Entonces** cada tarjeta tiene su título como encabezado (`header`) o se lee como una frase «<título>, <monto>» (por ejemplo «Balance del mes, $ 1.250.000»); la barra de avance es un `progressbar` con nombre y valor; los botones, enlaces, pestañas y opciones se encuentran por su nombre de D13; los indicadores de carga tienen nombre; y los avisos de error son `alert`. Ningún control depende solo de un ícono, un color o un signo (▲▼) para tener sentido.

### CA-RF20-60 — Lenguaje cotidiano y nada técnico (RNF-04)

- **Dado** el Inicio en cualquier estado
- **Cuando** el usuario lee los textos
- **Entonces** no ve nombres de campo, códigos de error ni el `message` del servidor («ownIncome», «INTERNAL_ERROR», «500»…), ni palabras contables («flujo de caja», «balance neto»); los textos son los del Figma o los de D14.

---

## Impacto en pruebas existentes (a aprobar con los criterios)

Pruebas que cambian porque el Inicio de hoy solo saluda y no hace consultas:

- `__tests__/navigation-screens.test.tsx`: CA-RNF05-35 (móvil y escritorio, «solo saluda», «sin cifras») y CA-RNF05-36 en su parte del Inicio (móvil: «ningún enlace», «el único botón es el +»; escritorio: «cada sección una sola vez como enlace», «los únicos botones son Ingreso, Egreso y Cerrar sesión») dejan de ser ciertas: pasan a CA-RF20-12, 13, 31, 55 y 57. La parte de CA-RNF05-34 (sin conexión, barras) y el resto no cambian.
- `__tests__/home.test.tsx`: sigue valiendo el saludo y los accesos por la barra; hay que revisar que no choquen con el contenido nuevo (todo `fetch` responde 500 en `mockBackend`: el Inicio mostrará sus avisos de error).
- `__tests__/idioma-acceso.test.tsx`, «Inicio en inglés» (CA-RF47-26, 09 y 04): renderizan `<Home />` suelto y sin backend simulado; ahora el Inicio hace consultas. Hay que simular el backend o pasarlos a la app real; el saludo en inglés («Hi, Ana») no cambia. Lo nuevo en inglés lo cubre CA-RF20-58.
- `__tests__/navigation-sidebar.test.tsx` y `navigation-bottom-bar.test.tsx`, `navigation-session.test.tsx`, `navigation-more-sheet.test.tsx`, `navigation-english.test.tsx`: abren «/» y buscan enlaces y botones por nombre. Con los nombres de D13 no deberían chocar («Ver tarjetas» ≠ «Tarjetas»; «Ingreso» y «Egreso» solo existen una vez en escritorio); si D13 se cambia, estas pruebas se rompen por nombres duplicados. En móvil, los conteos de `tab` (CA-RNF05-04, 05, 25) cambian por «Mes» y «Rango»: hay que contar solo los de la barra o buscar por nombre.
- `__tests__/reports-screen.test.tsx`: CA-RF14-14 «al salir y volver a entrar vuelve al mes actual» (línea 703, la reformulación aprobada está en `03-reportes-dashboard.md`) y, con el estado compartido en memoria, cualquier prueba que dependa de que Reportes abra siempre en «Septiembre 2026»: el estado compartido debe reiniciarse entre pruebas. CA-RF14-01 («al entrar se ve el mes actual») sigue valiendo mientras no se haya elegido otro mes. Hay que reformular CA-RF14-14 de `03-reportes-dashboard.md` con la aprobación del desarrollador (en Reportes, «salir y volver» conserva el mes elegido).
- `__tests__/integration-*.test.tsx` y `session-guard.test.tsx` (usan su propio árbol de rutas con `app/index`, con `fetch` que responde 404/vacío a lo no simulado): el Inicio mostrará avisos de error; deberían seguir pasando, pero hay que ejecutarlas y confirmar que el registro, el login y el perfil que empiezan en «/» no chocan con los botones nuevos (por eso D13 no usa «Registrar ingreso»).
- **Cambio D18 (issue #102):** en `home-states.test.tsx`, CA-RF20-45 (antes todas las consultas pendientes) pasa a tener los movimientos ya respondidos; sus indicadores y todo lo demás se conservan. Las demás pruebas del Inicio ya esperan datos de movimientos o fallan solo por otra consulta: no cambian.
- `criteria/03-navegacion.md`: nota en CA-RNF05-35 y 36 de que los reemplaza este archivo (la edita el tester cuando el desarrollador apruebe).

## Sin cubrir por pruebas (la puerta B lo revisa)

- Disposición: cuatro tarjetas en una fila en escritorio y en columna en móvil, selector arriba al centro, anchos y espacios; que el contenido termine sobre la barra inferior.
- Tamaño táctil de 44 px, contraste AA, paleta, modo oscuro, foco visible; el peso visual de «+ Ingreso» (oscuro) y «− Egreso» (gris); el largo real de la barra de avance y el círculo gris del usuario (decorativo, sin foto).
- El orden visual exacto y el recorte a una línea de nombres largos de movimientos.
- Los triángulos ▲▼ del Figma junto a «Ingresos» y «Egresos» y el texto «este mes» del escritorio: no se piden (serían decoración sin dato del backend).

## Dudas resueltas (2026-12-22)

0. D18 (issue #102): primera carga con esqueleto «Cargando tu resumen» hasta que responde `GET /transactions` (CA-RF20-63 a 68).

1. «Egresos»: D10 aceptada; en Rango Ingresos − Egresos puede no dar el balance (limitación conocida, pendiente del backend).
2. Vacío total: solo con `GET /transactions` vacío; sin selector ni pestañas (D11).
3. «Ver detalle ›»: no se muestra en este paquete (D15, CA-RF20-21).
4. Escritorio con «Mes» | «Rango» (D16) y D12 aceptadas.
5. Un indicador de carga por tarjeta o bloque (D14).
6. «Últimos movimientos» en Mes y en Rango.
7. D8: solo se comparte el mes del modo «Mes»; el Inicio siempre abre en «Mes» (CA-RF20-62); CA-RF14-14 de Reportes reformulado.
8. Dos cifras de ahorro aceptadas. **Limitación conocida:** «Ahorro del mes» usa `monthSavings` (bruto) y «% de ingresos» usa `savedPercentage` (sobre el ingreso neto); con aportes activos no son de la misma base.
9. Saludo sin nombre: «Hola» (D17, CA-RF20-61).
10. CA-RNF05-35 y la parte del Inicio de CA-RNF05-36 los reemplazan CA-RF20-12, 13, 31, 55 y 57 (nota agregada en `03-navegacion.md`).
11. D9, D12, D13, D14 y CA-RF20-39 aceptados como se propusieron.
