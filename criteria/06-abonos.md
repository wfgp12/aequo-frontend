# Criterios de aceptación — 6. Deudas: abonos, saldos e historial (paquete 6.2.2, parte de abonos y saldos)

Estado: Aprobado (2026-12-06), incluidas las decisiones D1 a D16 del final (con las recomendaciones del tester y, para CA-RF34-F31 y CA-RF37-F26, las del reviewer).

Cubre RF-37 (registrar abonos a un préstamo como egresos asociados a él) y RF-38 (ver, por cada préstamo, lo prestado, los intereses, lo abonado y el saldo pendiente, y el total adeudado) en el frontend, más lo que RF-34, RF-35 y RF-36 dicen de saldo e interés una vez que el backend ya los entrega: "Debes en total" y el saldo en la lista, el resumen y el historial en el detalle, registrar y eliminar un abono, y el error de eliminar un préstamo que ya tiene abonos. La parte de préstamos (registrar, listar, detalle sin cifras y eliminar un monto) ya está mezclada: `criteria/06-prestamos.md`.

**Fuera de este paquete:**
- Cuotas, cuota estimada y "E.A." (decidido en D8 de `06-prestamos.md`: no existen en el modelo).
- Editar un abono (se elimina y se registra de nuevo; el backend no tiene `PATCH`).
- Barra de progreso o porcentaje pagado (ver D5).
- Versión de escritorio y panel lateral ("Panel lateral: registrar abono", frame 165:814): solo es referencia.
- Mostrar `dineroDisponible` en Reportes.
- Cambios en Movimientos: el abono llega a `GET /transacciones` como egreso `ABONO_DEUDA` y ya se ve como "Abono a una deuda · Efectivo" y de solo lectura (CA-RF32-F41, aprobado y mezclado); no se toca (ver D15).
- Colores, tamaños, posición exacta de los bloques y modo claro y oscuro: revisión visual, no se prueba con Jest.

**Fuentes:** Especificación de Requisitos (RF-34 a RF-38), `CLAUDE.md` (cálculos en el backend, RNF-11; carga y arranque en frío de Render, RNF-02; lenguaje sencillo, RNF-04; eliminar siempre pide confirmación), Figma sección 07 · Préstamos (frames móviles "Detalle de préstamo" 37:224, "Registro — Pago de deuda" 37:58 y "Mis préstamos" 37:199, y el escritorio 165:814 como referencia; solo con los textos que leyó el arquitecto), contratos `coordination/contracts/deudas.md` y `errores.md`, el código del backend como fuente de verdad (`backend/src/deudas/deudas.controller.ts`, `deudas.service.ts` y `dto/`), criterios del backend (`backend/criteria/06-debts.md`: paquetes 6.1.3 y 6.2.1, CA-RF37-01 a 37, CA-RF38-01 a 12, CA-RF34-39) y los criterios ya aprobados del frontend (`06-prestamos.md`, `05-pago-de-tarjeta.md`, `03-zona-horaria.md`).

**Lo que el contrato todavía no dice (aviso para el arquitecto):** `coordination/contracts/deudas.md` no tiene sección de abonos (6.2.1): sigue diciendo que el `409` de eliminar préstamo es solo "si es el único y la deuda tiene abonos" y que "los abonos no se listan". El código del backend y `errores.md` mandan: `DEUDA_CON_ABONOS` bloquea eliminar **cualquier** préstamo de una deuda con abonos, y existen los tres endpoints de abonos. Estos criterios siguen al código.

**Contrato que importa** (todas las rutas con sesión; el `401` lo resuelve el cliente HTTP compartido: cierra la sesión y la app vuelve al login; el cliente ya envía `X-Zona-Horaria` en toda petición, CA-RF13-03, y el backend la usa para saber qué día es "hoy" al calcular intereses y saldo):
- `GET /deudas` → `200 { totalAdeudado, items: [ { id, acreedor, tipoInteres, valorInteres, saldada, creadaEn, prestado, intereses, abonado, saldo, prestamos: [...] } ] }`. Cifras con precisión completa (pueden traer decimales): se redondea al peso solo al mostrar. `saldo = prestado + intereses − abonado`; puede ser negativo (a favor del usuario) y no resta del total. `totalAdeudado` es la suma de los saldos positivos. Sin deudas, `{ totalAdeudado: 0, items: [] }`.
- `POST /deudas/:deudaId/abonos`, con `Idempotency-Key`. Cuerpo `{ monto, fecha, descripcion? }`: `monto` > 0 con máximo 2 decimales, `fecha` `YYYY-MM-DD` obligatoria (pasada o futura; sin valor por defecto), `descripcion` de 1 a 200 caracteres (por defecto "Abono a deuda"). No se envía `metodoPago`, `tipo`, `categoriaId`, `deudaId` ni ningún otro campo (`400`). `201 { abono: { id, monto, fecha, descripcion, creadaEn }, deuda: { id, acreedor, tipoInteres, valorInteres, saldada, creadaEn, prestado, intereses, abonado, saldo } }` con las cifras ya actualizadas; **la `deuda` de esta respuesta no trae `prestamos`**.
- `GET /deudas/:deudaId/abonos` → `200 { items: [ { id, monto, fecha, descripcion, creadaEn } ] }`, por fecha del más reciente al más antiguo (a igual fecha, el registrado último primero). Sin abonos, `{ items: [] }`.
- `DELETE /deudas/:deudaId/abonos/:abonoId` → `204` sin cuerpo. Reabre la deuda si estaba saldada y el saldo vuelve a ser de medio peso o más.
- Una deuda queda `saldada` cuando el saldo que deja un abono es menor a medio peso. El backend rechaza el abono que dejaría el saldo en −0,5 o menos.
- Errores (formato con `code`; la app decide por `code`, nunca por `message` ni `action`): `409` `ABONO_EXCEDE_SALDO`, `DEUDA_SALDADA`, `DEUDA_ACTIVA_EXISTENTE` (reabrir con otra deuda activa de la misma persona), `DEUDA_CON_ABONOS` (eliminar cualquier préstamo de una deuda con abonos; su `action` es "Elimina primero sus abonos"), `IDEMPOTENCIA_EN_PROCESO`; `404` `DEUDA_NO_ENCONTRADA`, `ABONO_NO_ENCONTRADO`; `400` `VALIDACION`; `422` `IDEMPOTENCIA_CLAVE_REUTILIZADA`; `500` `ERROR_INTERNO`.

**Decisiones ya tomadas que siguen valiendo** (de `06-prestamos.md`, 2026-11-27 y 2026-11-28): sin cuotas ni "E.A."; el título es a quién se le debe; el interés se dice "Sin interés", "Interés: 2 % al mes" o "Interés total: $ 50.000"; eliminar siempre pide confirmación; el cliente no suma ni calcula montos (RNF-11): muestra lo que llega y solo redondea al peso al mostrar.

**Interfaz pública propuesta** (queda aprobada con estos criterios):
- Adaptador, en `lib/api/deudas.ts` (sobre `requestAutenticado`, como el resto del archivo):
  - tipos nuevos: `CifrasDeDeuda` (`{ prestado, intereses, abonado, saldo }`), `DeudaConCifras` (`Deuda & CifrasDeDeuda`), `Abono` (`{ id, monto, fecha, descripcion, creadaEn }`), `DatosAbono` (`{ monto, fecha, descripcion? }`), `AbonoRegistrado` (`{ abono: Abono, deuda: DeudaConCifras }`, sin `prestamos`) y `ResumenDeDeudas` (`{ totalAdeudado, items: DeudaConPrestamos[] }`);
  - `DeudaConPrestamos` pasa a ser `DeudaConCifras & { prestamos: Prestamo[] }` (gana las cuatro cifras; `Deuda` y `PrestamoRegistrado` no cambian);
  - `consultarDeudas(): Promise<ResumenDeDeudas>`: `GET /deudas` entregando `totalAdeudado` e `items` (D1). `listarDeudas()` conserva su firma y entrega solo `items` (ahora con cifras); la siguen usando el registro de préstamos y el detalle;
  - `registrarAbono(deudaId, datos: DatosAbono, claveIdempotencia): Promise<AbonoRegistrado>`: `POST /deudas/:deudaId/abonos`;
  - `listarAbonos(deudaId): Promise<Abono[]>`: `GET /deudas/:deudaId/abonos`, entrega el contenido de `items`;
  - `eliminarAbono(deudaId, abonoId): Promise<void>`: `DELETE /deudas/:deudaId/abonos/:abonoId`.
- Pantallas, sin rutas nuevas: `/prestamos` (gana "Debes en total" y el saldo de cada fila), `/prestamos/[id]` (gana el resumen, el botón "Registrar abono", la hoja "Pago de deuda" con su confirmación y el historial de abonos con su diálogo de eliminar). Las pruebas montan esas dos pantallas y simulan `@/lib/api/deudas` (D6 y D7 explican por qué no hay `/registrar-abono`).
- Qué es del hook o del componente (nombres, archivos) lo decide quien implementa: las pruebas solo ven lo que se pinta y lo que se llama en el adaptador.

**Cómo se dicen las cifras** (en la lista, el resumen, el historial y la confirmación): se redondean al peso solo al mostrarlas, con el formato de la app ("$ 1.570.000"). Un cero nunca lleva signo. Si el saldo, **ya redondeado**, es negativo, es a favor del usuario y se dice con palabras ("A tu favor $ 80.000"), nunca con el signo "−".

| `saldo` que llega | Se ve |
|---|---|
| 550000 | "$ 550.000" |
| 1570000,4 | "$ 1.570.000" |
| 348332,985 | "$ 348.333" |
| 0,5 (con `saldada` `false`) | "$ 1" (0,5 sube a 1 al redondear), y en el detalle sigue ofreciendo "Registrar abono" |
| 0,495 (con `saldada` `true`) | "$ 0", con "Pagada" y sin "Registrar abono" |
| 0,4 o −0,4 o −0,0000000001 | "$ 0" |
| −0,6 | "A tu favor $ 1" |
| −80000 | "A tu favor $ 80.000" |

**Límite conocido (nota, sin prueba):** no hay fila para −0,5: `Math.round(−0,5)` da −0 y se vería "$ 0". Con saldos que terminan exactamente en ",5" y montos en pesos enteros, el backend actual puede dejar una deuda que no se alcanza a pagar (ver D14); no se prueba porque la solución propuesta está en el backend.

**Sobre los IDs:** los `CA-RF37-nn` y `CA-RF38-nn` ya los usa el backend para su lado (otro repositorio). Para no confundirlos, estos llevan la letra F (`CA-RF37-F01`…). No chocan con los de `06-prestamos.md` (que son `CA-RF34-F01` a `F29`, `CA-RF35-F01` a `F07` y `CA-RF36-F01` a `F04`): aquí se agregan `CA-RF34-F30`, `CA-RF34-F31` y `CA-RF36-F05`.

**Convención de las pruebas:** hoy es el 28 de noviembre de 2026 (reloj simulado, como en las pruebas de préstamos). El backend se simula en el borde del adaptador (`jest.mock('@/lib/api/deudas')`) en las pruebas de pantallas, y `fetch` en las del adaptador. Las respuestas simuladas:

| Deuda | `tipoInteres` | `prestado` | `intereses` | `abonado` | `saldo` | `saldada` | Préstamos |
|---|---|---|---|---|---|---|---|
| Bancolombia (`deuda-banco`) | `TASA` 0,02 | 1000000 | 20000 | 0 | 1020000 | no | 1000000 (2026-10-01) |
| Papá (`deuda-papa`) | `SIN_INTERES` | 700000 | 0 | 150000 | 550000 | no | 200000 "Para el arriendo" (2026-09-20) y 500000 "Préstamo recibido" (2026-08-15) |
| Juan (`deuda-juan`) | `SIN_INTERES` | 300000 | 0 | 0 | 300000 | no | 300000 (2026-07-05) |
| Papá, ya pagada (`deuda-papa-pagada`) | `SIN_INTERES` | 80000 | 0 | 80000 | 0 | sí | 80000 "Mercado" (2026-01-10) |
| Zoe, a favor (`deuda-zoe`) | `SIN_INTERES` | 1000000 | 20000 | 1100000 | −80000 | sí | 1000000 (2026-01-10) |

Con `[Bancolombia, Papá]`, `totalAdeudado` es 1570000.

**Los abonos que responde `listarAbonos` por deuda** (cada deuda tiene el suyo; si no, la pantalla de una deuda quedaría con los abonos de otra):

| Deuda | `listarAbonos` entrega (en este orden) |
|---|---|
| `deuda-papa` | `abono-nov` = `{ id: 'abono-nov', monto: 100000, fecha: '2026-11-15', descripcion: 'Cuota de noviembre' }` y `abono-oct` = `{ id: 'abono-oct', monto: 50000, fecha: '2026-10-20', descripcion: 'Abono a deuda' }` |
| `deuda-papa-pagada` | `abono-mercado` = `{ id: 'abono-mercado', monto: 80000, fecha: '2026-02-01', descripcion: 'Abono a deuda' }` |
| `deuda-zoe` | `abono-zoe` = `{ id: 'abono-zoe', monto: 1100000, fecha: '2026-02-10', descripcion: 'Abono a deuda' }` |
| `deuda-banco`, `deuda-juan` | `[]` |

Para probar "Hoy" y "Ayer" en el historial (CA-RF38-F14) se usan, aparte, `abono-hoy` = `{ id: 'abono-hoy', monto: 20000, fecha: '2026-11-28', descripcion: 'Abono a deuda' }` y `abono-ayer` = `{ id: 'abono-ayer', monto: 30000, fecha: '2026-11-27', descripcion: 'Para el mercado' }`. La app no verifica que los abonos cuadren con el `abonado` de la deuda.

---

# Ver saldos y total (`CA-RF38-F`)

## La lista "Mis préstamos"

### CA-RF38-F01 — "Debes en total" muestra lo que dice el backend

- **Dado** que `consultarDeudas` responde `totalAdeudado` 1570000 con Bancolombia y Papá
- **Cuando** el usuario abre "Mis préstamos"
- **Entonces** ve "Debes en total" con "$ 1.570.000", antes de las filas de las deudas.
- **Y** con `totalAdeudado` 999 y esas mismas deudas ve "$ 999": la pantalla no suma los saldos (RNF-11).
- **Y** con `totalAdeudado` 1570000,4 ve "$ 1.570.000" (se redondea al peso solo al mostrar).

> Cambia lo aprobado en `06-prestamos.md` (D8.1: "Sin 'Debes en total'… el servidor aún no los entrega"). Ya los entrega. Decisión D3 (cuándo se ve) y D1 (cómo se consulta).

### CA-RF38-F02 — Cada fila muestra su saldo a la derecha

- **Dado** Bancolombia (saldo 1020000) y Papá (saldo 550000), en ese orden
- **Cuando** ve la lista
- **Entonces** la fila de "Bancolombia" dice "Interés: 2 % al mes · 1 préstamo" y a la derecha "$ 1.020.000"; la de "Papá", "Sin interés · 2 préstamos" y "$ 550.000".
- **Y** cada fila se anuncia como una sola frase con su saldo ("Papá, Sin interés · 2 préstamos, Saldo $ 550.000").
- **Y** las filas siguen en el orden del backend, sin reordenar por saldo o nombre, y tocar una fila abre el detalle como antes (CA-RF35-F05).
- **Y** no ve "cuotas", "E.A." ni barras de progreso.

> Decisión D2 (qué se ve en la fila). Cambia CA-RF34-F06 ("no ve ningún monto, saldo…") y D2 de `06-prestamos.md` ("sin ningún monto").

### CA-RF38-F03 — El saldo se redondea al peso solo al mostrarlo

- **Dado** una fila con `saldo` 348332,985 (y otras con 1570000,4, 0,5 y 0,4)
- **Cuando** el usuario la ve
- **Entonces** ve "$ 348.333", "$ 1.570.000", "$ 1" y "$ 0" (nunca decimales, "NaN" ni "undefined").

### CA-RF38-F04 — Un saldo a favor se dice distinto, decidiéndolo después de redondear

- **Dado** la deuda de Zoe con `saldo` −80000, y aparte deudas con `saldo` −0,0000000001, −0,4 y −0,6
- **Cuando** el usuario ve la lista
- **Entonces** la de Zoe muestra "A tu favor $ 80.000" (sin el signo "−" y sin "$ 0"); las de −0,0000000001 y −0,4 muestran "$ 0" (redondeadas son cero, no hay nada a favor); la de −0,6 muestra "A tu favor $ 1".
- **Y** la app no resta ese saldo de "Debes en total": muestra el `totalAdeudado` que llega.

> Decisión D4. El contrato pide decidir si el saldo es a favor **después** de redondear: un residuo de coma flotante (−0,0000000001) no puede mostrarse como "a favor".

### CA-RF38-F05 — Una deuda pagada se ve con "Pagada" y "$ 0"

- **Dado** la deuda de Papá ya pagada (`saldada` `true`, `saldo` 0)
- **Cuando** ve la lista
- **Entonces** su fila dice "Sin interés · 1 préstamo · Pagada" (CA-RF34-F07, sin cambios) y a la derecha "$ 0".
- **Y** si todas las deudas están pagadas y `totalAdeudado` es 0, "Debes en total" muestra "$ 0".

### CA-RF38-F06 — Sin total mientras carga, si falla o si no hay deudas

- **Dado** que `consultarDeudas` aún no responde, falla (sin conexión o `500`), o entrega `{ totalAdeudado: 0, items: [] }`
- **Cuando** el usuario ve "Mis préstamos"
- **Entonces** no ve "Debes en total" ni ningún monto; ve, respectivamente, el indicador "Cargando tus préstamos", el aviso de CA-RF34-F04 con "Reintentar", o el aviso de CA-RF34-F05 con "+ Registrar préstamo".
- **Y** con un `401` la sesión se cierra, sin aviso propio.

> Cambia CA-RF34-F03, F04 y F05 solo en que la lista se pide con `consultarDeudas` (ver "Efecto en los criterios y las pruebas existentes").

### CA-RF38-F07 — Al volver a la lista se actualizan el total y los saldos

- **Dado** la lista ya cargada y que el usuario registró un abono en el detalle
- **Cuando** regresa a "Mis préstamos"
- **Entonces** se vuelve a llamar a `consultarDeudas()` y ve el total y los saldos que responda (CA-RF34-F08).
- **Y** si esa nueva consulta falla, ve el aviso de CA-RF38-F06 con "Reintentar" (sin total ni filas a medias; el abono ya está guardado) y con un `401` la sesión se cierra, sin aviso propio.

## El detalle de una deuda

### CA-RF38-F08 — Al entrar se piden la deuda y sus abonos, y mientras tanto solo se ve el indicador

- **Dado** el detalle de Papá y que `listarDeudas` y `listarAbonos` aún no responden
- **Cuando** el usuario lo abre
- **Entonces** ve el título "Papá", "Volver" y el indicador "Cargando el préstamo"; no ve el resumen, el botón "Registrar abono", ni las secciones de abonos y de préstamos.
- **Y** se llama a `listarDeudas()` una vez y a `listarAbonos('deuda-papa')` una vez, y a nada que cree o elimine.
- **Y** cuando ambas responden, ve el detalle completo.

> Cambia CA-RF35-F06 solo en que ahora también se piden los abonos. Decisión D11 (una sola carga, un solo aviso).

### CA-RF38-F09 — Si algo falla, un aviso con "Reintentar", sin cifras a medias

- **Dado** el detalle de Papá
- **Cuando** `listarDeudas` o `listarAbonos` fallan (sin conexión o `500`)
- **Entonces** ve el título y "Volver" y el aviso de CA-RF34-F04 ("No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." o "No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.") con "Reintentar", sin resumen, historial ni lista de préstamos.
- **Y** "Reintentar" vuelve a pedir **las dos** (`listarDeudas` y `listarAbonos`), una vez cada una aunque se toque dos veces; así el resumen y el historial salen del mismo momento.
- **Y** con `404` `DEUDA_NO_ENCONTRADA` en `listarAbonos` (o si la deuda no viene en `listarDeudas`) ve "Este préstamo ya no existe." sin "Reintentar" (CA-RF35-F06).
- **Y** con un `401` en cualquiera de las dos la sesión se cierra y la app vuelve al inicio de sesión, sin aviso propio ni "Reintentar".

> Decisión D11: al reintentar se piden las dos. Alternativa: pedir solo la que falló (una llamada menos, pero podría mostrar un resumen de un momento y un historial de otro).

### CA-RF38-F10 — El resumen: saldo pendiente, prestado, intereses y abonado

- **Dado** el detalle de Papá (`saldo` 550000, `prestado` 700000, `intereses` 0, `abonado` 150000)
- **Cuando** termina de cargar
- **Entonces** ve, en una tarjeta de resumen, "Saldo pendiente" con "$ 550.000" y debajo "Prestado" "$ 700.000", "Intereses" "$ 0" y "Abonado" "$ 150.000".
- **Y** con Bancolombia (`intereses` 20000) ve "Intereses" "$ 20.000" junto a "Interés: 2 % al mes" (RF-36); con una deuda de `MONTO_FIJO` 50000 ve "Interés total: $ 50.000" y los "Intereses" que lleguen.
- **Y** el resumen se anuncia en frases con su cifra ("Saldo pendiente, $ 550.000").

> Decisión D5 (qué cifras y sin barra de progreso). RF-38 pide "el monto prestado, los intereses, lo abonado y el saldo pendiente". Las condiciones del interés (CA-RF35-F07) siguen visibles.

### CA-RF38-F11 — El resumen no calcula: muestra lo que llega

- **Dado** que el backend responde cifras que no cuadran a propósito: `prestado` 700000, `intereses` 5, `abonado` 150000 y `saldo` 123 (y préstamos que suman 700000)
- **Cuando** el usuario ve el resumen
- **Entonces** ve "Saldo pendiente" "$ 123" (no "$ 550.005", que saldría de calcular en la app), "Prestado" "$ 700.000", "Intereses" "$ 5" y "Abonado" "$ 150.000".
- **Y** no ve barra de progreso, porcentaje pagado, "cuotas" ni "E.A.".
- **Y** las cifras se redondean al peso solo al mostrarlas ("$ 348.333" para 348332,985), sin decimales ni "NaN".

### CA-RF38-F12 — Un saldo a favor en el detalle

- **Dado** el detalle de Zoe (`saldo` −80000) y otro con `saldo` −0,4
- **Cuando** el usuario ve el resumen
- **Entonces** el de Zoe dice "Saldo a tu favor" con "$ 80.000" (no "Saldo pendiente" ni "−"); el de −0,4 dice "Saldo pendiente" con "$ 0".

> Decisión D4.

### CA-RF38-F13 — Una deuda pagada no ofrece abonar

- **Dado** el detalle de la deuda de Papá ya pagada (`saldada` `true`)
- **Cuando** termina de cargar
- **Entonces** ve "Pagada" junto al interés (CA-RF34-F07), "Saldo pendiente" "$ 0" y el texto "Esta deuda ya está pagada: no necesita más abonos."; no ve el botón "Registrar abono".
- **Y** en una deuda no pagada (`saldada` `false`) ve el botón y no ve ese texto.
- **Y** con `saldo` 0,5 y `saldada` `false` ve "Saldo pendiente" "$ 1" y el botón; con `saldo` 0,495 y `saldada` `true` ve "$ 0", "Pagada" y no el botón (decide el `saldada` que llega, no el monto que se ve).
- **Y** el historial y los préstamos de esa deuda se ven igual que en las demás (la deuda pagada de Papá muestra su abono `abono-mercado`).

> Decisión D9 (ocultar el botón con una explicación; alternativa: dejarlo deshabilitado).

## El historial de abonos

### CA-RF38-F14 — Con abonos: "HISTORIAL DE ABONOS" con una fila por abono, en el orden del backend

- **Dado** que `listarAbonos('deuda-papa')` responde `abono-nov` y `abono-oct` (en ese orden)
- **Cuando** el detalle termina de cargar
- **Entonces** ve la sección "HISTORIAL DE ABONOS" con dos filas: "Cuota de noviembre", "15 de noviembre de 2026" y "$ 100.000"; y "Abono a deuda", "20 de octubre de 2026" y "$ 50.000".
- **Y**, aparte, con `abono-hoy` y `abono-ayer` la fecha del primero dice "Hoy" ("$ 20.000") y la del segundo "Ayer" ("Para el mercado", "$ 30.000").
- **Y** cada fila se anuncia como una frase ("Cuota de noviembre, 15 de noviembre de 2026, $ 100.000") y tiene su botón de eliminar (CA-RF37-F20).
- **Y** la pantalla no reordena ni agrupa, no suma los abonos y tocar una fila no abre nada (los abonos no se editan).
- **Y** cada monto se redondea al peso (`100000,5` → "$ 100.001"), sin decimales ni "NaN".
- **Y** la sección "LO QUE TE HAN PRESTADO" con sus montos y su botón de eliminar sigue ahí (CA-RF35-F07).

> Decisión D11 (filas calcadas de las de préstamos; el Figma dice "Abono" y "15 sep · Pago de deuda").

### CA-RF38-F15 — Sin abonos, el historial lo dice

- **Dado** que `listarAbonos` responde `{ items: [] }`
- **Cuando** el detalle termina de cargar
- **Entonces** ve la sección "HISTORIAL DE ABONOS" con "Todavía no has registrado abonos." y ninguna fila; "Abonado" muestra lo que llegue (por ejemplo "$ 0").

> Decisión D11. Alternativa: sin sección, como la lista de pagos de tarjeta; aquí se prefiere el texto porque el historial es parte de lo que pide RF-38 y el Figma trae la sección.

## Consultas que se solapan

### CA-RF38-F17 — Si dos consultas del detalle se solapan, manda la última

- **Dado** el detalle de Papá con `abono-nov` y `abono-oct`, y que el usuario elimina uno y luego el otro, uno detrás del otro, de modo que hay dos nuevas consultas de `listarDeudas` y `listarAbonos` en vuelo
- **Cuando** las respuestas llegan en otro orden (la de la primera consulta llega después que la de la segunda)
- **Entonces** el detalle muestra lo que respondió la **última** consulta pedida; una respuesta tardía de la anterior no pisa el resumen ni el historial (como CA-RF30-F10 en la tarjeta).
- **Y** lo mismo vale si la consulta tardía es la que falla: un error de una consulta vieja no cambia la pantalla por un aviso.

> Decisión D12.

## Intereses de la deuda (RF-36)

### CA-RF36-F05 — El interés generado se muestra sin calcularlo

- **Dado** Bancolombia (`TASA` 0,02, `intereses` 20000) y una deuda de `MONTO_FIJO` 50000 con `intereses` 50000
- **Cuando** el usuario ve su detalle y su fila en la lista
- **Entonces** el detalle dice la condición ("Interés: 2 % al mes" o "Interés total: $ 50.000") y, en el resumen, "Intereses" con "$ 20.000" o "$ 50.000"; la lista sigue diciendo solo la condición y el saldo (no "Intereses").
- **Y** con `SIN_INTERES` el detalle dice "Sin interés" y "Intereses" "$ 0".
- **Y** la app no calcula meses ni porcentajes: si `intereses` llega en 7 con tasa 2 %, ve "$ 7".

> Decisión D5. "Intereses $ 0" también se ve sin interés (alternativa: ocultar la línea).

---

# Registrar un abono (`CA-RF37-F`)

## Entrada y hoja "Pago de deuda"

### CA-RF37-F05 — "Registrar abono" abre la hoja con sus campos, sin llamar al backend

> Cambiado por #176 (`23-debts-from-register.md`): la hoja tiene además «Método de pago», con «Efectivo» elegido (CA-RF37-R16).

- **Dado** el detalle de Papá (`saldo` 550000, no pagada) ya cargado
- **Cuando** el usuario toca "Registrar abono"
- **Entonces** se abre la hoja "Pago de deuda" con la línea "Papá · Saldo $ 550.000", "Monto del abono" vacío (se ve "$ 0"), "Fecha" con "Hoy" elegida y debajo la fecha de hoy en letras ("sábado, 28 de noviembre de 2026"), "Nota (opcional)" vacía y el botón "Guardar abono".
- **Y** no se llama a ningún adaptador y el detalle de atrás queda como estaba.
- **Y** el botón no está mientras el detalle carga, si falló o si la deuda no existe (CA-RF38-F08, F09), ni si la deuda está pagada (CA-RF38-F13).

> Decisión D6 (hoja en el detalle, un solo formulario), D7 (sin entrada desde la lista), D8 (monto vacío al empezar). El Figma de escritorio dice "Registrar abono" también en el botón de guardar; aquí es "Guardar abono" para no repetir el nombre del botón que abre la hoja.

### CA-RF37-F06 — "Volver" cierra la hoja sin guardar y al reabrirla está limpia

- **Dado** la hoja con un monto y una nota escritos
- **Cuando** el usuario toca "Volver"
- **Entonces** la hoja se cierra, no se llama a `registrarAbono` ni a otro adaptador, y el detalle queda como estaba.
- **Y** al volver a tocar "Registrar abono" el formulario está como en CA-RF37-F05 (sin lo escrito antes).

### CA-RF37-F07 — El monto se escribe en pesos, con puntos de miles

- **Dado** la hoja "Pago de deuda"
- **Cuando** el usuario escribe "100000" en "Monto del abono"
- **Entonces** el campo muestra "$ 100.000" y se anuncia como "Monto en pesos" (el mismo campo del resto de la app: solo dígitos, sin ceros a la izquierda, hasta 12 dígitos; no se pueden escribir letras, signos ni decimales).

> Decisión D14 (pesos enteros, como el resto de la app).

> Cambiado por #147 (CA-RF06-123, D3): la coma sí se ve («12,5» muestra «$ 12,»), pero lo que sigue no entra y el monto queda en $ 12; nunca $ 125.

### CA-RF37-F08 — La fecha: hoy, ayer u otra con calendario

- **Dado** la hoja abierta el 28 de noviembre de 2026
- **Cuando** el usuario toca "Ayer"
- **Entonces** "Ayer" queda elegida (se anuncia como seleccionada) y la fecha en letras dice "viernes, 27 de noviembre de 2026".
- **Y** al tocar "Otra fecha" ve el calendario y, al tocar un día (por ejemplo el 15 de noviembre), la fecha en letras pasa a ser esa; al tocar "Hoy" vuelve a la de hoy.
- **Y** el calendario no restringe días pasados ni futuros (el backend acepta cualquiera).

### CA-RF37-F09 — La nota es opcional y admite hasta 200 caracteres

- **Dado** la hoja "Pago de deuda"
- **Cuando** el usuario escribe una nota de más de 200 caracteres
- **Entonces** el campo "Nota" solo conserva los primeros 200.

### CA-RF37-F10 — Monto vacío o en cero: no se envía

- **Dado** la hoja con "Monto del abono" vacío (o "0", que el campo deja vacío)
- **Cuando** el usuario toca "Guardar abono"
- **Entonces** ve "Escribe un valor mayor que cero." (anunciado como alerta) y no se llama a `registrarAbono`.
- **Y** el aviso desaparece al cambiar cualquier campo de la hoja.

> La app no compara el monto con el saldo antes de enviar: decidir si un abono se pasa del saldo es del backend (RNF-11); ver CA-RF37-F17.

## Guardar

### CA-RF37-F11 — Guardar envía el abono con una clave y solo lo necesario

> Cambiado por #176 (`23-debts-from-register.md`): el cuerpo lleva siempre `paymentMethod` (`CASH` si no lo cambió); en CA-RF37-F12 también.

- **Dado** la hoja de Papá (`deuda-papa`) abierta el 28 de noviembre de 2026, con 100000 en el monto, sin cambiar la fecha y con la nota vacía
- **Cuando** el usuario toca "Guardar abono"
- **Entonces** se llama a `registrarAbono('deuda-papa', { monto: 100000, fecha: '2026-11-28' }, clave)` una sola vez, con una `clave` en formato UUID; `monto` es un número y el cuerpo no lleva `descripcion` (el backend pone "Abono a deuda"), `metodoPago`, `tipo`, `categoriaId`, `deudaId` ni ningún otro campo.

> La `fecha` se envía siempre (el backend la exige y no tiene valor por defecto).

### CA-RF37-F12 — Con otra fecha y una nota, se envía lo elegido

- **Dado** la hoja con "Ayer" y la nota "  Cuota de noviembre  "
- **Cuando** el usuario toca "Guardar abono"
- **Entonces** `registrarAbono` recibe `{ monto, fecha: '2026-11-27', descripcion: 'Cuota de noviembre' }` (la nota sin los espacios de los extremos).
- **Y** con otra fecha elegida en el calendario (el 15 de noviembre), `fecha` es `'2026-11-15'`.
- **Y** con una nota de solo espacios no se envía `descripcion`.

### CA-RF37-F13 — Mientras guarda ve un indicador y el doble toque no repite

- **Dado** que el backend aún no responde al guardado (por ejemplo, el arranque en frío de Render, RNF-02)
- **Cuando** el usuario espera, o toca "Guardar abono" dos veces seguidas
- **Entonces** el botón muestra un indicador de carga en lugar de su texto y no se puede tocar de nuevo, `registrarAbono` se llama **una sola vez**, con una sola clave, y la hoja sigue abierta con lo escrito.
- **Y** mientras el guardado está en vuelo, "Volver" no cierra la hoja (tampoco el gesto de atrás del sistema): así no se pierde la respuesta ni queda un abono guardado sin que el detalle se entere. Al responder, ve la confirmación o el aviso de error.

> Decisión D12 (alternativa: dejar cerrar y volver a pedir el detalle igual al responder).

## Lo que se ve al guardar

### CA-RF37-F14 — Confirmación: "¡Listo!" con el abono y lo que todavía se debe

- **Dado** que el backend responde `201` con el abono (`monto` 100000) y la deuda de Papá con `saldo` 450000 y `saldada` `false`
- **Cuando** el usuario ve el resultado
- **Entonces** la hoja deja de mostrar el formulario y ve "¡Listo!", "Registramos tu abono de $ 100.000 a Papá.", "Todavía le debes $ 450.000." y el botón "Listo"; no ve "Guardar abono" ni los campos.
- **Y** el monto sale de la respuesta del guardado y la deuda se nombra con su `acreedor`.
- **Y** el saldo es el que llega, redondeado al peso solo al mostrarlo (con `saldo` 450000,4 ve "$ 450.000"), sin calcularlo (con un `saldo` que no cuadra a propósito ve ese valor).
- **Y** no se llama a `registrarAbono` otra vez ni a otro adaptador hasta que cierra (CA-RF37-F16).

> Decisión D10 (textos).

### CA-RF37-F15 — Si el abono salda la deuda, lo dice

- **Dado** que el backend responde `201` con el abono (`monto` 550000) y la deuda de Papá con `saldada` `true` (con `saldo` 0, o con 0,495)
- **Cuando** el usuario ve el resultado
- **Entonces** ve "¡Listo!", "Registramos tu abono de $ 550.000 a Papá." y "Ya no le debes nada a Papá."; no ve "Todavía le debes".

> Decide el `saldada` que manda el backend, no una comparación de montos en la app.

### CA-RF37-F16 — Al cerrar, el detalle vuelve a pedir lo suyo

- **Dado** la confirmación abierta
- **Cuando** el usuario toca "Listo" (o "Volver")
- **Entonces** la hoja se cierra y se vuelve a pedir `listarDeudas` y `listarAbonos('deuda-papa')`, una vez cada una; cuando llegan, el detalle muestra el "Saldo pendiente", el "Abonado" y el historial nuevos (con lo que respondan).
- **Y** si la deuda quedó pagada, ve "Pagada" y el texto de CA-RF38-F13 y ya no el botón "Registrar abono".
- **Y** mientras llegan las respuestas se siguen viendo las cifras que ya estaban (sin indicador).
- **Y** si alguna de las dos consultas falla (sin conexión, `500`), el detalle muestra el mismo aviso con "Reintentar" de CA-RF38-F09, sin resumen, historial ni lista de préstamos a medias; el abono **sí** quedó guardado y "Reintentar" solo vuelve a pedir el detalle, no vuelve a abonar (`registrarAbono` no se llama otra vez). Con un `401` la sesión se cierra, sin aviso propio.

> Decisión D12 (volver a pedir en lugar de usar solo la `deuda` del `201`; sin indicador de carga mientras llegan; el fallo de esa consulta se explica con el aviso de siempre).

## Errores al guardar

### CA-RF37-F17 — Cada fallo se explica con palabras sencillas y la hoja se queda con lo escrito

- **Dado** la hoja con un abono listo para guardar
- **Cuando** el guardado falla
- **Entonces** ve el aviso dentro de la hoja (anunciado como alerta), con lo escrito intacto y "Guardar abono" disponible:

| Respuesta | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `409` `IDEMPOTENCIA_EN_PROCESO` | "Tu abono todavía se está guardando. Espera unos segundos e inténtalo de nuevo." |
| `409` `ABONO_EXCEDE_SALDO` | "Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor." |
| `409` `DEUDA_SALDADA` | "Esta deuda ya está pagada: no necesita más abonos." |
| `404` `DEUDA_NO_ENCONTRADA` | "Este préstamo ya no existe." |
| `400`, `422`, `500` | "No pudimos guardar tu abono. Revisa los datos e inténtalo de nuevo." |

- **Y** nunca ve el `message` ni el `action` del backend ("El abono supera el saldo de la deuda", "Abona como máximo el saldo pendiente", etc.) ni términos como "saldada" o "409".
- **Y** con un `401` la sesión se cierra y la app vuelve al inicio de sesión; la hoja no muestra un aviso propio.

> Decisión D10 (textos; por qué `ABONO_EXCEDE_SALDO` no lleva una cifra ni dice "igual o menor al saldo": con un saldo que se ve "$ 1" pero es 0,5 el backend actual rechaza hasta un abono de $ 1, y la frase sería falsa; ver D14).

### CA-RF37-F18 — Si la deuda ya está pagada o ya no existe, el detalle se pone al día al cerrar

- **Dado** que el guardado falló con `DEUDA_SALDADA` o con `DEUDA_NO_ENCONTRADA`
- **Cuando** el usuario toca "Volver"
- **Entonces** la hoja se cierra y se vuelve a pedir `listarDeudas` y `listarAbonos` (una vez cada una).
- **Y** con `DEUDA_SALDADA`, si la nueva respuesta trae la deuda con `saldada` `true`, el detalle muestra "Pagada" y el texto de CA-RF38-F13, y no el botón "Registrar abono".
- **Y** con `DEUDA_SALDADA`, si la nueva respuesta aún trae la deuda con `saldada` `false`, el detalle muestra lo que llega: sin "Pagada" y con el botón (la app no inventa un estado).
- **Y** con `DEUDA_NO_ENCONTRADA`, ve "Este préstamo ya no existe." (CA-RF38-F09).
- **Y** si esa nueva consulta falla, ve el aviso con "Reintentar" de CA-RF38-F09, como en CA-RF37-F16.
- **Y** con `ABONO_EXCEDE_SALDO` o cualquier otro fallo, cerrar la hoja no vuelve a pedir nada (no cambió nada en el servidor).

> Decisión D12.

### CA-RF37-F19 — Reintentar no duplica el abono

- **Dado** que un guardado falló (sin conexión, `500` o `IDEMPOTENCIA_EN_PROCESO`)
- **Cuando** el usuario vuelve a tocar "Guardar abono" sin cambiar nada
- **Entonces** la nueva llamada a `registrarAbono` lleva **la misma clave** y el mismo cuerpo, y el aviso desaparece al lograr guardar.
- **Y** si cambió el monto, la fecha o la nota, o el fallo fue `IDEMPOTENCIA_CLAVE_REUTILIZADA`, lleva una clave **distinta**.
- **Y** si más tarde registra otro abono (después de guardar, o cerrando la hoja y abriéndola de nuevo), aunque los datos sean idénticos, la clave es distinta: dos abonos iguales seguidos son legítimos.

### CA-RF37-F26 — Tras un rechazo definitivo, reintentar lleva una clave nueva

- **Dado** que el guardado fue rechazado con `409` `ABONO_EXCEDE_SALDO`, `409` `DEUDA_SALDADA` o `400` (`VALIDACION`): el servidor ya dio una respuesta definitiva a esa clave
- **Cuando** el usuario vuelve a tocar "Guardar abono", sin cambiar nada o cambiando el monto, la fecha o la nota
- **Entonces** la nueva llamada a `registrarAbono` lleva una `Idempotency-Key` **distinta** (formato UUID); el cuerpo es el que se ve en la hoja (el mismo si no cambió nada).

> Decisión D16. Contrasta con CA-RF37-F19: tras sin conexión, `500` o `IDEMPOTENCIA_EN_PROCESO` no se sabe si el servidor guardó el abono, así que se reintenta con la misma clave para no duplicarlo; tras un rechazo definitivo se sabe que no se guardó nada, y repetir la clave podría devolver el rechazo guardado en lugar de volver a evaluar el abono. Solo cubre esos tres casos: `404` `DEUDA_NO_ENCONTRADA` y `422` `IDEMPOTENCIA_CLAVE_REUTILIZADA` (esta última ya está en CA-RF37-F19) no cambian.

---

# Eliminar un abono (`CA-RF37-F`)

### CA-RF37-F20 — Cada abono tiene su botón de eliminar y pide confirmación

- **Dado** el historial con `abono-nov` ($ 100.000, 15 de noviembre de 2026)
- **Cuando** el usuario toca "Eliminar el abono de $ 100.000, 15 de noviembre de 2026"
- **Entonces** ve el diálogo "¿Eliminar este abono?" con "Se quitará el abono de $ 100.000 (15 de noviembre de 2026) y su movimiento. El saldo de la deuda volverá a subir. Esta acción no se puede deshacer.", "Cancelar" y "Eliminar"; todavía no se llama a `eliminarAbono`.
- **Y** "Cancelar" lo cierra sin eliminar nada y el abono sigue ahí.

> El nombre accesible lleva el monto y la fecha porque varias filas pueden decir igual ("Abono a deuda"); el de un préstamo dice "Eliminar el préstamo de…", así que no se confunden. Decisión D10: la frase "El saldo de la deuda volverá a subir." del diálogo.

### CA-RF37-F21 — Confirmar elimina el abono y actualiza el detalle

- **Dado** el diálogo de `abono-nov` y que el backend responde `204`
- **Cuando** el usuario toca "Eliminar" (aunque lo toque dos veces)
- **Entonces** se llama **una sola vez** a `eliminarAbono('deuda-papa', 'abono-nov')`, se ve un indicador en el botón, y al responder se cierra el diálogo y se vuelve a pedir `listarDeudas` y `listarAbonos`; con lo que respondan, la fila ya no está y el "Saldo pendiente" y el "Abonado" muestran las cifras nuevas (sin aviso de "eliminado").
- **Y** si era el último abono, ve el texto de CA-RF38-F15.
- **Y** si la deuda estaba pagada y el backend la devuelve como no pagada, desaparece "Pagada" y vuelve a verse el botón "Registrar abono".
- **Y** si esa nueva consulta falla (sin conexión, `500`), el diálogo ya está cerrado y el detalle muestra el aviso con "Reintentar" de CA-RF38-F09, sin cifras a medias; el abono **sí** se eliminó y "Reintentar" solo vuelve a pedir el detalle (`eliminarAbono` no se llama otra vez). Con un `401` la sesión se cierra, sin aviso propio.
- **Y** si elimina dos abonos seguidos, vale lo de CA-RF38-F17 (manda la última consulta).

> Decisión D12 (cierre del diálogo al responder la eliminación, sin esperar a la consulta; el fallo de esa consulta se explica con el aviso de siempre).

### CA-RF37-F22 — Si ya no existe, se da por eliminado

- **Dado** el diálogo
- **Cuando** el backend responde `404` `ABONO_NO_ENCONTRADO` o `DEUDA_NO_ENCONTRADA` (se eliminó desde otro dispositivo)
- **Entonces** el diálogo se cierra sin ningún aviso, el detalle se vuelve a pedir como en CA-RF37-F21 y, con `DEUDA_NO_ENCONTRADA`, ve "Este préstamo ya no existe.".
- **Y** si esa nueva consulta falla, ve el aviso con "Reintentar" de CA-RF38-F09.

> Decisión D12 (el cierre silencioso: lo que el usuario quería, que el abono no esté, ya se cumplió; igual que en CA-RF34-F25).

### CA-RF37-F23 — Si eliminar falla, avisa dentro del diálogo y el abono sigue

- **Dado** el diálogo
- **Cuando** la eliminación falla
- **Entonces** el diálogo sigue abierto, el abono sigue en la lista, puede volver a tocar "Eliminar" y ve (anunciado como alerta):

| Respuesta | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `409` `DEUDA_ACTIVA_EXISTENTE` | "Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta. Salda o elimina primero la otra." |
| `400`, `500` | "No pudimos eliminar el abono. Inténtalo de nuevo en unos minutos." |

- **Y** nunca ve el `message` ni el `action` del backend. Con un `401` la sesión se cierra, sin aviso propio.

> Decisión D10 (textos).

> Reemplazado en parte por CA-RF06-232 y 236 (criteria/26-save-feedback.md): el texto sale en la ventana de fallo y la confirmación de borrar se cierra.

---

# Eliminar un préstamo de una deuda con abonos (`CA-RF34-F`)

### CA-RF34-F30 — Con abonos no se elimina ningún préstamo, y se dice qué hacer

- **Dado** el diálogo de eliminar un préstamo de una deuda que tiene abonos (el único o uno de varios)
- **Cuando** el backend responde `409` `DEUDA_CON_ABONOS` (con `action` "Elimina primero sus abonos")
- **Entonces** el diálogo sigue abierto, el monto sigue en la lista y ve "Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos. Elimina primero sus abonos."
- **Y** nunca ve el `message` del backend ("No puedes eliminar un préstamo de una deuda con abonos").
- **Y** tras cancelar y eliminar sus abonos (CA-RF37-F20 a F22), eliminar el préstamo vuelve a funcionar como en CA-RF34-F22 a F25.

> Cambia CA-RF34-F26 (antes: "Este préstamo ya tiene abonos y no se puede eliminar."). Decisión D13. El detalle ya muestra los abonos en la misma pantalla, así que el consejo se puede cumplir ahí mismo.

### CA-RF34-F31 — Tras eliminar un préstamo, el detalle vuelve a pedir la deuda y sus abonos

- **Dado** el detalle de Papá sin abonos (`listarAbonos` entrega `[]`) y con dos préstamos, y el diálogo de eliminar uno de ellos
- **Cuando** el backend responde `204` (o `404` `PRESTAMO_NO_ENCONTRADO`, CA-RF34-F25)
- **Entonces** se vuelve a pedir `listarDeudas` (como en CA-RF34-F23) **y también** `listarAbonos('deuda-papa')`, una vez cada una (en total, dos veces cada una: la de al entrar y esta), igual que tras abonar o eliminar un abono (CA-RF37-F16 y F21).
- **Y** cuando llegan, el detalle muestra la lista de préstamos, el resumen y el historial de lo que respondan (un abono registrado desde otro dispositivo aparece, RNF-12); si alguna de las dos consultas falla, vale CA-RF38-F09 (aviso con "Reintentar", sin cifras a medias; el préstamo **sí** se eliminó y "Reintentar" no vuelve a eliminar).
- **Y** si era el único préstamo (CA-RF34-F24), la deuda ya no existe: la app regresa a "Mis préstamos" y no pide nada más de esa deuda (el backend respondería `404` `DEUDA_NO_ENCONTRADA`).

> Decisión D12 (opción B aprobada el 2026-12-06; antes la regla era no volver a pedir los abonos, porque con abonos el backend no deja eliminar préstamos). Se piden siempre las dos para que el resumen y el historial salgan del mismo momento y un abono de otro dispositivo no quede viejo (D11, RNF-12). Aclara lo que CA-RF34-F23 y F24 dejaban abierto ahora que el detalle también carga abonos.

---

# Lenguaje y accesibilidad (RNF-04, RNF-06)

### CA-RF37-F24 — Se puede usar con lector de pantalla

- **Dado** el detalle con abonos, la hoja "Pago de deuda", la confirmación y los diálogos de eliminar
- **Cuando** un lector de pantalla los recorre
- **Entonces** "Registrar abono", "Guardar abono", "Listo", "Volver", "Cancelar", "Eliminar" y cada "Eliminar el abono de $ X, fecha" se anuncian como botones; "Hoy", "Ayer" y "Otra fecha" se anuncian como botones con su estado de elegida; el campo del monto se anuncia como "Monto en pesos" y el de la nota como "Nota"; los avisos de error, como alerta.
- **Y** el saldo de cada fila de la lista y cada fila del historial se anuncian como una sola frase con sus cifras (CA-RF38-F02 y F14).

### CA-RF37-F25 — Los textos son cotidianos y sin datos crudos

- **Dado** cualquier estado de lo nuevo (lista con total, resumen, historial, hoja, confirmación, avisos y diálogos)
- **Cuando** el usuario lee su texto
- **Entonces** no contiene términos técnicos ni contables ("ABONO_DEUDA", "DEUDA_SALDADA", "saldada", "idempotencia", "payload", "409", "422", "404", "NaN", "undefined", "null", "amortización", "capital"), buscados como palabras sueltas (un monto como "$ 1.409.000" no cuenta como un "409"): habla de "abono", "debes", "saldo pendiente", "prestado", "intereses", "pagada", "internet" y "servidor", y nunca muestra los mensajes del backend ("Deuda no encontrada", "Abono no encontrado", "La deuda ya está saldada").
- **Y** no muestra "cuotas", "E.A." ni una barra de progreso.

---

# Contrato del adaptador (`lib/api/deudas.ts`)

### CA-RF38-F16 — `consultarDeudas` pide `GET /deudas` y entrega el total y las deudas

- **Dado** una sesión vigente y que el backend responde `200` con `{ totalAdeudado: 1570000,4, items: [...] }` (cada deuda con `prestado`, `intereses`, `abonado`, `saldo` y `prestamos`)
- **Cuando** se llama a `consultarDeudas()`
- **Entonces** se hace `GET /deudas` con `Authorization: Bearer …`, sin cuerpo y sin `Idempotency-Key`, y entrega `{ totalAdeudado, items }` tal cual: las deudas en su orden y todas las cifras sin redondear ni recalcular (los decimales intactos).
- **Y** con `{ totalAdeudado: 0, items: [] }` entrega esos valores.
- **Y** `listarDeudas()` hace la misma llamada y entrega solo `items`, con las cifras (CA-RF34-F28 sigue valiendo).

### CA-RF37-F01 — `registrarAbono` envía la petición según el contrato

- **Dado** una sesión vigente
- **Cuando** se llama a `registrarAbono('deuda-papa', { monto: 100000, fecha: '2026-11-15', descripcion: 'Cuota' }, clave)`
- **Entonces** se hace `POST /deudas/deuda-papa/abonos` con `Authorization: Bearer …`, `Content-Type: application/json` y `Idempotency-Key` con esa clave; el cuerpo contiene solo esos tres campos (la clave y el id de la deuda no van dentro) y no pone `X-Zona-Horaria` a mano (solo viaja la que ya envía el cliente compartido).
- **Y** con solo `{ monto: 100000, fecha: '2026-11-15' }` el cuerpo lleva solo esos dos campos (`descripcion` no se envía ni como `null`).
- **Y** entrega la respuesta del `201` tal cual: `abono` (`id`, `monto`, `fecha`, `descripcion`, `creadaEn`) y `deuda` (con `prestado`, `intereses`, `abonado`, `saldo` y `saldada`, sin `prestamos`), con los decimales intactos.

### CA-RF37-F02 — `listarAbonos` pide los abonos de una deuda y entrega la lista

- **Dado** una sesión vigente
- **Cuando** se llama a `listarAbonos('deuda-papa')`
- **Entonces** se hace `GET /deudas/deuda-papa/abonos` con `Authorization: Bearer …`, sin cuerpo y sin `Idempotency-Key`.
- **Y** entrega el arreglo que viene en `items`, con cada abono y el orden recibidos; con `{ items: [] }` entrega `[]`.

### CA-RF37-F03 — `eliminarAbono` envía la petición según el contrato

- **Dado** una sesión vigente
- **Cuando** se llama a `eliminarAbono('deuda-papa', 'abono-nov')`
- **Entonces** se hace `DELETE /deudas/deuda-papa/abonos/abono-nov` con `Authorization: Bearer …`, sin cuerpo y sin `Idempotency-Key`, y con el `204` la función termina sin devolver nada.

### CA-RF37-F04 — El adaptador distingue los errores del backend

- **Dado** que el backend responde con un error a `consultarDeudas`, `registrarAbono`, `listarAbonos` o `eliminarAbono`
- **Cuando** se llama a la función
- **Entonces** un `400` llega como `ApiError` con código 400 y los mensajes del backend unidos; un `404`, un `409`, un `422` y un `500` llegan como `ApiError` con su estado y su `code` (por ejemplo `ABONO_EXCEDE_SALDO`, `DEUDA_SALDADA`, `DEUDA_ACTIVA_EXISTENTE`, `DEUDA_NO_ENCONTRADA`, `ABONO_NO_ENCONTRADO`), sin cerrar la sesión; un `401` cierra la sesión; sin respuesta del servidor llega un `NetworkError`.

---

# Efecto en los criterios y las pruebas existentes (propuesto: se tocan solo con aprobación expresa del desarrollador)

Este paquete cambia lo que `06-prestamos.md` dejó fuera "porque el servidor aún no lo entregaba". Si el desarrollador aprueba estos criterios, las pruebas de préstamos afectadas deberán ajustarse en modo pruebas, con su aprobación y antes del commit `test:` de este paquete. **No se modifican ahora.**

**Criterios de `06-prestamos.md` que cambian:**
- **CA-RF34-F03, F04, F05 y F08** (la lista): la pantalla pide `consultarDeudas()` (no `listarDeudas()`), para tener el total. Lo que se ve en esos estados no cambia, salvo que tampoco hay "Debes en total" (CA-RF38-F06). Pruebas: `__tests__/prestamos-lista.test.tsx` (los `it` de F03, F04 en sus dos variantes, F04 del `401` y F05, y F08): hoy simulan `listarDeudas` con un arreglo; deben simular `consultarDeudas` con `{ totalAdeudado, items }`.
- **CA-RF34-F06, segunda parte** ("no ve ningún monto, 'saldo', 'Debes en total' ni 'cuotas'"): ahora sí ve montos, saldo y "Debes en total"; sigue sin "cuotas". Prueba: `prestamos-lista.test.tsx`, `it('CA-RF34-F06 no muestra montos, saldo, total ni cuotas')`, que comprueba `not.toMatch(/\$|saldo|Debes en total|cuota|Pagada/i)`: debe quedar solo con `/cuota|E\.A\./` (los montos nuevos los verifica CA-RF38-F01 a F05). Las otras tres de F06 (filas, orden, interés de valor fijo) siguen valiendo.
- **CA-RF34-F07** ("Pagada"): el texto no cambia; la fila suma "$ 0" (CA-RF38-F05). La frase de D3, "Hoy ninguna puede estarlo porque aún no hay abonos", deja de ser cierta.
- **CA-RF35-F06** (carga del detalle): ahora también se pide `listarAbonos` y un fallo de cualquiera de las dos da el mismo aviso (CA-RF38-F08 y F09). Pruebas: `prestamos-detalle.test.tsx` (las tres de F06).
- **CA-RF35-F07, segunda parte** ("no ve ninguna suma ($ 700.000), 'Debes', barra de progreso, valor total, abonos ni cuotas"): ahora ve "Saldo pendiente", "Prestado" (que con Papá dice "$ 700.000", pero lo manda el backend), "Abonado" y el historial; sigue sin barra, sin "cuotas" y sin sumas hechas por la app. Prueba: `prestamos-detalle.test.tsx`, `it('CA-RF35-F07 no suma montos ni muestra saldo, abonos o cuotas')`, cuya expresión `/700\.000|Debes|Valor total|abon|cuota|saldo|Pagada/i` fallaría con el resumen nuevo; debe quedar con `progressbar` ausente y `/cuota|E\.A\./`, y lo nuevo lo cubren CA-RF38-F10 y F11.
- **CA-RF34-F23, F24 y F25** (eliminar un préstamo: confirmar, el único y "ya no existe"): lo que se ve no cambia, pero ahora la pantalla también carga abonos, y CA-RF34-F31 fija que tras eliminar se vuelven a pedir **las dos** (`listarDeudas` y `listarAbonos`) y que con el único préstamo no se pide nada más. Pruebas: `prestamos-eliminar.test.tsx` (los `it` de F23 en sus dos variantes, F24, y los dos `it.each` de F25): su `jest.mock` necesita `listarAbonos`, y sus conteos de llamadas a `listarDeudas` siguen igual; se suma la comprobación de que `listarAbonos` se llamó dos veces (la de la carga y la de después de eliminar) o, en el único, que no se volvió a llamar.
- **CA-RF34-F26** (error de eliminar un préstamo con abonos): el texto cambia (CA-RF34-F30). Pruebas: `prestamos-eliminar.test.tsx`, el caso `DEUDA_CON_ABONOS` del `it.each` de F26, y `TEXTO.conAbonos` en `__tests__/ayudas/prestamos.tsx`.
- **Textos de `06-prestamos.md`**: "Fuera de este paquete" y "No aplica en este paquete" (abonos, saldos, "Debes en total", barra e historial), D3 y D8.1 y D8.6 quedan superados por este documento. D8.6 ("Sin 'Sin cuotas fijas: abonas cuando puedes…'") se revisa en D15.

**Ayudas y mocks:**
- `__tests__/ayudas/prestamos.tsx`: las deudas de prueba (`BANCOLOMBIA`, `PAPA`, `PAPA_PAGADA`, `JUAN`) deben llevar `prestado`, `intereses`, `abonado` y `saldo` (con el nuevo tipo, `tsc` no las acepta sin ellos); se agregan ayudas para `consultarDeudas`, `listarAbonos`, `registrarAbono` y `eliminarAbono`, y una por deuda con los abonos de la tabla "Los abonos que responde `listarAbonos` por deuda" (en especial `deuda-papa-pagada`, que CA-RF38-F13 necesita con su `abono-mercado`; si no, la pantalla de la deuda pagada recibiría los abonos de otra).
- Los `jest.mock('@/lib/api/deudas')` de `prestamos-lista`, `prestamos-detalle` y `prestamos-eliminar` deben incluir `consultarDeudas`, `listarAbonos`, `registrarAbono` y `eliminarAbono` (`listarAbonos` entregando `[]` si el caso no habla de abonos); si no, esas pruebas fallarían por una función que el mock no tiene. Los de `prestamos-registro` y `prestamos-guardar` no cambian de comportamiento (siguen usando `listarDeudas`), solo las deudas de prueba.
- `__tests__/api-deudas.test.ts`: `CA-RF34-F27` a `F29` siguen valiendo sin cambios; se agregan las pruebas nuevas.

**Sin cambio:** CA-RF34-F01, F02, F09 a F25 y F27 a F29, CA-RF35-F01 a F05, CA-RF36-F01 a F04, `layout-prestamos` (no hay rutas nuevas) y `prestamos-inicio`.

---

## Resumen

- Criterios: **46**.
  - **RF-38** (ver saldos y total) 17: lista 7 (`CA-RF38-F01` a `F07`), detalle y resumen 6 (`F08` a `F13`), historial 2 (`F14`, `F15`), adaptador `consultarDeudas` 1 (`F16`), consultas solapadas 1 (`F17`).
  - **RF-37** (abonos) 26: adaptador 4 (`CA-RF37-F01` a `F04`), hoja y campos 6 (`F05` a `F10`), guardar 3 (`F11` a `F13`), lo que se ve al guardar 3 (`F14` a `F16`), errores y clave 4 (`F17` a `F19` y `F26`), eliminar un abono 4 (`F20` a `F23`), accesibilidad y lenguaje 2 (`F24`, `F25`).
  - **RF-34** 2 (`CA-RF34-F30`, `F31`) y **RF-36** 1 (`CA-RF36-F05`).
- Código nuevo que piden: en `lib/api/deudas.ts`, los tipos y funciones de "Interfaz pública propuesta" y las cuatro cifras en `DeudaConPrestamos`; en "Mis préstamos", "Debes en total" y el saldo a la derecha de cada fila; en el detalle, el resumen, el botón "Registrar abono", la hoja "Pago de deuda" con su confirmación, el historial con su diálogo de eliminar, y el texto nuevo del error `DEUDA_CON_ABONOS`.

---

## Decisiones propuestas (D1 a D16)

> Decisión propuesta: **D1 — Cómo entrega el adaptador el total.** (a) **Recomendada:** `consultarDeudas()` entrega `{ totalAdeudado, items }` y `listarDeudas()` queda como está (entrega `items`); "Mis préstamos" usa la primera y el detalle y el registro de préstamos siguen con la segunda. Cambian pocas pruebas ya aprobadas (las de la lista). (b) `listarDeudas()` pasa a entregar `{ totalAdeudado, items }`: un solo nombre, pero rompe los mocks y las ayudas de todas las pruebas de préstamos (lista, detalle, eliminar, registro y guardar) y el paso "¿Quién te prestó?". (c) Dos llamadas, una para el total y otra para las deudas: dos `GET /deudas` y cifras que podrían no cuadrar entre sí; descartada. La app nunca suma los saldos para obtener el total (RNF-11).

> Decisión propuesta: **D2 — Qué se ve en cada fila.** (a) **Recomendada:** el nombre y la línea de siempre ("Sin interés · 2 préstamos", con "· Pagada" si lo está) a la izquierda, y el saldo a la derecha ("$ 550.000"), como el escritorio del Figma. Una deuda pagada muestra "$ 0". (b) Poner "Pagada" a la derecha en lugar del saldo: pierde la información de un saldo a favor. Sin círculo gris (D8.9 de préstamos).

> Decisión propuesta: **D3 — Cuándo se ve "Debes en total".** (a) **Recomendada:** siempre que haya al menos una deuda en la lista, aunque el total sea "$ 0" (así el usuario sabe que no debe nada); no se ve mientras carga, si falla ni sin deudas. (b) Ocultarlo cuando el total es 0. El total lo entrega el backend; la app no lo calcula.

> Decisión propuesta: **D4 — Saldo a favor.** (a) **Recomendada:** se dice "A tu favor $ X" en la fila y "Saldo a tu favor $ X" en el resumen, y se decide **después de redondear** (un residuo como −0,0000000001 o −0,4 es "$ 0", como manda el contrato). Con el backend actual un saldo a favor casi no se puede alcanzar desde la app (un abono que pasa de −0,5 se rechaza y los intereses solo crecen), así que la cobertura se limita a esa regla de presentación. (b) No tratarlo y mostrar el negativo con "−": contradice el contrato y RNF-04.

> Decisión propuesta: **D5 — Qué cifras trae el resumen y la barra de progreso.** (a) **Recomendada:** "Saldo pendiente" grande y debajo "Prestado", "Intereses" y "Abonado", tal como llegan (RF-38 pide exactamente esas cuatro). "Intereses" se muestra también en "$ 0". **Sin barra de progreso ni porcentaje**: el porcentaje pagado sería un cálculo financiero hecho en la app (RNF-11); si el desarrollador la quiere, se le pide al backend un `porcentajePagado` y se agrega en otro paquete. Sin "4 de 12 cuotas pagadas", sin "cuota estimada" y sin "24% E.A." (D8 de préstamos). (b) Ocultar "Intereses" en deudas sin interés. (c) Dibujar la barra con una división en la app: descartada.

> Decisión propuesta: **D6 — Cómo se registra un abono.** (a) **Recomendada:** una **hoja** de 720 px sobre el detalle, titulada "Pago de deuda" (como el frame 37:58), con un solo formulario: "Monto del abono", "Fecha" y "Nota (opcional)", y el botón "Guardar abono". Reutiliza la hoja, el campo de monto, el selector de fecha y la confirmación del pago de tarjeta (CA-RF32-F02 a F24), ya aprobados; la deuda ya está elegida, así que no hace falta cargarla de nuevo ni pasar el saldo por la ruta. (b) Pantalla paso a paso `/registrar-abono` (monto, fecha, nota y resumen, como el préstamo): más estados (una carga más, ruta nueva, y el saldo habría que volver a pedirlo) para tres campos. Diferencia con el Figma: el frame solo muestra el primer paso ("¿A cuál le estás abonando?"); el panel de escritorio (frame 165:814) sí muestra los tres campos juntos, y es lo que se adopta.

> Decisión propuesta: **D7 — Entrada desde la lista ("¿A cuál le estás abonando?").** (a) **Recomendada:** no incluirla: el abono se registra desde el detalle de la deuda, donde ya están el saldo, el historial y el botón. El Figma móvil de "Mis préstamos" (37:199), según lo leído, no trae un botón de abonar en la lista. Es una diferencia con el frame 37:58, que empieza eligiendo la deuda. (b) Agregar un botón en la lista y un primer paso que pida elegir entre las deudas no pagadas ("Papá · Saldo $ 550.000"): más pantallas y estados (sin deudas pendientes, carga de la lista dentro de la hoja). Se puede sumar después sin cambiar nada de lo anterior.

> Decisión propuesta: **D8 — Con qué monto empieza la hoja.** (a) **Recomendada:** vacío (se ve "$ 0", como el Figma de escritorio). (b) Empezar con el saldo redondeado, para "pagar todo" de un toque, como el pago de tarjeta (CA-RF32-F08): el saldo puede traer decimales y centavos (ver el hallazgo de D14), así que mostrar un número que quizá el backend rechace da más problemas que ayuda.

> Decisión propuesta: **D9 — Deuda pagada.** (a) **Recomendada:** no mostrar "Registrar abono" y poner en su lugar "Esta deuda ya está pagada: no necesita más abonos." (explica por qué no se puede). (b) Mostrarlo deshabilitado (sin decir por qué) o con un aviso al tocarlo: más toques para llegar al mismo error `DEUDA_SALDADA`.

> Decisión propuesta: **D10 — Textos nuevos (todos los de las tablas, la confirmación y el diálogo).** Se proponen en lenguaje cotidiano (RNF-04) y el desarrollador los aprueba: "Registramos tu abono de $ X a <Nombre>.", "Todavía le debes $ X.", "Ya no le debes nada a <Nombre>.", "Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor.", "Esta deuda ya está pagada: no necesita más abonos.", "Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta. Salda o elimina primero la otra.", y el diálogo de eliminar un abono: "Se quitará el abono de $ X (fecha) y su movimiento. El saldo de la deuda volverá a subir. Esta acción no se puede deshacer." (la frase "El saldo de la deuda volverá a subir." es nueva respecto del diálogo de préstamos; no calcula nada: avisa el efecto). `ABONO_EXCEDE_SALDO` no lleva una cifra (por ejemplo "Abona como máximo $ X") ni dice "igual o menor al saldo": el saldo que se ve está redondeado y el backend acepta abonos hasta medio peso por encima del saldo exacto (y, hoy, rechaza el que lo deja en −0,5 exacto), así que la cifra o la igualdad podrían ser falsas (D14). La app usa su propio texto para cada `code` y no copia el `action` del backend (regla 3 de `errores.md`).

> Decisión propuesta: **D11 — Historial y una sola carga.** (a) **Recomendada:** cada fila igual a las de préstamos (descripción, fecha en letras, monto a la derecha y "Eliminar"), con "Hoy"/"Ayer" donde aplique; sin abonos, el texto "Todavía no has registrado abonos."; el detalle pide deuda y abonos a la vez y, si cualquiera falla, un solo aviso con "Reintentar" (como el detalle de la tarjeta, CA-RF32-F33) que al tocarse **vuelve a pedir las dos**, para no mezclar un resumen de un momento con un historial de otro. Diferencia con el Figma: el frame pone "Abono" de título y "15 sep · Pago de deuda" de subtítulo; aquí el título es la nota ("Abono a deuda" si no escribió ninguna). (b) "Reintentar" pide solo lo que falló (una llamada menos, con el riesgo de mezclar momentos). (c) Que el historial falle aparte, dejando visible el resumen (más estados). (d) Sin sección cuando no hay abonos.

> Decisión propuesta: **D12 — Cómo se actualiza el detalle tras abonar o eliminar (y sus bordes).** (a) **Recomendada:** volver a pedir `listarDeudas` y `listarAbonos` al cerrar la confirmación del abono, al responder la eliminación de un abono y al cerrar la hoja tras `DEUDA_SALDADA` o `DEUDA_NO_ENCONTRADA` (como el detalle de la tarjeta tras un pago, CA-RF32-F17): una sola fuente de verdad que refleja lo de otros dispositivos (RNF-12) y la reapertura de una deuda. Reglas que van con ella: mientras llegan se siguen viendo las cifras anteriores (sin indicador); si la nueva consulta falla, el aviso de siempre con "Reintentar" (el abono ya está guardado o eliminado); si hay dos consultas en vuelo manda la última (CA-RF38-F17); `ABONO_EXCEDE_SALDO` y los demás fallos no vuelven a pedir nada; el 404 al eliminar un abono cierra el diálogo sin aviso; "Volver" no cierra la hoja mientras el guardado está en vuelo; y eliminar un préstamo también vuelve a pedir las dos (CA-RF34-F31, opción B aprobada el 2026-12-06: aunque con abonos el backend no deja eliminar préstamos, un abono de otro dispositivo no debe quedar viejo y el resumen y el historial salen del mismo momento; en el único préstamo la deuda ya no existe y se regresa a la lista). (b) Usar solo la `deuda` del `201` y agregar el abono a la lista en memoria: ahorra dos llamadas, pero la `deuda` del `201` no trae `prestamos` y no cubre el caso de eliminar un abono. (c) Dejar cerrar la hoja con el guardado en vuelo y volver a pedir el detalle igual al responder: más estados a cuidar.

> Decisión propuesta: **D13 — Eliminar un préstamo de una deuda con abonos.** (a) **Recomendada:** texto propio, "Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos. Elimina primero sus abonos.", que incluye el consejo del `action` sin copiarlo (la app decide por `code`; el texto del `action` puede cambiar sin aviso). (b) Mostrar el `action` tal cual cuando llega: es literal lo pedido, pero depende de un texto del servidor. El texto anterior ("Este préstamo ya tiene abonos…") quedaba corto: ya no es solo el único préstamo.

> Decisión propuesta: **D14 — La frontera de ",5" con pesos enteros.** **Hallazgo real:** el saldo puede terminar exactamente en ",5" (por ejemplo, un préstamo de 100 con 1,5 % mensual: saldo 101,5, que se ve "$ 102"). Con el backend actual, un abono entero de 102 dejaría el saldo en −0,5 y se rechaza (`ABONO_EXCEDE_SALDO`, regla `≤ −0,5`); uno de 101 lo deja en 0,5, que sigue activa y se ve "$ 1" (0,5 sube a 1 al redondear), y uno de 1 vuelve a quedar en −0,5. Con pesos enteros esa deuda no se puede terminar de pagar. Es una frontera rara (montos pequeños con interés), pero real. (A) **Recomendada:** lo corrige el backend: rechazar solo el abono que deja el saldo en menos de −0,5 y saldar con saldo menor a 0,5 (así un saldo de 101,5 se paga con 102, que queda en −0,5 y salda). El arquitecto lo avisa al backend (6.2.4 ya toca esa frontera) y **estos criterios no cambian**; el límite queda como nota, sin prueba. (B) Aceptar decimales en el campo del monto: cambia el campo compartido de toda la app y muestra cifras distintas de lo escrito (el usuario escribe 101,50 y el resto de la app habla en pesos enteros). El campo sigue siendo el de siempre (pesos enteros) en los criterios.

> Decisión propuesta: **D15 — Lo que el Figma trae y no se incluye.** (a) **Recomendada:** no agregar la línea "Sin cuotas fijas: abonas cuando puedes…" del pie de la lista (el texto llegó incompleto y no se inventa; si el desarrollador da el texto completo, se suma en este paquete); no tocar Movimientos (el abono ya se ve como "Abono a una deuda · Efectivo", de solo lectura, CA-RF32-F41; su título es la nota, "Abono a deuda" por defecto, y `GET /transacciones` no trae `deudaId`, así que no se puede ir de ahí a la deuda). (b) Incluir el pie: hace falta el texto completo del frame.

> Decisión propuesta: **D16 — Clave de idempotencia tras un rechazo definitivo** (agregada el 2026-12-06 por recomendación del reviewer, aprobada por el desarrollador). (a) **Recomendada y aprobada:** si el servidor rechazó el abono con `ABONO_EXCEDE_SALDO`, `DEUDA_SALDADA` o un `400`, el siguiente intento lleva una clave nueva (CA-RF37-F26); tras sin conexión, `500` o `IDEMPOTENCIA_EN_PROCESO` se conserva la clave (CA-RF37-F19) porque ahí sí puede haberse guardado. (b) Reusar siempre la clave mientras no cambien los datos: más simple, pero el servidor podría repetir el rechazo guardado aunque el saldo haya cambiado entre intentos.
