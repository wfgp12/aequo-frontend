# Criterios de aceptación — 4. Ahorro: recomendaciones del mes (paquete 4.2.3)

Estado: Aprobado (2026-12-04). El desarrollador aprobó los criterios y las decisiones D1 a D10 según la recomendación de cada una (D9: el recuadro "Referencia" queda fuera).

Cubre RF-46 (el usuario recibe recomendaciones sobre su ahorro del mes consultado, ADR-0015) en el frontend: mostrar, en la pantalla `/meta-de-ahorro`, las recomendaciones que calcula el backend en `GET /ahorro/recomendaciones`. El criterio de la EDT es mostrar las recomendaciones de ahorro. El backend (4.2.1 y 4.2.2, ya mezclado en `develop`) aplica las reglas y redacta el texto; aquí solo se verifica qué ve el usuario, qué se pide y cómo se explican los errores (RNF-11: la pantalla no calcula, no redondea y no arma textos con las cifras: muestra el `mensaje` del backend tal como llega).

**Fuera de este paquete (queda anotado, no se prueba aquí):**
- Las reglas (cuándo sale cada recomendación, el umbral del 30 %, solo la categoría de mayor aumento, que "meta en riesgo" no salga junto a "gastas más de lo que ganas"): son del backend (`aequo-backend/criterios/04-recomendaciones.md`, CA-RF46-01..63). El frontend no las repite ni las verifica.
- Que el gasto por categoría hoy no incluya compras con tarjeta: es del backend (paquete aparte para ambos endpoints). No es asunto de la interfaz.
- Alertas o notificaciones (siguen fuera del alcance, ADR-0015), botones o enlaces dentro de una recomendación (por ejemplo, "ver esa categoría") y las cifras de `datos` (el frontend no las usa; ver D4).
- El recuadro "Referencia: Tu ahorro promedio de los últimos 3 meses fue de…" del Figma: ADR-0015 no incluye esa regla y el contrato no entrega ese promedio (ver D9).
- Mostrar recomendaciones en el dashboard (solo muestra indicadores, CLAUDE.md), la versión de escritorio (1280 px) y el selector de mes (ver D10).
- El icono y el color de cada código, el tamaño y el aspecto, en modo claro y oscuro: **revisión visual contra Figma**, no se prueba con Jest.
- Doble toque: el paquete no guarda ni elimina nada; solo tiene un botón "Reintentar", que al tocarlo deja de verse (pasa a "cargando"). El doble toque en "Guardar meta" ya lo cubre `04-ahorro-meta.md`; aquí solo se verifica que produzca una sola actualización de las recomendaciones (CA-RF46-F20).

**Fuentes:** Especificación de Requisitos (RF-46 aún no está en la Especificación: su cambio de alcance es ADR-0015), ADR-0015 (cinco reglas fijas, sin IA, sin guardarse), CLAUDE.md (cálculos en el backend, RNF-11; carga y arranque en frío de Render, RNF-02; lenguaje sencillo, RNF-04; accesibilidad, RNF-06; modo claro y oscuro; el dashboard solo muestra indicadores), contrato `coordinacion/contratos/recomendaciones.md` (ACORDADO, backend implementado en `develop`), contrato de errores `coordinacion/contratos/errores.md` y criterios `08-codigos-de-error.md` (8.3.9). **Figma:** el agente tester no pudo abrir el archivo en esta tarea; por los criterios anteriores, el frame móvil "Meta de ahorro" (sección 09, nodo 19:2) solo tiene el recuadro "Referencia: Tu ahorro promedio…" y **no se conoce un frame de recomendaciones**. La ubicación y los textos propios quedan como decisiones por aprobar (D1, D4); si el desarrollador tiene un frame, hay que traerlo antes de aprobar.

**Contrato del backend que importa aquí** (`GET /ahorro/recomendaciones`, con sesión):
- Query opcional: `mes=YYYY-MM`. Respuesta `200`: `{ periodo, recomendaciones: [{ codigo, mensaje, datos }] }`; la lista es `[]` si ninguna regla aplica.
- `mensaje`: texto en español listo para mostrar (pesos redondeados y con punto de miles). `datos`: cifras sin redondear (el frontend no las usa).
- Cinco códigos, siempre en este orden: `SIN_META`, `GASTOS_SUPERAN_INGRESO`, `META_EN_RIESGO`, `CATEGORIA_DISPARADA`, `META_CUBIERTA`. Pueden salir varias a la vez (por ejemplo `GASTOS_SUPERAN_INGRESO` con `CATEGORIA_DISPARADA`); el frontend no sabe ni necesita saber cuáles se combinan.
- Un mes futuro o sin movimientos responde `200`. Un parámetro distinto de `mes` o un `mes` mal formado responde `400`.
- `X-Zona-Horaria` es opcional; la envía el cliente HTTP compartido en todas las peticiones (`03-zona-horaria.md`). Como el frontend manda siempre `mes`, no la necesita para decidir el mes.
- Errores: `400`, `401` (el cliente HTTP compartido cierra la sesión y la app vuelve al login) y `500`, todos con `code` y `action` (`errores.md`).

**Interfaz pública** (queda aprobada con estos criterios):
- Pantalla: la misma `app/meta-de-ahorro.tsx` (ruta `/meta-de-ahorro`). Las pruebas pasan por la pantalla; el nombre interno de los componentes lo elige el implementador.
- Adaptador **nuevo** en `lib/api/recomendaciones.ts` (sobre `requestAutenticado`; archivo aparte, ver D6):
  - tipos `Recomendacion` (`{ codigo: string; mensaje: string; datos: Record<string, unknown> }`; `codigo` es `string`, no una unión cerrada, porque el backend podría agregar uno) y `RecomendacionesAhorro` (`{ periodo: string; recomendaciones: Recomendacion[] }`);
  - `obtenerRecomendaciones(mes: string): Promise<RecomendacionesAhorro>`: `GET /ahorro/recomendaciones?mes=<mes>`.
- Hook nuevo en `lib/use-recomendaciones.ts`: `useRecomendaciones(mes: string)` devuelve `{ cargando: boolean; recomendaciones: Recomendacion[]; error: string | null; recargar: () => void }`, como `useProgresoAhorro` (`error` ya es el texto para el usuario).
- Se reutilizan `mesActual` (`lib/fechas.ts`), `ERROR_RED` y `mensajeDeFallo` (`lib/errores.ts`) y el mismo patrón de carga, error y reintento de la tarjeta de progreso.

**Sobre los IDs:** los `CA-RF46-01..63` ya los usa el backend para su lado (otro repositorio). Para no confundirlos, estos llevan la letra F (`CA-RF46-F01`…), como hizo `04-ahorro-progreso.md` con `CA-RF22-F`. Las notas "Decisión" (D1 a D10) recogen comportamientos o textos que el contrato, el ADR y el Figma no definen; cada una trae la recomendación del tester, aprobada el 2026-12-04.

**Convención de las pruebas:** hoy es el 17 de septiembre de 2026 (reloj simulado), mes actual `2026-09`. El backend se simula en el borde del adaptador (`jest.mock('@/lib/api/recomendaciones')`, junto con el mock de `@/lib/api/ahorro` que ya usa la pantalla) en las pruebas de la pantalla y del hook, y `fetch` en las del adaptador. El frontend no escribe los textos de las recomendaciones: las pruebas usan los textos que "responde" el backend simulado. Mensajes de ejemplo (no son los textos reales del backend; la prueba lee los suyos):

| `codigo` | `mensaje` de ejemplo |
|---|---|
| `SIN_META` | "Todavía no defines tu meta de ahorro de este mes. Con una meta sabrás cuánto te falta." |
| `GASTOS_SUPERAN_INGRESO` | "Este mes gastaste $ 150.000 más de lo que ganaste." |
| `META_EN_RIESGO` | "Te faltan $ 250.000 para llegar a tu meta de ahorro. Revisa tus gastos." |
| `CATEGORIA_DISPARADA` | "En Comida gastaste $ 120.000 más que el mes pasado." |
| `META_CUBIERTA` | "¡Vas muy bien! Ya cubriste tu meta de ahorro y te sobran $ 100.000." |

---

## Decisiones por aprobar

> Decisión **D1 — dónde vive.** Recomendación: en `/meta-de-ahorro`, **entre la tarjeta de progreso y el formulario**, con el título "Recomendaciones para tu ahorro". Es el mismo mes y el mismo tema que la tarjeta, no agrega navegación y no toca el dashboard (que solo muestra indicadores). Alternativa: debajo del formulario o de "Ahorro que has anotado" (las recomendaciones quedarían lejos de la tarjeta que explican).

> Decisión **D2 — lista vacía.** Recomendación: **no se muestra nada** (ni título, ni mensaje, ni aviso), igual que el mes sin movimientos de la tarjeta (CA-RF22-F14). Es un caso poco común (con meta y sin ingresos del mes, cuando el monto de la meta es 0; sin meta siempre sale `SIN_META`). Alternativa: título con "Por ahora no tenemos recomendaciones para este mes." (más texto fijo que mantener en un caso raro).

> Decisión **D3 — códigos desconocidos.** Recomendación: **se ignoran** (no se muestran ni rompen nada); si todos son desconocidos, es como una lista vacía. Un código nuevo llega con un cambio de contrato y un paquete de frontend que decide su icono y color. Alternativa: mostrar su `mensaje` con un estilo neutro (más útil, pero muestra algo que nadie del frontend revisó).

> Decisión **D4 — textos.** Recomendación: la pantalla muestra el `mensaje` del backend **tal cual** (RNF-11) y solo agrega el título "Recomendaciones para tu ahorro", el indicador "Cargando tus recomendaciones" y los avisos de error de CA-RF46-F10 y F11; no usa `datos` (se evita armar frases en el frontend, redondear y mantener dos versiones del texto). El orden es el que llega (el backend lo fija). Alternativa: armar el texto en el frontend con `datos` (permite otra redacción, pero duplica la redacción del backend y obliga a redondear aquí, contra RNF-11).

> Decisión **D5 — `SIN_META` repite lo que ya dice la tarjeta.** La tarjeta de progreso, sin meta, dice "Todavía no fijaste tu meta de este mes. Hazlo más abajo y verás tu avance aquí." (CA-RF22-F12) y ahora `SIN_META` dirá algo parecido. Recomendación: **se muestran las dos**; el frontend no filtra recomendaciones por su cuenta y el texto lo controla el backend. Alternativa: ocultar `SIN_META` cuando la tarjeta ya invita a fijar la meta (más lógica en la pantalla y deja a la sección vacía).

> Decisión **D6 — dónde vive el adaptador.** Recomendación: **archivo aparte** `lib/api/recomendaciones.ts`. Si se agregara a `lib/api/ahorro.ts`, las tres pruebas aprobadas de la pantalla (`meta-de-ahorro-pantalla`, `meta-de-ahorro-progreso`, `ahorro-real-pantalla`) tendrían que agregar `obtenerRecomendaciones` a su `jest.mock('@/lib/api/ahorro', …)` (sin eso, la pantalla falla por una función que no existe, como pasó en 4.3.2). En archivo aparte, esas pruebas siguen funcionando sin cambios: sin sesión simulada, la llamada real responde `401`, no deja aviso (CA-RF46-F14) y la sección solo queda en "cargando". El implementador debe confirmar que no se rompe ninguna de esas pruebas (por ejemplo, las que exigen que no haya alertas ni barras de progreso: las recomendaciones no usan el rol de barra de progreso). Si alguna se rompe, se pide la aprobación del desarrollador para agregar el mock allí.

> Decisión **D7 — refresco al cambiar la meta.** Recomendación: igual que la tarjeta de progreso (CA-RF22-F23 a F30): cuando la meta del mes cambia en la pantalla (guardarla, cambiarla o quitarla, o descubrir que la del servidor era otra), las recomendaciones se vuelven a pedir y mientras llegan se ve el indicador, no los textos viejos. Es necesario porque casi todas las recomendaciones dependen de la meta (`SIN_META`, `META_EN_RIESGO`, `META_CUBIERTA`). Alternativa: no refrescar hasta volver a entrar (mostraría una recomendación que ya no corresponde).

> Decisión **D8 — error visible o en silencio.** Recomendación: si las recomendaciones fallan, **se avisa con "Reintentar"** (como la tarjeta y el formulario), sin bloquear lo demás. Así el usuario sabe que falta algo (sobre todo con el arranque en frío de Render, RNF-02). Alternativa: esconder la sección sin avisar (más tranquilo, pero el usuario no sabe si no hay recomendaciones o si falló).

> Decisión **D9 — el recuadro "Referencia: Tu ahorro promedio de los últimos 3 meses…".** Los criterios 4.1.3 y 4.3.2 dijeron que lo cubrirían las recomendaciones (4.2). **No es así:** ADR-0015 define cinco reglas y ninguna es ese promedio, y el contrato no entrega la cifra. Recomendación: queda **fuera** (no se muestra, igual que hasta hoy); si el desarrollador lo quiere, es un endpoint o una regla nueva en el backend y otro paquete. Las pruebas existentes (CA-RF21-F12) siguen pidiendo que no se vea el recuadro "Referencia".

> Decisión **D10 — mes.** Recomendación: la pantalla trabaja solo con el **mes actual**, como la tarjeta y el formulario (sin selector de mes); el hook sí recibe el mes como parámetro (CA-RF46-F25 a F27), así que un selector futuro no lo cambia. El frontend manda siempre el mes explícito, igual que la tarjeta (CA-RF22-F01), para que las dos hablen del mismo mes. Alternativa: dejar que el backend elija el mes con `X-Zona-Horaria` (la tarjeta y las recomendaciones podrían quedar en meses distintos cerca del cambio de mes).

---

## Consulta

### CA-RF46-F01 — Al entrar se piden las recomendaciones del mes actual, una sola vez y sin esperar a lo demás

- **Dado** una sesión vigente y que hoy es el 17 de septiembre de 2026
- **Cuando** el usuario abre "Meta de ahorro"
- **Entonces** se llama a `obtenerRecomendaciones('2026-09')` una sola vez (`GET /ahorro/recomendaciones?mes=2026-09`); sale a la vez que el progreso, la meta del mes y el ahorro acumulado, sin que una espere a las otras; no se piden otros meses.

### CA-RF46-F02 — Las recomendaciones van entre la tarjeta de progreso y el formulario

- **Dado** la pantalla con el progreso, la meta y las recomendaciones ya cargados
- **Cuando** el usuario la lee de arriba abajo
- **Entonces** ve el título "Meta de ahorro", la tarjeta con el mes "Septiembre 2026", luego "Recomendaciones para tu ahorro" con los textos y, más abajo, el formulario ("Meta mensual", "Guardar meta").

> Decisión: D1 (ubicación) y D4 (título).

---

## Lo que ve el usuario

### CA-RF46-F03 — Cada recomendación muestra el texto del backend

- **Dado** que el backend responde una recomendación de uno de los cinco códigos (`SIN_META`, `GASTOS_SUPERAN_INGRESO`, `META_EN_RIESGO`, `CATEGORIA_DISPARADA` o `META_CUBIERTA`) con su `mensaje`
- **Cuando** termina de cargar
- **Entonces** ve el título "Recomendaciones para tu ahorro" y, debajo, el `mensaje` completo y exacto de esa recomendación (cada código por separado, con el texto que mande el backend simulado); no ve avisos de error ni el indicador de carga.

### CA-RF46-F04 — Varias recomendaciones: todas, en el orden en que llegan

- **Dado** que el backend responde varias recomendaciones, por ejemplo `GASTOS_SUPERAN_INGRESO` y `CATEGORIA_DISPARADA`, y otra vez con el orden contrario al del contrato (por ejemplo `META_CUBIERTA` antes de `CATEGORIA_DISPARADA`)
- **Cuando** termina de cargar
- **Entonces** ve cada `mensaje` una sola vez, uno debajo del otro, en el mismo orden en que llegaron; el frontend no los reordena ni los agrupa ni los descarta.

### CA-RF46-F05 — El frontend no calcula: muestra el texto, no las cifras ni los códigos

- **Dado** que el backend responde una recomendación cuyo `datos` no coincide a propósito con el `mensaje` (por ejemplo, `mensaje` "Este mes gastaste $ 150.000 más de lo que ganaste." y `datos.exceso` 987654,32)
- **Cuando** la pantalla la muestra
- **Entonces** ve exactamente "$ 150.000" del `mensaje` y no ve "987654", "987.654" ni "$ 987.654"; no ve ningún `codigo` ("GASTOS_SUPERAN_INGRESO"…), ni nombres de campos de `datos` ("exceso", "categoriaId", "porcentajeAumento"…), ni "null", "undefined" ni "[object Object]".

### CA-RF46-F06 — Un código que la app no conoce se ignora sin romper nada

- **Dado** que el backend responde una recomendación conocida y otra con un `codigo` que la app no conoce (por ejemplo `META_NUEVA`)
- **Cuando** termina de cargar
- **Entonces** ve solo el `mensaje` de la conocida; el texto de la desconocida no se muestra y la pantalla (tarjeta y formulario incluidos) sigue funcionando.
- **Y** si todas son desconocidas, no ve nada de la sección (CA-RF46-F07).

> Decisión: D3.

### CA-RF46-F07 — Sin recomendaciones: no se ve nada de la sección

- **Dado** que el backend responde `recomendaciones` `[]`
- **Cuando** termina de cargar
- **Entonces** no ve el título "Recomendaciones para tu ahorro", ni un mensaje de "no hay recomendaciones", ni el indicador de carga, ni avisos de error; la tarjeta de progreso y el formulario se ven con normalidad.

> Decisión: D2.

---

## Estados: cargando y errores

### CA-RF46-F08 — Mientras carga, solo el indicador

- **Dado** que el backend aún no responde a las recomendaciones (por ejemplo, el arranque en frío de Render, RNF-02)
- **Cuando** el usuario ve la pantalla
- **Entonces** en el lugar de la sección ve un indicador de carga ("Cargando tus recomendaciones"); no ve el título, ni textos de recomendaciones, ni avisos de error.

### CA-RF46-F09 — Las cargas son independientes

- **Dado** que las recomendaciones, el progreso y la meta del mes se piden a la vez
- **Cuando** una responde antes que las otras
- **Entonces** el indicador de cada una desaparece cuando llega su propia respuesta: si las recomendaciones llegan primero, ve sus textos con la tarjeta y el formulario todavía cargando, y al revés.

### CA-RF46-F10 — Si falla, avisa y permite reintentar

- **Dado** que el backend responde `500` (con `ERROR_INTERNO`), `400` (con `VALIDACION`) u otro error que no sea de conexión ni `401`, con su `message` y su `action` (algunos en inglés o con nombres de campos)
- **Cuando** termina la consulta
- **Entonces** en la sección ve "No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos." con un botón "Reintentar", y no ve textos de recomendaciones ni el título.
- **Y** nunca ve el `message`, el `action` ni el `code` del servidor ("ERROR_INTERNO", "VALIDACION"…), ni el número de estado.

> Decisión: D8. Texto calcado de "No pudimos cargar tu progreso de ahorro…" (RNF-04). El botón se ve como "Reintentar" pero se anuncia como "Reintentar recomendaciones", para no confundirlo con los otros dos "Reintentar" de la pantalla. En una carga no se usa el `message` del servidor aunque el `code` sea desconocido (CA-RNF04-18 vale solo al guardar o eliminar).

### CA-RF46-F11 — Sin conexión

- **Dado** que la consulta falla por falta de conexión, o que el servidor responde una página que no es JSON (por ejemplo un `502` mientras arranca, CA-RNF04-02)
- **Cuando** termina la consulta
- **Entonces** ve "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." con "Reintentar", y el título "Meta de ahorro" y "Volver" siguen visibles.

### CA-RF46-F12 — "Reintentar" vuelve a pedir el mismo mes

- **Dado** la sección con un aviso de error
- **Cuando** el usuario toca "Reintentar" (también si lo toca dos veces seguidas)
- **Entonces** vuelve a ver el indicador de carga y se llama de nuevo a `obtenerRecomendaciones('2026-09')` una sola vez más (no a las demás consultas); si ahora responde bien, ve las recomendaciones (o nada, si llegan vacías); si falla otra vez, ve de nuevo el aviso.

### CA-RF46-F13 — Un error de las recomendaciones no bloquea el resto

- **Dado** que las recomendaciones fallan (`500`) y el progreso y la meta del mes cargaron bien
- **Cuando** el usuario usa la pantalla
- **Entonces** la tarjeta de progreso se ve con sus datos y el formulario se ve completo y funciona: al escribir un monto y tocar "Guardar meta" se llama a `crearMeta` (o `actualizarMeta`) y ve "Meta guardada.".

### CA-RF46-F14 — Sesión vencida (401)

- **Dado** que el backend responde `401` a las recomendaciones (con `SESION_INVALIDA`, sin `code` o con un `code` desconocido)
- **Cuando** el usuario ve el resultado
- **Entonces** la sesión se cierra y la app vuelve al inicio de sesión (lo resuelve el cliente HTTP compartido); la sección no muestra un aviso de error propio.

### CA-RF46-F15 — Un error del progreso o de la meta no esconde las recomendaciones

- **Dado** que el progreso falla (`500`) o la meta del mes falla (`500`) y las recomendaciones cargaron bien
- **Cuando** el usuario ve la pantalla
- **Entonces** ve las recomendaciones con sus textos junto al aviso de la otra carga (con su propio "Reintentar", CA-RF22-F17 y CA-RF21-F06); tocar ese "Reintentar" no vuelve a pedir las recomendaciones, y tocar el de las recomendaciones no vuelve a pedir lo otro.

---

## Refresco después de guardar, cambiar o quitar la meta

> Decisión: D7. Estos criterios se escriben por lo que ve el usuario y cuántas veces se llama; no dependen de cómo lo hace la pantalla por dentro. Siguen el patrón de CA-RF22-F23 a F30: **solo** se vuelven a pedir las recomendaciones (y lo que ya se pedía): `obtenerMetaDelMes` sigue en una llamada.

### CA-RF46-F16 — Al crear la meta, las recomendaciones se actualizan

- **Dado** el formulario sin meta (la sección muestra el texto de `SIN_META`; las recomendaciones se pidieron una vez) y que, después de guardar, el backend responde `META_EN_RIESGO`
- **Cuando** el usuario escribe un monto y toca "Guardar meta" y el backend responde `201`
- **Entonces** `obtenerRecomendaciones('2026-09')` se llama una vez más (2 llamadas en total) y la sección muestra el texto de `META_EN_RIESGO`; el texto de `SIN_META` desaparece; "Meta guardada." sigue visible y `obtenerMetaDelMes` sigue con una sola llamada.

### CA-RF46-F17 — Al cambiar o quitar la meta, también

- **Dado** el formulario con una meta (la sección muestra `META_EN_RIESGO`) y que, después de guardar, el backend responde `META_CUBIERTA`
- **Cuando** el usuario cambia el monto y toca "Guardar meta" y el backend responde `200`
- **Entonces** `obtenerRecomendaciones('2026-09')` se llama una vez más y la sección muestra el texto de `META_CUBIERTA`, no el de `META_EN_RIESGO`.
- **Y** si el usuario toca "Quitar meta", confirma con "Quitar" y el backend responde `204`, se llama una vez más y la sección muestra lo que responda el backend (por ejemplo `SIN_META`), sin textos de la meta que ya no existe.

### CA-RF46-F18 — También cuando el formulario descubre que la meta del servidor es otra

- **Dado** el formulario sin meta y el backend responde `409` a `crearMeta`, o el formulario con una meta y el backend responde `404` a `actualizarMeta` o a `eliminarMeta` (CA-RF22-F26)
- **Cuando** el usuario ve el resultado
- **Entonces** además de lo que ya hace el formulario en cada caso, `obtenerRecomendaciones('2026-09')` se llama una vez más y la sección muestra lo que responda.

### CA-RF46-F19 — Si la meta no cambió, no se vuelven a pedir

- **Dado** la pantalla con las recomendaciones ya cargadas
- **Cuando** el usuario toca "Guardar meta" con un valor que no pasa la validación, o el guardado falla (sin conexión, `400`, `422` o `500`), o toca "Cancelar" en la confirmación de quitar, o quitar falla (`409` con ahorro, sin conexión, `500`), o el backend responde `401`, o anota, cambia o borra el ahorro de un mes en "Ahorro que has anotado"
- **Entonces** `obtenerRecomendaciones` no vuelve a llamarse (sigue en una sola llamada).

> Nota: anotar ahorro no cambia las recomendaciones: las reglas usan ingresos, egresos y meta, no lo que el usuario anota (contrato, "reglas que el cliente debe conocer").

### CA-RF46-F20 — Mientras se actualiza, la sección carga y el formulario no espera

- **Dado** que el usuario guardó la meta con éxito y las recomendaciones nuevas aún no responden
- **Cuando** el usuario espera
- **Entonces** la sección vuelve a mostrar el indicador ("Cargando tus recomendaciones", sin los textos viejos) y, a la vez, el formulario ya muestra "Meta guardada." y se puede seguir usando; cuando llegan las nuevas, la sección las muestra.
- **Y** un doble toque en "Guardar meta" produce una sola actualización de las recomendaciones (el doble toque ya envía una sola solicitud, CA-RF21-F27 y F28).

### CA-RF46-F21 — Si la actualización falla, avisa y el formulario queda intacto

- **Dado** que el usuario guardó la meta con éxito y las recomendaciones nuevas fallan (`500` o sin conexión)
- **Cuando** el usuario ve el resultado
- **Entonces** la sección muestra su aviso con "Reintentar" (CA-RF46-F10 y F11); el formulario sigue con la meta guardada y "Meta guardada.", sin avisos de error; al tocar "Reintentar", vuelve a pedir y, si responde bien, las muestra actualizadas.

### CA-RF46-F22 — Si dos actualizaciones se cruzan, queda la última

- **Dado** que el usuario guardó la meta (la actualización 1 todavía no responde) y enseguida la quita (actualización 2)
- **Cuando** la actualización 2 responde primero (por ejemplo `SIN_META`) y la 1 responde después (por ejemplo `META_EN_RIESGO`)
- **Entonces** la sección muestra lo de la actualización 2 y la respuesta tardía de la 1 no la pisa.

---

## El hook `useRecomendaciones` (`lib/use-recomendaciones.ts`)

### CA-RF46-F23 — Primero carga y luego entrega lo que llegó

- **Dado** `useRecomendaciones('2026-09')` y un backend que responde dos recomendaciones conocidas
- **Cuando** se usa por primera vez
- **Entonces** al inicio `cargando` es verdadero, `recomendaciones` está vacía y `error` es `null`; cuando llega la respuesta, `cargando` pasa a falso, `recomendaciones` trae las mismas, en el mismo orden y con el mismo contenido, y `error` sigue en `null`; se pidió `obtenerRecomendaciones('2026-09')` una sola vez.

### CA-RF46-F24 — Si falla, `error` trae el texto para el usuario

- **Dado** `useRecomendaciones('2026-09')`
- **Cuando** el adaptador falla con un `ApiError` (por ejemplo `500` o `400`) o con un `NetworkError`
- **Entonces** `cargando` pasa a falso, `recomendaciones` queda vacía y `error` es "No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos." (ApiError, sin usar su `message` ni su `code`) o "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." (NetworkError).
- **Y** con un `ApiError` `401`, `error` queda en `null` y no hay aviso propio (la sesión ya se cerró): el hook se queda cargando.

### CA-RF46-F25 — Al cambiar de mes, nunca se ven las recomendaciones del mes anterior

- **Dado** `useRecomendaciones('2026-09')` con recomendaciones ya cargadas
- **Cuando** el mes que recibe cambia a `'2026-10'`
- **Entonces** al instante `cargando` es verdadero y `recomendaciones` está vacía (no quedan las de septiembre); se pide `obtenerRecomendaciones('2026-10')` una vez y, cuando llega, se entregan las de octubre.
- **Y** si después vuelve a `'2026-09'`, se vuelven a pedir (no se guardan copias de meses vistos).

### CA-RF46-F26 — La respuesta tardía de otro mes no se mezcla

- **Dado** `useRecomendaciones('2026-09')` cuya respuesta todavía no llega y que el mes cambia a `'2026-10'`
- **Cuando** la respuesta de septiembre llega después de la de octubre, o llega después de cambiar y antes de que octubre responda
- **Entonces** las recomendaciones de septiembre no se entregan en ningún momento mientras el mes es `'2026-10'`; solo se ven las de octubre. Lo mismo vale para un error tardío de septiembre: no aparece en octubre.

### CA-RF46-F27 — `recargar` pide el mismo mes de nuevo

- **Dado** `useRecomendaciones('2026-09')` con recomendaciones cargadas, o con un error
- **Cuando** se llama a `recargar()`
- **Entonces** `cargando` pasa a verdadero sin las recomendaciones ni el error anteriores, se pide `obtenerRecomendaciones('2026-09')` una vez más y, cuando llega, se entrega lo nuevo; si dos recargas se cruzan, queda lo de la última.

---

## Accesibilidad y lenguaje (RNF-04, RNF-06, RNF-11)

### CA-RF46-F28 — Se puede usar con lector de pantalla

- **Dado** la sección de recomendaciones
- **Cuando** un lector de pantalla la recorre
- **Entonces** el indicador de carga se anuncia como "Cargando tus recomendaciones"; el título "Recomendaciones para tu ahorro", como encabezado; cada recomendación, como un texto legible que es su `mensaje` (sin un nombre de icono ni de código delante); el aviso de error, como alerta; y el botón, como "Reintentar recomendaciones".
- **Y** el tipo de recomendación (advertencia, felicitación, aviso) no se transmite solo con el color o el icono: cada `mensaje` se entiende por sí solo.

> Decisión: no se agrega una etiqueta de tipo a cada recomendación (el `mensaje` ya dice de qué se trata). El contraste y el tamaño del texto se revisan contra Figma (RNF-06).

### CA-RF46-F29 — Los textos propios de la app son cotidianos

- **Dado** cualquier estado de la sección (con recomendaciones, cargando, con error, sin conexión)
- **Cuando** el usuario lee los textos que pone la app (no los `mensaje` del backend)
- **Entonces** no contienen términos técnicos ni contables ("codigo", "datos", "periodo", "recomendaciones[]", "null", "undefined", "400", "401", "500", los nombres de los códigos): hablan de "recomendaciones", "ahorro", "meta", "internet" y "servidor".

---

## Contrato del adaptador (`lib/api/recomendaciones.ts`)

### CA-RF46-F30 — `obtenerRecomendaciones` envía la petición según el contrato

- **Dado** una sesión vigente y un dispositivo en `America/Bogota`
- **Cuando** se llama a `obtenerRecomendaciones('2026-09')`
- **Entonces** se hace `GET /ahorro/recomendaciones?mes=2026-09` con `Authorization: Bearer …` y `X-Zona-Horaria: America/Bogota` (la que ya manda el cliente compartido, `03-zona-horaria.md`), sin cuerpo y sin `Idempotency-Key` (es una lectura), y sin otros parámetros en la URL (cualquier otro daría `400`).

### CA-RF46-F31 — Entrega la respuesta tal cual, sin redondear ni calcular

- **Dado** que el backend responde `200` con recomendaciones de los cinco códigos, cada una con su `datos` (por ejemplo `GASTOS_SUPERAN_INGRESO` con `{ ingresoPropio: 2200000, egresos: 2350000.45, exceso: 150000.45 }` y `CATEGORIA_DISPARADA` con `{ categoriaId, nombre: "Comida", gastoMes, gastoMesAnterior, aumento, porcentajeAumento: 45,6789 }`)
- **Cuando** la función termina
- **Entonces** entrega `periodo` y la lista igual que llegaron: mismos `codigo`, `mensaje` y `datos` de cada una, con los decimales intactos, en el mismo orden; no agrega, quita, redondea ni recalcula nada.
- **Y** con `recomendaciones` `[]` entrega `{ periodo, recomendaciones: [] }`.

### CA-RF46-F32 — Un código desconocido no la rompe

- **Dado** que el backend responde `200` con una recomendación de un `codigo` que el frontend no conoce (por ejemplo `META_NUEVA`) entre las conocidas
- **Cuando** la función termina
- **Entonces** no falla y entrega la lista completa, también la desconocida, sin cambiarla (qué mostrar lo decide la pantalla, CA-RF46-F06).

### CA-RF46-F33 — El adaptador distingue los errores del backend

- **Dado** que el backend responde con un error
- **Cuando** se llama a la función
- **Entonces** un `400` (`mes` mal formado, parámetro desconocido o zona horaria inválida) llega como `ApiError` con código 400, los mensajes del backend unidos, y su `code` y `action` si los trae; un `500` llega como `ApiError` con su código y su `code` (`ERROR_INTERNO`); un `401` cierra la sesión (`alRechazarSesion`) y llega como `ApiError` 401; sin respuesta del servidor, o con una página que no es JSON (`502`), llega un `NetworkError`.
- **Y** sin sesión local (o con la sesión vencida) no se llama al backend: se cierra la sesión y llega `ApiError` 401.

---

## Efecto en los criterios y las pruebas anteriores (para aprobar)

- **Ninguno si se aprueba D6** (adaptador en archivo aparte): las pruebas de `meta-de-ahorro-pantalla`, `meta-de-ahorro-progreso` y `ahorro-real-pantalla` no cambian. El implementador debe confirmarlo corriéndolas; si alguna se rompe (por ejemplo, por las nuevas cargas pendientes), se pide aprobación del desarrollador y solo entonces se les agrega un mock de `@/lib/api/recomendaciones`.
- **Con la otra alternativa de D6** (la función dentro de `lib/api/ahorro.ts`), esas tres pruebas necesitan `obtenerRecomendaciones: jest.fn()` en su `jest.mock('@/lib/api/ahorro', …)`.
- **D9 corrige una nota** de `04-ahorro-meta.md` y `04-ahorro-progreso.md`: el recuadro "Referencia" no queda cubierto por 4.2.

---

## Resumen

- Criterios: 33 (CA-RF46-F01 a F33): consulta 2 (F01 a F02), lo que ve el usuario 5 (F03 a F07), estados (cargando y errores) 8 (F08 a F15), refresco después de guardar, cambiar o quitar la meta 7 (F16 a F22), hook 5 (F23 a F27), accesibilidad y lenguaje 2 (F28 a F29), adaptador 4 (F30 a F33). Todas las pruebas de la pantalla pasan por `app/meta-de-ahorro.tsx`.
- Código nuevo que piden: `obtenerRecomendaciones` y los tipos `Recomendacion` y `RecomendacionesAhorro` en `lib/api/recomendaciones.ts`; `useRecomendaciones` en `lib/use-recomendaciones.ts`; la sección de recomendaciones (carga, error, reintento, actualización) y su uso en `app/meta-de-ahorro.tsx`, entre la tarjeta de progreso y el formulario, avisando también cuando la meta cambia (el callback `onMetaCambiada` ya existe). Se reutilizan `mesActual`, `ERROR_RED`, `mensajeDeFallo`, `requestAutenticado`, `ApiError` y `NetworkError`.
- Decisiones por aprobar: D1 ubicación; D2 lista vacía (nada); D3 códigos desconocidos (se ignoran); D4 textos (el `mensaje` tal cual, sin usar `datos`, título "Recomendaciones para tu ahorro"); D5 `SIN_META` junto a la invitación de la tarjeta (se muestran las dos); D6 adaptador en archivo aparte; D7 refresco al cambiar la meta; D8 error visible con "Reintentar"; D9 el recuadro "Referencia" queda fuera; D10 solo el mes actual, mes explícito en la petición.
