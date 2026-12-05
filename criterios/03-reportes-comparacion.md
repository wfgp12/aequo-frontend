# Criterios de aceptación — 3. Reportes y visualización: comparación entre periodos (paquete 3.3.3)

Estado: Aprobado (2026-12-04)

Cubre RF-15 (comparar la información financiera entre los periodos con movimientos) y RF-16 (elegir el tipo de dato a comparar: balance, ingresos y egresos, categoría) en el frontend: el adaptador `GET /reportes/comparacion`, una cuarta tarjeta "Comparar meses" y su montaje en la pantalla `/reportes`. El backend calcula todo (RNF-11): aquí solo se verifica qué se pide, qué se muestra y cómo se redondea al peso.

**No hay frame en Figma para esta función** (CLAUDE.md pide no inventar). Todo lo de diseño (ubicación, textos, orden, selector, despliegue) lo propuso el arquitecto y el desarrollador lo **aprobó el 2026-12-04**, marcado "Decisión aprobada" y numerado D1 a D12 al final. Si más adelante hay un diseño en Figma, se revisan estos criterios.

**Fuera de este paquete:**
- El método de pago (RF-16 lo lista; el backend lo rechaza con `400` hasta el paquete de RF-18). El selector no lo ofrece.
- Gráficas de comparación (ver D3: RF-17 pide barras; estas decisiones no las incluyen).
- Comparar dos meses cualquiera elegidos por el usuario, ver más de 6 meses (D2), la versión de escritorio.
- Cambios en las tarjetas existentes ("Ingresos vs egresos", "Egresos por categoría", "Evolución del balance") y en el selector de mes o rango.
- Cualquier suma, diferencia, porcentaje, variación entre meses, reorden, relleno de meses o redondeo calculado en el frontend (salvo el redondeo al peso al mostrar).
- El header `X-Zona-Horaria`: el cliente ya lo envía siempre (`03-zona-horaria.md`) y este endpoint lo ignora.
- Tamaño de toque (mínimo 44), contraste y modo claro y oscuro: **revisión visual**, no se prueba con Jest.

**Fuentes:**
- Especificación de Requisitos: RF-15 ("comparar su información financiera entre todos los periodos en los que tenga movimientos registrados"), RF-16 ("seleccionar el tipo de dato a analizar: categoría, método de pago, balance, ingresos/egresos"), RF-17 (balance y comparaciones "mediante gráficas de barras") y RF-20.
- CLAUDE.md: cálculos en el backend (RNF-11), carga y arranque en frío de Render (RNF-02), lenguaje sencillo (RNF-04), accesibilidad (RNF-06), modo claro y oscuro, dashboard solo indicadores, Reportes con selector de mes o rango compartido.
- Contrato `coordinacion/contratos/reportes-comparacion-evolucion.md` y su fuente de verdad, el Swagger del backend (`backend/src/reportes/reportes.controller.ts` y `dto/comparacion-respuesta.dto.ts` en `develop`; criterios del backend `backend/criterios/03-reportes-comparacion-evolucion.md`, CA-RF15 y CA-RF16). Contrato de errores `coordinacion/contratos/errores.md` (8.3.9) y el patrón de las tarjetas existentes (`03-reportes-evolucion.md`, `03-reportes-ingresos-egresos.md`, `03-reportes-por-categoria.md`, `03-reportes-dashboard.md`).

**Contrato del backend que importa aquí (`GET /reportes/comparacion`, con sesión):**
- Query: `tipo` obligatorio: `balance`, `ingresos-egresos` o `categoria` (cualquier otro valor, incluido `metodo-pago`, o ninguno → `400` con `tipo debe ser uno de: balance, ingresos-egresos, categoria`). `desde` y `hasta` opcionales e independientes, `YYYY-MM` (mes, ambos incluidos; máximo 120 meses; `desde` posterior a `hasta` → `400 desde no puede ser posterior a hasta`). Parámetros desconocidos → `400`. No usa `X-Zona-Horaria`.
- `200`: `{ tipo, desde: "YYYY-MM" | null, hasta: "YYYY-MM" | null, periodos: [...] }`. `desde` y `hasta` son los efectivos (lo enviado o, si se omitió, el primer o el último mes con movimientos).
  - **Solo aparecen los meses con al menos un movimiento**, del más antiguo al más reciente; los meses sin movimientos no aparecen (a diferencia de `/reportes/evolucion`, que los rellena con 0). Un rango o un usuario sin movimientos: `periodos: []`, `200`.
  - Cada periodo trae `periodo` (`YYYY-MM`) y, según el tipo: `balance`; o `ingresos` y `egresos`; o `total` y `categorias` (`[{ categoriaId: string | null, nombre, total, porcentaje }]`, misma forma y orden que `GET /reportes/categorias`: de mayor a menor total y, en empate, por nombre).
  - `balance` = ingresos − egresos − pagos de tarjeta − abonos a deuda; el dinero recibido no suma; **puede ser negativo**. `ingresos` y `egresos` son el ingreso y el gasto propio. Cada cifra es igual a la del mismo mes en `/reportes/periodo?mes=` y `/reportes/categorias?mes=`.
  - **Con `categoria`, el gasto incluye las compras con tarjeta por su valor completo en el mes de la compra** (los otros dos tipos no). Por eso el `total` de categorías de un mes puede no coincidir con los `egresos` de `ingresos-egresos`, y un mes que solo tiene compras con tarjeta aparece en `categoria` y no en `balance` ni en `ingresos-egresos`. El balance no cambia.
  - Un mes con movimientos pero sin gastos aparece en `categoria` con `total: 0` y `categorias: []`.
  - Los montos vienen sin redondear (ej. `1780197.87`, `300.30`); el redondeo al peso lo hace el cliente.
- `400` (`message` como arreglo, `code: VALIDACION`), `401` (`SESION_INVALIDA`), `500` (`ERROR_INTERNO`).

**Interfaz pública (aprobada con estos criterios; las pruebas la fijan con estos nombres):**
- Adaptador: `obtenerReporteComparacion(tipo: TipoComparacion, periodo?: { desde?: string; hasta?: string })` en `lib/api/reportes.ts` (meses `YYYY-MM`; sobre `requestAutenticado`, como `obtenerReporteEvolucion`). La consulta se arma siempre en el orden `tipo`, `desde`, `hasta`; un extremo `undefined` no se envía. Devuelve la respuesta del backend tal cual.
  - Tipos nuevos: `TipoComparacion = 'balance' | 'ingresos-egresos' | 'categoria'`; `PeriodoComparacion = { periodo: string; balance?: number; ingresos?: number; egresos?: number; total?: number; categorias?: CategoriaGasto[] }` (reutiliza `CategoriaGasto`); `ReporteComparacion = { tipo: TipoComparacion; desde: string | null; hasta: string | null; periodos: PeriodoComparacion[] }`.
- Hook: `useReporteComparacion(tipo, { desde, hasta })` en `lib/use-reporte-comparacion.ts`, que devuelve `{ reporte, cargando, error, reintentar }` como `useReporteEvolucion` (`error` ya es el texto para el usuario; un `401` deja `error` en `null`). Las pruebas **no lo prueban directo**: se verifica a través de la tarjeta.
- Componente: `TarjetaComparacionPeriodos` en `components/reportes/tarjeta-comparacion-periodos.tsx`, con la prop opcional `mes` (`YYYY-MM`, el mes final; sin ella, el mes actual del dispositivo), igual que `TarjetaEvolucionBalance`.
- Pantalla: `app/reportes.tsx` monta la tarjeta debajo de "Evolución del balance", con el mismo `mes` que ella (en modo Mes, el mes del selector; en modo Rango, el mes de "Hasta").
- Se reutilizan `mesActual` y `restarMeses` (`lib/fechas.ts`), `pesos` (`components/graficas/use-tema-grafica.ts`, ya escribe `-$250.000`), el botón `Button` y el patrón de carga, error y reintento de las otras tarjetas. Para nombrar el mes ("Septiembre 2026") el implementador reutiliza lo que ya hace el selector de `app/reportes.tsx`.
- Textos y etiquetas fijados por estos criterios: título "Comparar meses"; subtítulo "Últimos 6 meses hasta septiembre"; pestañas "Balance", "Ingresos y egresos" y "Por categoría" (lista de pestañas con la etiqueta "Tipo de comparación"); carga "Cargando comparación de meses"; error "No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos."; vacío "No hay movimientos en estos meses."; mes sin gastos "Sin gastos este mes."; etiquetas de las filas (CA-RF16-18).

**Convención de las pruebas:** hoy es el 17 de septiembre de 2026 (reloj simulado), mes actual `2026-09`. El backend se simula en el borde del adaptador (`jest.mock('@/lib/api/reportes')` en las pruebas de la tarjeta y de la pantalla, junto con los otros tres adaptadores; `fetch` en las del adaptador). La pantalla se prueba con los tres adaptadores de siempre más `obtenerReporteComparacion`.

**Datos de ejemplo** (los mismos en casi todos los criterios; `desde=2026-04`, `hasta=2026-09`; julio no tiene movimientos, así que no aparece; los números cuadran entre sí):

| Mes | `balance` | `ingresos` | `egresos` | `total` y `categorias` (por categoría) |
|---|---|---|---|---|
| `2026-06` (Junio 2026) | 2000000 | 3000000 | 1000000 | 1000000: Hogar 1000000 |
| `2026-08` (Agosto 2026) | -250000 | 500000 | 750000 | 750000: Alimentación 450000, Transporte 300000 |
| `2026-09` (Septiembre 2026) | 1780197.87 | 3000000 | 1219802.13 | 1219802.13: Alimentación 719802.13, Hogar 300000, Sin categoría (`categoriaId: null`) 200000 |

**Sobre los IDs:** `CA-RF15-xx` (qué periodos, el rango, carga, error y vacío, la pantalla) y `CA-RF16-xx` (el tipo de dato y lo que muestra cada uno) no se usaban en `criterios/`. Ojo: el backend usa los mismos IDs en su repositorio (`CA-RF15-01..16`, `CA-RF16-01..18`) para su lado; ver D1.

---

## Adaptador — `GET /reportes/comparacion`

### CA-RF15-01 — Un rango de meses se envía junto con el tipo

- **Dado** una sesión vigente
- **Cuando** se consulta la comparación de tipo `balance` de `desde: "2026-04"` a `hasta: "2026-09"`
- **Entonces** se envía `GET /reportes/comparacion?tipo=balance&desde=2026-04&hasta=2026-09`, con `Authorization: Bearer <JWT propio>`.

### CA-RF15-02 — Cada extremo se envía por separado y lo que falta no se envía

- **Dado** una sesión vigente
- **Cuando** se consulta el tipo `balance` sin rango (ni argumento ni objeto vacío)
- **Entonces** se envía `GET /reportes/comparacion?tipo=balance`.
- **Cuando** se consulta solo con `desde: "2026-04"`, o solo con `hasta: "2026-09"`
- **Entonces** se envía `?tipo=balance&desde=2026-04`, o `?tipo=balance&hasta=2026-09`, sin el otro extremo.
- **Y** un extremo pasado como `undefined` no se envía: nunca aparece el texto `undefined` en la URL.

### CA-RF16-01 — Los tres tipos se envían tal cual y ningún otro

- **Dado** una sesión vigente
- **Cuando** se consulta con `tipo` `ingresos-egresos`, y luego con `categoria`, ambos con `desde: "2026-04"` y `hasta: "2026-09"`
- **Entonces** se envía `?tipo=ingresos-egresos&desde=2026-04&hasta=2026-09` y `?tipo=categoria&desde=2026-04&hasta=2026-09` (el guion no se codifica).

> Decisión aprobada (D12): el método de pago no tiene valor en `TipoComparacion`; el backend lo rechaza con `400` hasta RF-18.

### CA-RF15-03 — La respuesta de balance llega tal como la manda el backend

- **Dado** que el backend responde `200` con `{ tipo: "balance", desde: "2026-06", hasta: "2026-09", periodos: [{ periodo: "2026-06", balance: 2000000 }, { periodo: "2026-08", balance: -250000 }, { periodo: "2026-09", balance: 1780197.87 }] }`
- **Cuando** el adaptador devuelve el resultado
- **Entonces** entrega `tipo`, `desde`, `hasta` y los tres periodos con los mismos valores y en el mismo orden (incluido el balance negativo y los decimales), sin redondear, reordenar, rellenar julio ni recalcular nada.

### CA-RF16-02 — La respuesta de ingresos y egresos llega tal cual

- **Dado** que el backend responde `200` con `tipo: "ingresos-egresos"` y los periodos `{ periodo: "2026-06", ingresos: 3000000, egresos: 1000000 }` y `{ periodo: "2026-09", ingresos: 3000000, egresos: 1219802.13 }`
- **Cuando** el adaptador devuelve el resultado
- **Entonces** entrega los dos periodos con `ingresos` y `egresos` iguales, sin redondear ni agregar `balance`.

### CA-RF16-03 — La respuesta por categoría llega tal cual, con sus categorías

- **Dado** que el backend responde `200` con `tipo: "categoria"` y un periodo `{ periodo: "2026-09", total: 1219802.13, categorias: [{ categoriaId: "665f1c2e9b1d4a0012ab3a01", nombre: "Alimentación", total: 719802.13, porcentaje: 59.0097 }, { categoriaId: null, nombre: "Sin categoría", total: 500000, porcentaje: 40.9903 }] }`, y otro `{ periodo: "2026-11", total: 0, categorias: [] }`
- **Cuando** el adaptador devuelve el resultado
- **Entonces** entrega ambos periodos con `total` y `categorias` iguales y en el mismo orden (incluido `categoriaId: null` y la lista vacía), sin redondear, reordenar ni recalcular nada.

### CA-RF15-04 — Sin movimientos llega vacío, no como error

- **Dado** que el backend responde `200` con `{ tipo: "balance", desde: null, hasta: null, periodos: [] }`, o con `{ tipo: "balance", desde: "2026-04", hasta: "2026-09", periodos: [] }`
- **Cuando** el adaptador devuelve el resultado
- **Entonces** entrega esa respuesta tal cual (`periodos` vacío, `desde` y `hasta` nulos o los enviados) y no lanza error.

### CA-RF15-05 — Un 400 llega como error con el texto del backend

- **Dado** que el backend responde `400` con `message: ["desde no puede ser posterior a hasta"]` (o `["tipo debe ser uno de: balance, ingresos-egresos, categoria"]`)
- **Cuando** se consulta la comparación
- **Entonces** quien llamó recibe un `ApiError` con status `400` y como mensaje el texto del backend (los del arreglo unidos con coma).

### CA-RF15-06 — Un 401 cierra la sesión

- **Dado** que el backend responde `401` (token vencido o inválido)
- **Cuando** se consulta la comparación
- **Entonces** se cierra la sesión local (la app vuelve al login) y quien llamó recibe un `ApiError` con status `401`.
- **Y** si ya no hay sesión (o venció localmente), no se llama al backend.

### CA-RF15-07 — Sin conexión llega como error de red

- **Dado** que la llamada no logra conectar con el servidor
- **Cuando** se consulta la comparación
- **Entonces** quien llamó recibe un `NetworkError`.

### CA-RF15-08 — Un fallo del servidor llega como error con su status

- **Dado** que el backend responde `500`
- **Cuando** se consulta la comparación
- **Entonces** quien llamó recibe un `ApiError` con status `500`.

---

## Hook — `useReporteComparacion`

No se prueba directo (como `useReporteEvolucion`): su comportamiento queda cubierto por los criterios de la tarjeta, que son los que ve el usuario: pide con el tipo y el rango recibidos (CA-RF15-10, CA-RF16-13), indica "cargando" mientras llega (CA-RF15-14), explica los errores (CA-RF15-15, 16, 19), reintenta con lo mismo (CA-RF15-17) e ignora respuestas viejas (CA-RF16-15, CA-RF15-22).

---

## Tarjeta "Comparar meses" — qué pide y qué muestra siempre

### CA-RF15-09 — Título y subtítulo con el mes final

- **Dado** la tarjeta con `mes="2026-09"`
- **Cuando** se muestra (cargando, con error, vacía o con datos)
- **Entonces** ve el título "Comparar meses" y, bajo él, el subtítulo "Últimos 6 meses hasta septiembre".
- **Y** con `mes="2026-02"` el subtítulo dice "Últimos 6 meses hasta febrero" (el nombre del mes final, en minúscula y sin año).

> Decisión aprobada (D11): título y subtítulo como los de "Evolución del balance", siempre visibles para que la tarjeta no cambie de forma.

### CA-RF15-10 — Al abrir pide los 6 meses que terminan en el mes recibido, con el tipo Balance

- **Dado** la tarjeta con `mes="2026-09"`
- **Cuando** se abre
- **Entonces** se pide `GET /reportes/comparacion?tipo=balance&desde=2026-04&hasta=2026-09` (seis meses, ambos extremos incluidos) y se hace una sola consulta.
- **Y** con `mes="2026-02"` se pide `desde=2025-09&hasta=2026-02` (el rango retrocede al año anterior), y con `mes="2026-12"`, `desde=2026-07&hasta=2026-12`.

> Decisión aprobada (D2): ventana fija de 6 meses, igual que "Evolución del balance". Restar meses es presentación (elegir qué ventana pedir), no un cálculo financiero (RNF-11).

### CA-RF15-11 — Sin `mes`, la ventana termina en el mes actual del dispositivo

- **Dado** la tarjeta sin `mes` y que hoy es el 17 de septiembre de 2026 (fecha local del dispositivo)
- **Cuando** se abre
- **Entonces** se pide `?tipo=balance&desde=2026-04&hasta=2026-09`, el subtítulo dice "Últimos 6 meses hasta septiembre" y se hace una sola consulta.

### CA-RF16-04 — Un selector con tres tipos, Balance elegido

- **Dado** la tarjeta, en cualquier estado (cargando, error, vacía o con datos)
- **Cuando** el usuario la ve
- **Entonces** ve tres opciones, "Balance", "Ingresos y egresos" y "Por categoría", con "Balance" seleccionada; no ve "Método de pago".

> Decisión aprobada (D10, D12): el selector siempre está visible; Balance es el tipo inicial; el método de pago queda fuera.

### CA-RF15-12 — Los meses se muestran en el orden del backend

- **Dado** que el backend responde (tipo `balance`) los meses `2026-06`, `2026-08` y `2026-09`, en ese orden
- **Cuando** termina de cargar
- **Entonces** ve las filas "Junio 2026", "Agosto 2026" y "Septiembre 2026", de arriba abajo, en ese orden: el más antiguo primero, como llegan; el frontend no los reordena.

> Decisión aprobada (D4): se respeta el orden del backend (antiguo a reciente), igual que "Evolución del balance" justo arriba; no hay código de reorden.

### CA-RF15-13 — Los meses sin movimientos no aparecen y no se rellenan

- **Dado** que el backend responde solo `2026-06`, `2026-08` y `2026-09` (julio no viene)
- **Cuando** termina de cargar
- **Entonces** ve exactamente tres filas; no ve "Julio 2026" ni una fila en cero, ni "Abril 2026" ni "Mayo 2026".
- **Y** si el backend responde un solo mes, ve esa única fila, sin error, sin mensaje especial y sin completar hasta seis; y si el mes elegido en la pantalla no viene en la respuesta, no se agrega.

> Decisión aprobada (D7): no se inventa ninguna fila. El subtítulo dice qué ventana se pidió; con menos de dos meses la tarjeta simplemente muestra lo que hay.

---

## Tarjeta "Comparar meses" — lo que muestra cada tipo

### CA-RF16-05 — Balance: una fila por mes con su balance

- **Dado** la tarjeta con el tipo "Balance" y los datos de ejemplo
- **Cuando** termina de cargar
- **Entonces** ve "Junio 2026 $2.000.000", "Agosto 2026 -$250.000" y "Septiembre 2026 $1.780.198" (mes y balance en pesos, redondeado al peso solo al mostrar).
- **Y** el nombre del mes sale del `periodo` de cada fila: con los periodos `2025-12` y `2026-01` ve "Diciembre 2025" y "Enero 2026" (año siempre visible, aunque la ventana cruce de año).

> Decisión aprobada (D5): "Mes Año" con la inicial en mayúscula, como el selector de la pantalla.

### CA-RF16-06 — Los montos se escriben en pesos, con el signo delante y sin decimales

- **Dado** balances (o ingresos, egresos y totales) de `1500000`, `0`, `1234.6`, `-250000` y `-1234.6`
- **Cuando** se muestran
- **Entonces** se escriben `$1.500.000`, `$0`, `$1.235`, `-$250.000` y `-$1.235`: signo de pesos, puntos de miles, redondeo al peso solo al mostrar, y el signo "menos" antes del signo de pesos.
- **Y** el negativo se distingue por el signo, no solo por el color (RNF-06).

> Decisión aprobada (D6): se reutiliza `pesos`, el mismo formato de las otras tarjetas de Reportes.

### CA-RF16-07 — Ingresos y egresos: cada mes con sus dos montos

- **Dado** que el usuario toca "Ingresos y egresos" y el backend responde los datos de ejemplo de ese tipo
- **Cuando** termina de cargar
- **Entonces** ve, en la fila de cada mes, el texto "Ingresos" con su monto y el texto "Egresos" con su monto: Junio 2026 con $3.000.000 y $1.000.000; Agosto 2026 con $500.000 y $750.000; Septiembre 2026 con $3.000.000 y $1.219.802.
- **Y** no ve un balance, una diferencia ni un porcentaje en esas filas: el frontend no resta ni calcula nada.

### CA-RF16-08 — Por categoría: cada mes con su total, con las categorías cerradas

- **Dado** que el usuario toca "Por categoría" y el backend responde los datos de ejemplo de ese tipo
- **Cuando** termina de cargar
- **Entonces** ve "Junio 2026 $1.000.000", "Agosto 2026 $750.000" y "Septiembre 2026 $1.219.802" (el `total` de cada mes, tal como llega) y todavía no ve los nombres de las categorías.

### CA-RF16-09 — Al tocar un mes se despliegan sus categorías

- **Dado** la tarjeta "Por categoría" con los datos de ejemplo
- **Cuando** el usuario toca la fila "Septiembre 2026"
- **Entonces** ve debajo, en el orden que manda el backend, "Alimentación $719.802", "Hogar $300.000" y "Sin categoría $200.000" (nombre y monto redondeado al peso); no ve las categorías de Junio ni de Agosto.
- **Y** no ve porcentajes ni barras: solo nombre y monto, tal como llegan (el frontend no calcula ni reordena).

> Decisión aprobada (D8): el despliegue es una lista de nombre y monto. Los porcentajes que manda el backend no se muestran.

### CA-RF16-10 — Tocar de nuevo oculta, y cada mes se abre por separado

- **Dado** el mes "Septiembre 2026" desplegado
- **Cuando** el usuario toca otra vez "Septiembre 2026"
- **Entonces** vuelve a ocultar sus categorías.
- **Y** si abre "Agosto 2026" mientras "Septiembre 2026" está abierto, ve las categorías de los dos a la vez (abrir uno no cierra el otro).

### CA-RF16-11 — Un mes con movimientos pero sin gastos

- **Dado** que el backend responde un mes con `total: 0` y `categorias: []` en el tipo "Por categoría"
- **Cuando** termina de cargar y el usuario toca esa fila
- **Entonces** ve el mes con "$0" y, al tocarlo, "Sin gastos este mes."; sin `NaN` y sin error.

### CA-RF16-12 — Cada tipo muestra lo que manda el backend, aunque no coincida con otro

- **Dado** que, para `2026-09`, el tipo "Ingresos y egresos" responde `egresos: 900000` y el tipo "Por categoría" responde `total: 1000000` (hay una compra con tarjeta de 100.000 que solo cuenta como gasto por categoría), y que "Por categoría" trae además `2026-05` con `total: 200000` y ese mes no viene en "Balance" ni en "Ingresos y egresos"
- **Cuando** el usuario mira "Ingresos y egresos" y luego "Por categoría"
- **Entonces** en la primera ve Septiembre 2026 con egresos "$900.000" y no ve "Mayo 2026"; en la segunda ve Septiembre 2026 con "$1.000.000" y "Mayo 2026" con "$200.000".
- **Y** la tarjeta no iguala los números, no suma ni resta las compras con tarjeta, no quita el mes extra ni agrega una nota.

> Decisión aprobada (D9): sin texto aclaratorio, igual que "Egresos por categoría", que ya incluye las compras con tarjeta sin avisarlo. Si el desarrollador prefiere una nota, se agrega el criterio.

### CA-RF16-13 — Cambiar de tipo vuelve a consultar con el mismo rango

- **Dado** la tarjeta con `mes="2026-09"` mostrando "Balance"
- **Cuando** el usuario toca "Ingresos y egresos"
- **Entonces** se pide `GET /reportes/comparacion?tipo=ingresos-egresos&desde=2026-04&hasta=2026-09` (el mismo rango), mientras llega ve el indicador de carga (no las filas del balance como si fueran de ingresos y egresos) y después ve los datos de ese tipo, con "Ingresos y egresos" seleccionada.
- **Y** lo mismo con "Por categoría" (`tipo=categoria`).
- **Y** al volver a "Balance" se pide otra vez (no se guardan respuestas anteriores) y las categorías de "Por categoría" empiezan cerradas cada vez.

> Decisión aprobada (D10): sin caché; siempre datos frescos (RNF-12).

### CA-RF16-14 — Tocar el tipo ya elegido no consulta, y el doble toque es una sola consulta

- **Dado** la tarjeta mostrando "Balance"
- **Cuando** el usuario toca "Balance"
- **Entonces** no se hace una consulta nueva ni vuelve a verse el indicador de carga.
- **Cuando** toca "Por categoría" dos veces seguidas
- **Entonces** se envía una sola solicitud con `tipo=categoria`.

### CA-RF16-15 — Una respuesta vieja no pisa la nueva

- **Dado** que el usuario toca "Ingresos y egresos" y, antes de que responda, toca "Por categoría"
- **Cuando** la respuesta de "Ingresos y egresos" llega después que la de "Por categoría" (o al final)
- **Entonces** la tarjeta sigue mostrando solo los datos de "Por categoría" con esa pestaña seleccionada; la respuesta vieja se ignora, y tampoco un error de la consulta vieja reemplaza lo que se ve.

---

## Tarjeta "Comparar meses" — carga, errores y vacío

### CA-RF15-14 — Mientras carga muestra un indicador

- **Dado** que el backend aún no responde (por ejemplo, el arranque en frío de Render, RNF-02)
- **Cuando** el usuario ve la tarjeta
- **Entonces** ve el título "Comparar meses", el subtítulo, el selector de tipos y un indicador "Cargando comparación de meses"; no ve filas, ni un mensaje de vacío, ni un error.

### CA-RF15-15 — Si el servidor falla, avisa en lenguaje sencillo y permite reintentar

- **Dado** que el backend responde con un error (cualquier `ApiError`, por ejemplo `500` o un `400`)
- **Cuando** termina la consulta
- **Entonces** ve "No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos." como aviso (`role="alert"`) y un botón "Reintentar"; no ve filas ni el texto técnico del backend.

> Decisión aprobada (D11): el texto sigue el patrón "No pudimos cargar …" de las otras tarjetas. Los errores `400` con `code` `VALIDACION` también usan este texto general (`errores.md`, regla 3).

### CA-RF15-16 — Si no hay conexión, lo dice y permite reintentar

- **Dado** que la consulta falla por falta de conexión
- **Cuando** el usuario ve la tarjeta
- **Entonces** ve "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." y un botón "Reintentar".

### CA-RF15-17 — "Reintentar" vuelve a consultar lo mismo

- **Dado** la tarjeta con el aviso de error, con el tipo "Por categoría" elegido y `mes="2026-09"`
- **Cuando** el usuario toca "Reintentar"
- **Entonces** el aviso desaparece, ve de nuevo el indicador de carga, se hace una nueva consulta con el mismo tipo y el mismo rango (`tipo=categoria&desde=2026-04&hasta=2026-09`) y, si ahora responde, ve los datos.

### CA-RF15-18 — Doble toque en "Reintentar"

- **Dado** la tarjeta con el aviso de error
- **Cuando** el usuario toca "Reintentar" dos veces seguidas
- **Entonces** se envía una sola solicitud al backend.

### CA-RF15-19 — Un 401 no muestra aviso propio

- **Dado** que el backend responde `401`
- **Cuando** termina la consulta
- **Entonces** la tarjeta no muestra aviso de error ni botón "Reintentar" (la sesión ya se cerró y la app vuelve al login).

### CA-RF15-20 — Sin movimientos en esos meses, un aviso sencillo

- **Dado** que el backend responde `200` con `periodos: []` (en cualquiera de los tres tipos)
- **Cuando** termina de cargar
- **Entonces** ve el título, el subtítulo, el selector y el aviso "No hay movimientos en estos meses."; sin filas, sin `NaN` y sin error.

> Decisión aprobada (D11): el aviso es el de "Evolución del balance". El vacío es solo `periodos: []`: si el backend manda meses, aunque todo valga 0, se muestran.

### CA-RF16-16 — Con error o vacío se puede cambiar de tipo

- **Dado** la tarjeta con el aviso de error (o con el aviso de vacío) de "Por categoría"
- **Cuando** el usuario toca "Balance"
- **Entonces** el aviso desaparece, ve el indicador de carga, se pide `tipo=balance` con el mismo rango y, si responde, ve las filas de balance; el selector nunca dejó de estar visible ni usable.

---

## Tarjeta "Comparar meses" — cuando cambia el mes final

### CA-RF15-21 — Al cambiar el mes se pide de nuevo y se conserva el tipo

- **Dado** la tarjeta con `mes="2026-09"` mostrando "Por categoría"
- **Cuando** el mes cambia a `2026-10`
- **Entonces** se hace una nueva consulta `?tipo=categoria&desde=2026-05&hasta=2026-10`, el subtítulo pasa a "Últimos 6 meses hasta octubre", mientras llega ve el indicador de carga (no las filas de septiembre como si fueran de octubre), "Por categoría" sigue seleccionada, y después ve los datos nuevos con las categorías cerradas.

### CA-RF15-22 — Una respuesta vieja de otro mes no pisa la nueva

- **Dado** que se pidió `mes="2026-09"` y, antes de que responda, el mes cambió a `2026-10`
- **Cuando** la respuesta de septiembre llega después que la de octubre (o al final)
- **Entonces** la tarjeta sigue mostrando solo lo de octubre; la respuesta de septiembre se ignora, y tampoco un error de la consulta vieja reemplaza lo que se ve.

---

## Accesibilidad

### CA-RF16-17 — El selector se anuncia como pestañas

- **Dado** la tarjeta
- **Cuando** un lector de pantalla recorre el selector
- **Entonces** encuentra una lista de pestañas con la etiqueta "Tipo de comparación" y tres pestañas, "Balance", "Ingresos y egresos" y "Por categoría", cada una con su estado seleccionada o no seleccionada (solo una seleccionada).

### CA-RF16-18 — Cada fila se lee completa

- **Dado** la tarjeta con los datos de ejemplo
- **Cuando** un lector de pantalla recorre las filas
- **Entonces** cada una se lee como un solo elemento:
  - Balance: "Septiembre 2026, balance $1.780.198" y "Agosto 2026, balance -$250.000".
  - Ingresos y egresos: "Septiembre 2026, ingresos $3.000.000, egresos $1.219.802".
  - Por categoría: "Septiembre 2026, total $1.219.802" (esta es un botón).

### CA-RF16-19 — Las filas de categoría anuncian si están abiertas y se leen completas

- **Dado** la tarjeta "Por categoría" con "Septiembre 2026" cerrada
- **Cuando** un lector de pantalla llega a esa fila
- **Entonces** es un botón con el estado "desplegado: no"; al tocarla pasa a "desplegado: sí" y cada categoría se lee como un solo elemento ("Alimentación, $719.802", "Hogar, $300.000", "Sin categoría, $200.000").

---

## Montaje en la pantalla `/reportes`

### CA-RF15-23 — Una cuarta tarjeta, debajo de "Evolución del balance"

- **Dado** que el backend responde con datos a las cuatro consultas
- **Cuando** termina de cargar la pantalla
- **Entonces** ve, de arriba abajo, bajo el selector: "Ingresos vs egresos", "Egresos por categoría", "Evolución del balance" y "Comparar meses" (con su subtítulo "Últimos 6 meses hasta septiembre"), cada una con sus datos.

### CA-RF15-24 — En modo Mes pide los 6 meses hasta el mes del selector

- **Dado** la pantalla de reportes en modo "Mes", con "Septiembre 2026"
- **Cuando** el usuario abre la pantalla
- **Entonces** la comparación pide `GET /reportes/comparacion?tipo=balance&desde=2026-04&hasta=2026-09`, una sola consulta, y las otras tres tarjetas siguen pidiendo lo suyo (sin consultas sin periodo).

### CA-RF15-25 — En modo Rango termina en el mes de "Hasta"

- **Dado** la pantalla en modo "Rango" con Desde 2026-09-01 y Hasta 2026-09-17
- **Cuando** el usuario abre esa pestaña
- **Entonces** la comparación pide `tipo=balance&desde=2026-04&hasta=2026-09` y su subtítulo dice "Últimos 6 meses hasta septiembre".
- **Cuando** cambia Hasta a otro día del mismo mes
- **Entonces** la comparación no consulta de nuevo (depende solo del mes de "Hasta"); si cambia a un día de agosto, pide `desde=2026-03&hasta=2026-08`.

### CA-RF15-26 — Al cambiar de mes, la comparación pide de nuevo con el tipo elegido

- **Dado** la pantalla en "Septiembre 2026", con "Ingresos y egresos" elegido en la comparación
- **Cuando** el usuario toca "Mes anterior"
- **Entonces** la comparación pide `GET /reportes/comparacion?tipo=ingresos-egresos&desde=2026-03&hasta=2026-08`, muestra su indicador de carga y luego los datos nuevos, con "Ingresos y egresos" todavía seleccionada; una consulta nueva de cada tarjeta.

### CA-RF15-27 — Un error en la comparación no afecta a las otras tarjetas

- **Dado** que la comparación falla (`500`) y las otras tres responden bien
- **Cuando** termina de cargar
- **Entonces** ve las tres tarjetas con sus datos y en "Comparar meses" el aviso "No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos." con su botón "Reintentar".
- **Y** lo contrario también: si falla otra tarjeta, la comparación muestra sus filas.

### CA-RF15-28 — "Reintentar" repite solo la consulta de la comparación

- **Dado** que "Comparar meses" muestra su aviso de error y las otras tres ya cargaron
- **Cuando** el usuario toca "Reintentar" en esa tarjeta
- **Entonces** solo la comparación vuelve a consultar (con el periodo que tiene la pantalla en ese momento y el tipo que tenía); las otras tres no hacen una consulta nueva ni vuelven a mostrar su indicador.

### CA-RF15-29 — Sin conexión, la comparación también lo dice

- **Dado** que las cuatro consultas fallan por falta de conexión
- **Cuando** termina de cargar
- **Entonces** cada tarjeta muestra "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." y su botón "Reintentar" (cuatro avisos, uno por tarjeta); el título "Reportes" y el selector de mes siguen visibles y usables.

### CA-RF15-30 — Sin movimientos, la comparación muestra su vacío y no vacía a las otras

- **Dado** que el backend responde sin movimientos a las cuatro consultas
- **Cuando** termina de cargar
- **Entonces** "Comparar meses" muestra "No hay movimientos en estos meses." junto a su selector de tipos, y cada una de las otras tres, su propio aviso de vacío.
- **Y** si solo la comparación viene vacía, las otras tres siguen mostrando sus datos.

### CA-RF16-20 — El tipo elegido no se recuerda al salir de la pantalla

- **Dado** la pantalla de reportes con "Por categoría" elegido en la comparación
- **Cuando** el usuario sale de Reportes y vuelve a entrar
- **Entonces** la comparación vuelve a empezar en "Balance" y pide `tipo=balance`.

> Decisión aprobada (D10): mientras la pantalla está abierta, el tipo se conserva al cambiar el mes, el modo (Mes o Rango) o el rango; al salir se pierde, como el resto de lo elegido en Reportes (CA-RF14-14).

---

## Cambios a criterios y pruebas ya aprobadas (aprobados el 2026-12-04, ver D12)

La tarjeta nueva toca lo que 3.3.1 ya fijó con "tres tarjetas" y con un `jest.mock('@/lib/api/reportes')` de tres adaptadores:
- `03-reportes-dashboard.md`: CA-RF14-01, 03 y 06 ("las tres tarjetas piden…", "una consulta cada una") y CA-RF20-03 a 09 ("las tres tarjetas", "tres avisos") pasan a cuatro tarjetas. Sus nuevas versiones para la comparación son CA-RF15-23 a 30 de este archivo.
- `__tests__/reportes-pantalla.test.tsx`: su `jest.mock('@/lib/api/reportes', …)` no define `obtenerReporteComparacion`; al montar la tarjeta nueva la pantalla falla. Hay que agregar ese adaptador al mock y ajustar los conteos de "tres" a "cuatro". El desarrollador dio permiso expreso (2026-12-04) para modificarla; las notas de `03-reportes-dashboard.md` ya apuntan a CA-RF15-23 a 30.

---

## Resumen

- Criterios: 50 (CA-RF15-01 a CA-RF15-30 y CA-RF16-01 a CA-RF16-20). Adaptador 11 (CA-RF15-01 a 08, CA-RF16-01 a 03); qué pide y muestra la tarjeta 17 (CA-RF15-09 a 13, CA-RF16-04 a 15); carga, error y vacío 8 (CA-RF15-14 a 20, CA-RF16-16); cambio de mes 2 (CA-RF15-21 y 22); accesibilidad 3 (CA-RF16-17 a 19); montaje en la pantalla 9 (CA-RF15-23 a 30 y CA-RF16-20). El hook se verifica a través de la tarjeta (no tiene criterios propios).
- Cambios que pide a código existente: `lib/api/reportes.ts` gana `obtenerReporteComparacion` y sus tipos; archivos nuevos `lib/use-reporte-comparacion.ts` y `components/reportes/tarjeta-comparacion-periodos.tsx`; `app/reportes.tsx` monta la tarjeta. `GraficaBarras`, `pesos` y las tarjetas existentes no cambian.
- Contrastar con el Swagger de `/api/docs` al integrar (el contrato dice que `GET /reportes/comparacion` está implementado en `develop`).

## Decisiones aprobadas por el desarrollador (2026-12-04)

1. **D1 — IDs.** Se usan `CA-RF15-xx` y `CA-RF16-xx` como pidió el arquitecto; no chocan con nada en `criterios/` del frontend. Aprobado así (sin la letra F): el backend usa los mismos prefijos en su repositorio, para su lado.
2. **D2 — Ventana de 6 meses.** Se aprobó 6 meses hasta el mes elegido (en modo Rango, el mes de "Hasta"), igual que Evolución. Ojo: RF-15 dice "todos los periodos con movimientos"; con 6 meses queda cubierto solo en parte. Alternativa descartada: sin `desde` ni `hasta` (todos, hasta 120 filas) ignora el selector de mes. Un "ver más meses" sería otro paquete. Si el rango pedido no llega al mes elegido (ese mes sin movimientos), no se agrega fila ni aviso (CA-RF15-13).
3. **D3 — Sin gráficas.** Se aprobó lista de filas, sin gráficas. **Razón en contra (no adoptada):** RF-17 pide "balance y comparaciones entre periodos mediante gráficas de barras", y el Swagger describe este endpoint "para una gráfica de barras o de líneas". Alternativa descartada: barras con `GraficaBarras` solo para "Balance" (un valor por mes, el componente ya soporta negativos y no cambia); "Ingresos y egresos" necesitaría barras dobles (cambio a `GraficaBarras`) y "Por categoría" no encaja. Sería un paquete aparte con su Figma.
4. **D4 — Orden de las filas.** Se aprobó respetar el orden del backend (antiguo a reciente): es lo más simple (cero código), coincide con la línea de Evolución justo arriba y no es una "decisión del cliente" (RNF-11). Alternativa descartada: invertir en el cliente para mostrar el más reciente primero (como Movimientos); es presentación, pero agrega código y un criterio.
5. **D5 — Nombre del mes en cada fila.** "Septiembre 2026" (inicial mayúscula y año siempre), como el selector; así no hay ambigüedad si la ventana cruza de año.
6. **D6 — Montos y signo.** Con `pesos` (`$1.780.198`, `-$250.000`), como las otras tarjetas; el signo "menos" es obligatorio (no solo el color). Si se quiere color rojo para negativos, es revisión visual.
7. **D7 — Un solo mes o el mes elegido ausente.** Se muestra lo que llega, sin mensaje especial ni filas inventadas.
8. **D8 — Despliegue por categoría.** Cada mes se abre por separado, todos cerrados al inicio, lista de nombre y monto sin porcentaje ni barras; un mes sin gastos dice "Sin gastos este mes.". Alternativas descartadas: un solo mes abierto a la vez (acordeón), o mostrar el porcentaje que ya manda el backend.
9. **D9 — Compras con tarjeta.** Sin nota aclaratoria: cada tipo muestra lo que manda el backend, aunque el total por categoría no coincida con los egresos y aparezcan meses que solo tienen compras. Alternativa descartada: una línea gris "Incluye las compras con tarjeta, por su valor completo en el mes de la compra." bajo el selector, solo en "Por categoría".
10. **D10 — El selector de tipo.** Siempre visible (también cargando, con error y vacío); cambiar de tipo siempre consulta de nuevo (sin caché); tocar el tipo ya elegido no consulta; el tipo se conserva al cambiar mes, modo o rango y se pierde al salir de Reportes (CA-RF16-20).
11. **D11 — Textos nuevos.** "Comparar meses"; "Últimos 6 meses hasta septiembre"; "Cargando comparación de meses"; "No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos."; "No hay movimientos en estos meses." (el de Evolución); "Sin gastos este mes."; pestañas "Balance", "Ingresos y egresos" y "Por categoría"; etiqueta de las pestañas "Tipo de comparación".
12. **D12 — Alcance y cambios a lo existente.** El método de pago queda fuera (RF-16 solo se cubre en tres de sus cuatro tipos hasta el paquete de RF-18; el backend lo rechaza con `400`). Los criterios y las pruebas de 3.3.1 que dicen "tres tarjetas" y el mock de `reportes-pantalla.test.tsx` se actualizan (sección anterior) con permiso expreso del desarrollador.
