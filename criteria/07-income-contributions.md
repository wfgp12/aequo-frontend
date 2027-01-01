# Criterios de aceptación — 7. Ingresos recurrentes y aportes (paquete 7.2.3)

Estado: Aprobado (2026-12-18), modo aislado, con las decisiones D1 a D19 del final tomadas todas con la opción recomendada, (a) en D1 a D12 y D14 a D19 y (b) en D13. Además, activar "Activo" en la hoja de edición cuenta como reactivar. Revisado tras la puerta A: se agregaron D18 y D19 y se replantearon D14 y D16.

Cubre RF-44 (ingresos recurrentes: crear, ver, editar, activar, desactivar y eliminar, y generarlos cada mes) y RF-45 (aportes de seguridad social: configurar salud, pensión y ARL, y ver cuánto descuentan) en el frontend. Aceptación de la EDT: el usuario administra sus ingresos recurrentes y sus aportes, y los ingresos recurrentes aparecen solos en Movimientos cuando llega su día.

**Fuera de este paquete:** que ahorro, recomendaciones, reportes y presupuesto usen el ingreso neto (es el 7.3.1: hasta entonces siguen con el ingreso bruto); marcar como recurrente un movimiento ya registrado; distinguir en Movimientos cuáles vienen de un ingreso recurrente (el backend no lo marca); generar por adelantado o cambiar la fecha de un mes ya generado; indicadores del inicio; barra de navegación, menú "Más" y barra lateral de escritorio. Colores, tamaños, áreas de toque de 44 px, contraste, foco, la atenuación del ingreso desactivado y modo claro y oscuro: revisión visual, no se prueban con Jest.

**Fuentes:** RF-44 y RF-45, contratos `coordination/contracts/ingresos-recurrentes.md` (7.2.1, implementado en el PR #100 del backend) y `coordination/contracts/aportes.md` (7.2.2, implementado en el PR #102), `contracts/errores.md`, `contracts/glosario-ingles.md`, Figma sección 09 · Ahorro e ingresos recurrentes (frames móviles "Mis ingresos recurrentes" 47:99 y "Agregar/editar ingreso recurrente" 47:125) y sección 10 (frame móvil "Perfil — Seguridad social" 47:160), y los criterios ya aprobados de la app (`07-budgets.md`, `04-ahorro-meta.md`). Los textos literales de los tres frames móviles los verificó el arquitecto contra el Figma. También el Swagger del backend: `PATCH` dice que cambiar el día no mueve el primer mes y que reactivar recalcula el primer mes con la fecha de hoy, sin quedar nunca antes del que ya tenía.

**Reglas que no cambian:** la app no suma, resta ni calcula montos (RNF-11): muestra lo que llega y solo redondea al peso al mostrar; un valor con decimales que el usuario no toca se envía exactamente como llegó (como D15 de Presupuesto). Los únicos cálculos permitidos son de validación, de fechas y de presentación: que los tres porcentajes no pasen de 100, si hoy es el día de un ingreso y comparar dos valores del servidor tal como llegan para decidir si se muestra una frase (CA-RF45-F24); ninguno es un cálculo de dinero. En las listas gana siempre la última petición: una respuesta tardía de una anterior no pisa a la más reciente. Eliminar siempre pide confirmación. El `401` lo resuelve el cliente HTTP: cierra la sesión, sin aviso propio. Los avisos de error nunca muestran el `message` del servidor (en `VALIDATION_ERROR` es un arreglo, y en inglés en algunos casos). Los textos que no están en el Figma son propuestas y quedan aprobados junto con el criterio. Los tres bloques de estados (cargando, fallo, vacío) siguen el patrón de Presupuesto.

**Interfaz pública propuesta** (los nombres de los adaptadores y las rutas son el contrato con las pruebas; el resto lo decide quien implementa):
- Adaptador nuevo `lib/api/recurring-incomes.ts` (sobre `authenticatedRequest`):
  - tipos `RecurringIncome` (`{ id, categoryId, description, amount, dayOfMonth, paymentMethod, active, createdAt, updatedAt }`) y `RecurringIncomeData` (`{ categoryId, description, amount, dayOfMonth, paymentMethod }`);
  - `listRecurringIncomes()`, `createRecurringIncome(data, key)`, `updateRecurringIncome(id, changes)` (los campos de `RecurringIncomeData` y `active`, todos opcionales), `deleteRecurringIncome(id)` y `generateRecurringIncomes(key)` (devuelve las transacciones creadas en esa llamada).
- Adaptador nuevo `lib/api/contributions.ts`:
  - tipos `ContributionSettings` (`{ active, contributionBase, healthPercentage, pensionPercentage, arlPercentage, updatedAt }`, con `updatedAt` `string | null`) y `ContributionsSummary` (`{ period, active, ownIncome, health, pension, arl, total, deducted, netOwnIncome }`);
  - `getContributionSettings()`, `putContributionSettings(settings)` (siempre los cinco campos de la configuración, sin `updatedAt`) y, si D1 es (a), `getContributionsSummary(month)`.
- Se reutilizan `listCategories('INCOME')`, `PaymentMethod` y el selector de categorías del registro (CA-RF40-F04 de Presupuesto).
- Rutas con sesión: `/recurring-incomes` y `/contributions`.

**Convención de las pruebas:** hoy es el 18 de diciembre de 2026. Las pantallas simulan los adaptadores; el adaptador simula `fetch`. La generación y los avisos de "hoy" se prueban con el reloj simulado.

**Datos de ejemplo:**

Categorías de ingresos (`listCategories('INCOME')`): "Salario" (`systemKey` `SALARY`), "Otros ingresos" (`OTHER_INCOME`) y "Clases" (propia, `systemKey` `null`).

Ingresos recurrentes (`listRecurringIncomes`, en el orden del backend, el más antiguo primero):

| `description` | Categoría | `amount` | `dayOfMonth` | `paymentMethod` | `active` |
|---|---|---|---|---|---|
| Salario | Salario | 3500000 | 30 | `TRANSFER` | `true` |
| Arriendo de local | Otros ingresos | 800000 | 5 | `CASH` | `true` |
| Clases particulares | Clases | 250000 | 18 | `DEBIT` | `false` |

Configuración de aportes (`getContributionSettings`): `active` `true`, `contributionBase` 3000000, `healthPercentage` 4, `pensionPercentage` 4, `arlPercentage` 0,522, `updatedAt` `2026-12-10T15:00:00.000Z`.

Resumen de aportes de `2026-12` (`getContributionsSummary`): `ownIncome` 3500000, `health` 120000, `pension` 120000, `arl` 15660, `total` 255660, `deducted` 255660, `netOwnIncome` 3244340.

---

# RF-44 — Ingresos recurrentes

## RF-44 — Generar los ingresos de cada mes

El servidor no tiene tareas programadas: si la app no pide la generación, el ingreso no aparece. Es segura de repetir (cada mes se crea una sola vez).

### CA-RF44-F01 — Al abrir la app con sesión se pide la generación, una vez

- **Dado** una sesión vigente
- **Cuando** la app se abre (o el usuario inicia sesión y la sesión pasa a estar activa)
- **Entonces** se llama una sola vez a `generateRecurringIncomes(clave)`, sin cuerpo y con una clave UUID nueva, aunque el usuario pase por varias pantallas.
- **Y** el usuario no ve ningún indicador, aviso ni pantalla por esa llamada, y las pantallas se muestran sin esperar la respuesta.
- **Y** sin sesión (login) no se llama.

> Decisión del arquitecto: generación en la apertura.

### CA-RF44-F02 — Si la generación de la apertura falla, se ignora

- **Dado** que la generación de la apertura falla (sin conexión, `400` o `500`)
- **Cuando** termina
- **Entonces** el usuario no ve ningún aviso y la app sigue como si nada.
- **Y** el siguiente regreso a primer plano la vuelve a pedir aunque sea el mismo día (CA-RF44-F03).
- **Y** un `401` no se ignora: cierra la sesión como en cualquier otra llamada.
- **Y** esto vale solo para la generación que nadie espera; la que precede a un cambio del usuario sí avisa si falla (CA-RF44-F07).

### CA-RF44-F03 — Al volver a primer plano en otro día se pide de nuevo

- **Dado** una app abierta, cuya última generación exitosa fue ayer (fecha del dispositivo)
- **Cuando** vuelve a primer plano hoy
- **Entonces** se llama a `generateRecurringIncomes` con una clave UUID nueva, sin aviso.
- **Y** si la última generación exitosa fue hoy, volver a primer plano no la llama.
- **Y** si la última generación falló, volver a primer plano sí la llama, sea el día que sea.
- **Y** la generación que sigue a crear o reactivar un ingreso (CA-RF44-F28 y F35) se hace siempre y no cuenta como "la de hoy": no cambia esta regla.

### CA-RF44-F04 — Nunca dos a la vez: las acciones esperan a la que está en curso

- **Dado** una generación que aún no responde (la de la apertura, la de un regreso a primer plano o la posterior a crear o reactivar)
- **Cuando** ocurre otro motivo para pedirla (otro regreso a primer plano)
- **Entonces** no se envía otra solicitud mientras la primera siga en curso.
- **Y** si el usuario guarda una edición, cambia un interruptor, reactiva o confirma "Eliminar" mientras sigue en curso, su acción **espera** el resultado de esa generación y no envía otra en paralelo: si responde bien, hace el cambio sin una segunda llamada de generación; si falla, ve el aviso de CA-RF44-F07 y no se hace el cambio.
- **Y** mientras espera se ve el mismo indicador de "guardando" de siempre y no se puede tocar de nuevo.
- **Y** hay un solo `POST` de generación por intento: solo un reintento explícito del usuario ("Reintentar", o tocar de nuevo "Guardar ingreso recurrente" o "Eliminar" tras un fallo) envía otro.

### CA-RF44-F05 — Lo que se generó se ve en Movimientos

- **Dado** la pantalla de Movimientos ya abierta y cargada
- **Cuando** una generación responde con una o más transacciones creadas (`items` no vacío), por ejemplo al volver a primer plano
- **Entonces** la lista de Movimientos se vuelve a pedir, con los mismos filtros "Desde" y "Hasta" que tenía y desde la primera página, y muestra lo creado, tal como lo entrega el backend: la app no arma ni inserta movimientos por su cuenta.
- **Y** si la generación responde con `items: []`, la lista no se vuelve a pedir.
- **Y** al abrir Movimientos después de una generación, ve los movimientos creados como cualquier otro ingreso.

> Decisión aprobada: D15 (qué otras pantallas se refrescan y cómo se distinguen los generados).

### CA-RF44-F06 — Antes de editar, desactivar, reactivar o eliminar se genera primero

- **Dado** un ingreso recurrente de la lista
- **Cuando** el usuario guarda un cambio de la hoja de edición, cambia su interruptor (en cualquier sentido), o confirma "Eliminar"
- **Entonces** primero se llama a `generateRecurringIncomes(clave nueva)` (o se espera la que ya está en curso, CA-RF44-F04) y, solo si responde bien, se hace el cambio (`updateRecurringIncome` o `deleteRecurringIncome`), en ese orden.
- **Y** crear un ingreso nuevo no hace generación previa (crear no genera nada por sí solo); la que sigue a crear o reactivar es otra (D18, CA-RF44-F28).
- **Y** si la hoja de edición no cambió nada y "Guardar" cierra sin enviar (CA-RF44-F34), tampoco se llama a la generación.
- **Y** si el usuario cancela un aviso antes de guardar ("Volver" en CA-RF44-F29 o F35) no se llama a nada.

### CA-RF44-F07 — Si la generación previa falla, el cambio no se hace

- **Dado** que la generación previa falla
- **Cuando** el usuario intentaba guardar, cambiar el interruptor o eliminar
- **Entonces** no se llama a `updateRecurringIncome` ni a `deleteRecurringIncome`, y ve el aviso (sin conexión: "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo."; otro fallo: "No pudimos actualizar tus ingresos recurrentes. Inténtalo de nuevo en unos minutos.").
- **Y** la hoja o el diálogo sigue abierto con lo escrito, y volver a tocar "Guardar ingreso recurrente" o "Eliminar" lo reintenta: vuelve a generar (con una clave nueva) y, si responde bien, hace el cambio.
- **Y** en la lista, el interruptor vuelve a su estado anterior y el aviso trae "Reintentar", que vuelve a generar (con una clave nueva) y, si responde bien, hace el cambio.
- **Y** solo el fallo de la generación previa ofrece "Reintentar" en la lista; si falla el cambio mismo (`PATCH`), el interruptor vuelve a su estado y ve el aviso de CA-RF44-F22 sin "Reintentar" (puede volver a tocar el interruptor).

> Decisión aprobada: D5 (el interruptor de la lista).

> Reemplazado en parte por CA-RF06-232 y 236 (criteria/26-save-feedback.md): el texto sale en la ventana de fallo y la confirmación de borrar se cierra.

---

## RF-44 — Entrar a la lista y sus estados

### CA-RF44-F08 — Desde el inicio se llega a "Ingresos recurrentes"

- **Dado** una sesión vigente en la vista de inicio
- **Cuando** el usuario toca "Ingresos recurrentes"
- **Entonces** va a `/recurring-incomes`. "Registrar ingreso" y "Registrar egreso" no cambian.

> Decisión aprobada: D2.

### CA-RF44-F09 — La pantalla solo con sesión

- **Dado** la navegación de la app
- **Cuando** no hay sesión
- **Entonces** `/recurring-incomes` no está disponible; con sesión activa, sí.

### CA-RF44-F10 — Título, "Volver" y qué son

- **Dado** la lista cargada
- **Cuando** el usuario la ve
- **Entonces** ve "Ingresos recurrentes", "Volver" y la nota "Qué son" con "Se agregan automáticamente cada mes hasta que los desactives.".

### CA-RF44-F11 — Al abrir pide la lista, sin tocar nada

- **Dado** una sesión vigente
- **Cuando** abre la pantalla
- **Entonces** se llama una sola vez a `listRecurringIncomes()` y a nada que cree, cambie o elimine (la generación ya la hizo la app al abrirse: CA-RF44-F01).

### CA-RF44-F12 — Carga (incluye el arranque en frío)

- **Dado** que el backend aún no responde (RNF-02)
- **Cuando** abre la pantalla
- **Entonces** ve el título y el indicador "Cargando tus ingresos recurrentes"; no ve filas, ni el aviso de vacío, ni "+ Agregar ingreso recurrente".

### CA-RF44-F13 — Fallo al cargar

- **Dado** que `listRecurringIncomes` falla
- **Cuando** termina
- **Entonces** ve, sin filas ni "+ Agregar ingreso recurrente", un aviso con "Reintentar" que vuelve a pedir la lista:

| Fallo | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `400`, `500` | "No pudimos cargar tus ingresos recurrentes. Inténtalo de nuevo en unos minutos." |

- **Y** nunca ve el `message` del servidor. Con un `401` la sesión se cierra, sin aviso propio.

### CA-RF44-F14 — Sin ingresos recurrentes

- **Dado** que la lista llega vacía
- **Cuando** termina de cargar
- **Entonces** ve "Todavía no tienes ingresos recurrentes. Agrega tu salario u otro ingreso que llegue cada mes." y "+ Agregar ingreso recurrente".

### CA-RF44-F15 — Una tarjeta por ingreso

- **Dado** los datos de ejemplo
- **Cuando** ve la lista
- **Entonces** ve, en el orden del backend, "Salario" "Transferencia · día 30 de cada mes" "$ 3.500.000"; "Arriendo de local" "Efectivo · día 5 de cada mes" "$ 800.000"; "Clases particulares" "Tarjeta débito · día 18 de cada mes" "$ 250.000"; y al final "+ Agregar ingreso recurrente".
- **Y** cada ingreso tiene su interruptor, activado en "Salario" y "Arriendo de local" y desactivado en "Clases particulares".

> Decisión aprobada: D4 (qué muestra la tarjeta; el Figma dice "Transferencia · cada mes").

### CA-RF44-F16 — Montos redondeados al peso

- **Dado** un ingreso con `amount` 3500000,6 y otro con 800000,4
- **Cuando** ve la lista
- **Entonces** ve "$ 3.500.001" y "$ 800.000": solo se redondea al mostrar, sin decimales, y la app no suma ni calcula un total de la lista.

### CA-RF44-F17 — Un ingreso desactivado se dice con palabras

- **Dado** "Clases particulares" con `active` `false`
- **Cuando** ve su tarjeta
- **Entonces** dice "Desactivado" (no basta atenuarla: el color no es la única señal) y las activas no lo dicen.

### CA-RF44-F18 — Lectura en voz alta de la lista

- **Dado** la lista cargada
- **Cuando** un lector de pantalla recorre una tarjeta
- **Entonces** la tarjeta se anuncia como un botón con una frase completa ("Salario, Transferencia · día 30 de cada mes, $ 3.500.000"; "Clases particulares, Tarjeta débito · día 18 de cada mes, $ 250.000, Desactivado").
- **Y** cada interruptor se anuncia como interruptor (`switch`) con el nombre del ingreso y su estado (activado o desactivado). Es un elemento hermano de la tarjeta, no está dentro de ella, para que el lector de pantalla los anuncie por separado y tocar uno no active el otro.

### CA-RF44-F19 — Al volver a la lista se actualiza

- **Dado** la lista cargada
- **Cuando** el usuario regresa a ella desde otra pantalla
- **Entonces** se vuelve a pedir `listRecurringIncomes()` y, mientras llega, las filas anteriores siguen visibles y no aparece el indicador de carga.
- **Y** si esa nueva consulta falla, ve el aviso de carga de CA-RF44-F13 con "Reintentar", no las filas anteriores.
- **Y** si una respuesta de una petición anterior llega después de la más reciente, no la pisa: gana siempre la última petición.

---

## RF-44 — Activar y desactivar desde la lista

### CA-RF44-F20 — El interruptor cambia solo `active`

- **Dado** la lista de ejemplo
- **Cuando** toca el interruptor de "Salario" (activo)
- **Entonces** se genera primero (CA-RF44-F06) y luego se llama a `updateRecurringIncome(id, { active: false })`, sin ningún otro campo y sin tocar la fila abierta.
- **Y** al responder bien, la lista se vuelve a pedir (la respuesta de una petición anterior nunca pisa a la última) y "Salario" dice "Desactivado" con su interruptor desactivado.
- **Y** al tocar el interruptor de "Clases particulares" (desactivado) se genera primero y se llama con `{ active: true }`; al responder bien, se llama una vez más a `generateRecurringIncomes(clave nueva)` (D18, CA-RF44-F35) y, si esa falla, no se ve ningún error.
- **Y** al desactivar no hay generación posterior ni diálogo de confirmación: desactivar no borra nada.
- **Y** si hoy es el día efectivo de "Clases particulares" (día 18, hoy 18 de diciembre), antes de reactivarla ve el aviso de CA-RF44-F35.

> Decisión aprobada: D5 (directo o abrir el formulario), D16 (el aviso al reactivar) y D18 (la generación posterior).

### CA-RF44-F21 — Mientras cambia, el interruptor no se vuelve a tocar

- **Dado** que el backend aún no responde
- **Cuando** toca el mismo interruptor dos veces
- **Entonces** hay una sola solicitud de cambio, se ve un indicador y ese interruptor queda deshabilitado hasta que responde. Los demás interruptores y filas siguen disponibles.
- **Y** si una respuesta tardía de una petición anterior de la lista llega después, no pisa a la más reciente.

### CA-RF44-F22 — Errores al cambiar el interruptor

- **Dado** que el cambio falla
- **Cuando** responde
- **Entonces** el interruptor vuelve al estado que tenía y ve:

| Respuesta | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `404` `RECURRING_INCOME_NOT_FOUND` | "Este ingreso recurrente ya no existe." y la lista se vuelve a pedir |
| `400`, `500` | "No pudimos cambiar el ingreso recurrente. Inténtalo de nuevo en unos minutos." |

- **Y** este aviso no trae "Reintentar" (solo lo trae el de la generación previa, CA-RF44-F07): el usuario vuelve a tocar el interruptor.
- **Y** la lista que se vuelve a pedir con `404` sigue la regla de que gana la última petición.

> Reemplazado en parte por CA-RF06-236 y 244 (criteria/26-save-feedback.md): el texto sale en la ventana de fallo y sin conexión trae «Reintentar».

---

## RF-44 — Agregar uno

### CA-RF44-F23 — La hoja para agregar

- **Dado** la lista
- **Cuando** toca "+ Agregar ingreso recurrente"
- **Entonces** ve la hoja "Ingreso recurrente" con "Descripción" (ayuda "Ej: Salario", máximo 100 caracteres), "Monto" ("$ 0"), "Categoría" ("Elegir categoría"), "Método de pago" ("Elegir método"), "Día del mes en que llega" (ayuda "Ej: 30" y debajo "Si el mes tiene menos días, se agrega el último día del mes."), la nota "Cómo funciona" con "Este ingreso se agrega automáticamente cada mes, en la fecha indicada, hasta que lo desactives.", "Guardar ingreso recurrente" y "Volver".
- **Y** no ve "Eliminar ingreso recurrente" y los campos están vacíos.
- **Y** no ve el interruptor "Activo" (el ingreso nuevo queda activo).

> Decisión aprobada: D3 (método por defecto) y D9 (el interruptor "Activo" al agregar).

### CA-RF44-F24 — Elegir la categoría

- **Dado** la hoja
- **Cuando** toca "Categoría"
- **Entonces** ve el mismo selector de categorías del registro de un ingreso (se reutiliza: "Buscar categoría", las categorías de ingresos y "Agregar categoría") y, al tocar una, vuelve a la hoja con su nombre, sin perder lo escrito.
- **Y** se pidió `listCategories('INCOME')`: no se ofrece ninguna categoría de egresos.
- **Y** si crea una categoría nueva desde ahí, vuelve a la hoja con ella elegida.

> Decisión aprobada: D7.

### CA-RF44-F25 — Elegir el método de pago

- **Dado** la hoja
- **Cuando** toca "Método de pago"
- **Entonces** ve "Efectivo", "Tarjeta débito" y "Transferencia", sin "Tarjeta de crédito", y al tocar una vuelve a la hoja con su nombre, sin perder lo escrito.

> Decisión aprobada: D3.

### CA-RF44-F26 — Los campos de monto y de día solo aceptan lo válido

- **Dado** la hoja
- **Cuando** el usuario escribe "3500000" (o "3.500.000", o "abc3500000") en "Monto"
- **Entonces** el campo muestra "$ 3.500.000": solo dígitos, con puntos de miles y tope de 12 dígitos, como el valor del registro.
- **Y** en "Día del mes en que llega" solo caben dígitos y como máximo dos ("30"; escribir "301" deja "30"; las letras no se escriben).
- **Y** "Descripción" no admite más de 100 caracteres.

### CA-RF44-F27 — Validar antes de guardar

- **Dado** la hoja
- **Cuando** toca "Guardar ingreso recurrente" con algún campo mal
- **Entonces** ve, en este orden de prioridad, un solo aviso y no se llama al backend:

| Falta o está mal | Aviso |
|---|---|
| descripción vacía o solo espacios | "Escribe una descripción." |
| monto vacío o en cero | "Escribe un valor mayor que cero." |
| sin categoría | "Elige una categoría." |
| sin método de pago | "Elige cómo te pagan." |
| día vacío | "Escribe el día del mes en que llega." |
| día 0 o mayor que 31 | "El día debe estar entre 1 y 31." |

- **Y** el aviso se anuncia como alerta y desaparece al corregir el campo.
- **Y** con el día 1 y el día 31 sí se envía (los extremos válidos del contrato).

### CA-RF44-F28 — Guardar uno nuevo

- **Dado** la hoja con " Salario ", "Salario", 3500000, "Transferencia" y día 30, abierta un día en que no es el 30
- **Cuando** toca "Guardar ingreso recurrente"
- **Entonces** se llama a `createRecurringIncome({ categoryId, description: 'Salario', amount: 3500000, dayOfMonth: 30, paymentMethod: 'TRANSFER' }, clave UUID)`, sin `active`, y con una sola llamada.
- **Y** antes de guardar no se llama a la generación (crear no genera nada por sí solo).
- **Y** al responder bien, la hoja se cierra, la lista se vuelve a pedir (la respuesta de una petición anterior nunca pisa a la última) y se llama una vez a `generateRecurringIncomes(clave nueva)`, para que el ingreso aparezca ya si su día es hoy. Esa llamada se hace aunque ya hubiera una generación exitosa hoy (CA-RF44-F03) y, si falla, no se muestra ningún error: queda para la siguiente apertura o primer plano.
- **Y** el cuerpo trae `description` sin espacios al principio ni al final.

> Decisión aprobada: D18.

### CA-RF44-F29 — Avisar si hoy es su día, antes de crear

- **Dado** que hoy es 18 de diciembre de 2026 y la hoja nueva tiene día 18
- **Cuando** toca "Guardar ingreso recurrente"
- **Entonces** ve el diálogo "Hoy es el día de este ingreso" con "Este mes se va a agregar ahora. Si ya lo registraste a mano, quedaría dos veces.", con "Volver" y "Guardar igual".
- **Y** no se llama al backend hasta tocar "Guardar igual" (entonces se guarda como en CA-RF44-F28); "Volver" cierra el diálogo y deja la hoja con lo escrito.
- **Y** con un día distinto de hoy (o ya pasado: 17) no aparece el diálogo.
- **Y** en un mes más corto que el día, el último día del mes cuenta como el día del ingreso: hoy 28 de febrero de 2027 con día 31 (o 29 o 30) sí avisa; hoy 27 de febrero, no. En un año bisiesto, hoy 29 de febrero de 2028 con día 30 (o 29 o 31) sí avisa y hoy 28 de febrero de 2028 con día 31, no.
- **Y** el aviso se calcula solo con la fecha del dispositivo, sin pedir nada al backend.
- **Y** solo se avisa al crear y al reactivar (CA-RF44-F35); editar no avisa.

> Decisión aprobada: D14 y D18 (con D18 en (b) el texto cambia a uno que no promete cuándo se agrega).

### CA-RF44-F30 — Guardando, doble toque y reintento

- **Dado** que el backend aún no responde
- **Cuando** toca "Guardar ingreso recurrente" dos veces
- **Entonces** hay una sola solicitud, con indicador y el botón deshabilitado.
- **Y** mientras guarda no se puede salir de la hoja (ni con "Volver" ni con el gesto "atrás").
- **Y** tras un fallo, reintentar sin cambiar nada envía **la misma clave**; si cambió algo, o el fallo fue `IDEMPOTENCY_KEY_REUSED`, una nueva.
- **Y** si cierra la hoja después de un guardado fallido, la lista se vuelve a pedir.

### CA-RF44-F31 — Errores al guardar (nuevo o editando)

- **Dado** la hoja
- **Cuando** el guardado falla
- **Entonces** sigue abierta con lo escrito y ve:

| Respuesta | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `409` `IDEMPOTENCY_IN_PROGRESS` | "Tu ingreso recurrente todavía se está guardando. Espera unos segundos e inténtalo de nuevo." |
| `404` `CATEGORY_NOT_FOUND` | "Esta categoría ya no existe. Elige otra.", la categoría queda sin elegir y se vuelve a pedir la lista de categorías |
| `404` `RECURRING_INCOME_NOT_FOUND` | "Este ingreso recurrente ya no existe." y la lista se vuelve a pedir |
| `400` `VALIDATION_ERROR`, `422`, `500` | "No pudimos guardar tu ingreso recurrente. Revisa los datos e inténtalo de nuevo." |

- **Y** tras `CATEGORY_NOT_FOUND`, reintentar no repite el mismo error: con la categoría sin elegir, "Guardar ingreso recurrente" muestra "Elige una categoría." y no llama al backend hasta que elija otra (la lista de categorías ya vuelta a pedir ya no trae la borrada).
- **Y** con `RECURRING_INCOME_NOT_FOUND` la única acción de la hoja es volver a la lista ("Volver"): no se puede guardar ni eliminar.
- **Y** nunca ve el `message` del servidor, aunque venga como arreglo de textos.

---

## RF-44 — Editar y eliminar

### CA-RF44-F32 — Tocar una tarjeta abre la hoja con sus datos

- **Dado** la lista de ejemplo
- **Cuando** toca "Salario" (la tarjeta, no el interruptor)
- **Entonces** ve la hoja "Ingreso recurrente" con "Descripción" "Salario", "Monto" "$ 3.500.000", "Categoría" "Salario", "Método de pago" "Transferencia", "Día del mes en que llega" "30", el interruptor "Activo" activado, "Guardar ingreso recurrente", "Volver" y "Eliminar ingreso recurrente".
- **Y** con "Clases particulares" el interruptor "Activo" está desactivado.
- **Y** "Categoría" muestra el nombre que corresponde a su `categoryId` según `listCategories('INCOME')`, traducido por `systemKey` si es general; mientras esa lista no responde dice "Cargando categoría".
- **Y** si `listCategories('INCOME')` falla, o el `categoryId` del ingreso no aparece en la lista, "Categoría" dice "Categoría actual" (en inglés "Current category"): sigue siendo una fila que se puede tocar para elegir otra, la categoría original cuenta como elegida, "Guardar ingreso recurrente" no pide elegir una y, si el usuario no la toca, no se envía `categoryId`.
- **Y** el fallo de esa lista no se avisa con un mensaje propio ni bloquea la hoja; al tocar "Categoría" el selector hace su propia consulta con su propio aviso y "Reintentar".

### CA-RF44-F33 — Editar envía solo lo que cambió

- **Dado** la hoja de "Salario"
- **Cuando** cambia el monto a 4000000 y toca "Guardar ingreso recurrente"
- **Entonces** se genera primero (CA-RF44-F06) y se llama a `updateRecurringIncome(id, { amount: 4000000 })`, sin los demás campos; la hoja se cierra y la lista se vuelve a pedir (la respuesta de una petición anterior nunca pisa a la última).
- **Y** si cambia varios campos, se envían solo esos (por ejemplo `{ dayOfMonth: 28, paymentMethod: 'CASH' }`).
- **Y** si solo cambia el interruptor "Activo" de la hoja, se envía `{ active: false }` y nada más; si lo cambia a activado, vale lo de CA-RF44-F35 (aviso si hoy es su día y generación posterior).
- **Y** si el monto trae decimales (3500000,55) y el usuario no lo toca mientras cambia otra cosa, no se envía el monto; si lo toca, se envía el nuevo.
- **Y** la descripción se compara y se envía ya sin espacios sobrantes.

### CA-RF44-F34 — Sin cambios, "Guardar" no llama al backend

- **Dado** la hoja de un ingreso sin ningún cambio (o con el monto con decimales sin tocar)
- **Cuando** toca "Guardar ingreso recurrente"
- **Entonces** la hoja se cierra sin llamar a ningún adaptador, ni siquiera a la generación.

### CA-RF44-F35 — Reactivar avisa si hoy es su día; editar no avisa

El backend no mueve el primer mes al cambiar el día (`PATCH`), y al reactivar lo recalcula con la fecha de hoy sin que quede antes del que ya tenía. Por eso el cliente solo puede saber con certeza algo al crear y al reactivar.

- **Dado** que hoy es 18 de diciembre de 2026 y "Clases particulares" (desactivada, día 18)
- **Cuando** la reactiva, con su interruptor de la lista o con "Activo" en su hoja y "Guardar ingreso recurrente"
- **Entonces** antes de enviar nada ve el diálogo "Hoy es el día de este ingreso" con "Si hoy es el día de llegada y este mes aún no se había agregado, se agregará ahora; si ya lo registraste a mano, quedaría dos veces.", con "Volver" y "Guardar igual".
- **Y** no se llama al backend (ni a la generación) hasta tocar "Guardar igual"; "Volver" cierra el diálogo, el interruptor de la lista sigue desactivado y la hoja conserva lo escrito.
- **Y** con "Guardar igual" se genera primero, se llama a `updateRecurringIncome` con `{ active: true }` (más lo que haya cambiado en la hoja) y, al responder bien, se llama una vez más a `generateRecurringIncomes(clave nueva)` (D18); si esa última falla, no se muestra ningún error.
- **Y** la condición usa el día que va a quedar guardado: si en la misma hoja cambia el día a uno que hoy es el efectivo y lo activa, avisa; si lo cambia y ya estaba activo, no.
- **Y** reactivar un ingreso cuyo día efectivo no es hoy no avisa, pero igualmente genera antes y después.
- **Y** editar **no** avisa nunca: con "Arriendo de local" (activo, día 5), cambiar el día a 18, o cambiar solo el monto, se guarda sin diálogo.

> Decisión aprobada: D14 (el aviso se limita a crear y reactivar), D16 (el texto al reactivar) y D18 (la generación posterior).

### CA-RF44-F36 — Si la categoría se borró

- **Dado** que la categoría de un ingreso recurrente se borró y el backend lo pasó a "Otros ingresos"
- **Cuando** ve la lista y abre su hoja
- **Entonces** la hoja muestra "Otros ingresos" como categoría, tal como la entrega el backend, y no hay ningún aviso especial.
- **Y** si en una hoja que ya estaba abierta elige una categoría que alguien borró, ve "Esta categoría ya no existe. Elige otra." (CA-RF44-F31).

> Decisión aprobada: D8.

### CA-RF44-F37 — "Volver" descarta lo escrito sin guardar

- **Dado** la hoja con cambios escritos y sin guardar
- **Cuando** toca "Volver" (o el gesto "atrás")
- **Entonces** la hoja se cierra, sin llamar al backend y sin pedir confirmación; al abrirla de nuevo trae los datos del ingreso, sin lo descartado.

> Decisión aprobada: D11 (descartar sin preguntar, como CA-RF24-F15 de Tarjetas, o preguntar).

### CA-RF44-F38 — Eliminar pide confirmación

- **Dado** la hoja de "Salario"
- **Cuando** toca "Eliminar ingreso recurrente"
- **Entonces** ve "¿Eliminar este ingreso recurrente?" y "Se dejará de agregar cada mes. Los ingresos que ya se agregaron se quedan en Movimientos.", con "Cancelar" y "Eliminar"; "Cancelar" no llama al backend.

> Decisión aprobada: D6.

### CA-RF44-F39 — Confirmar: se genera, se elimina, se actualiza

- **Dado** el diálogo
- **Cuando** toca "Eliminar" (aunque lo toque dos veces)
- **Entonces** se llama a la generación (CA-RF44-F06) y, si responde bien, una sola vez a `deleteRecurringIncome(id)`; se cierran el diálogo y la hoja y la lista se vuelve a pedir.
- **Y** mientras elimina se ve un indicador, "Cancelar" y "Eliminar" quedan deshabilitados y no se puede salir del diálogo ni de la hoja.
- **Y** la lista que se vuelve a pedir sigue la regla de que gana la última petición.

### CA-RF44-F40 — Errores al eliminar

- **Dado** el diálogo
- **Cuando** el borrado falla
- **Entonces** ve:

| Respuesta | Qué ve |
|---|---|
| `404` `RECURRING_INCOME_NOT_FOUND` | se da por eliminado: se cierra sin aviso y la lista se actualiza |
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `400`, `500` | "No pudimos eliminar el ingreso recurrente. Inténtalo de nuevo en unos minutos." |

- **Y** con los dos últimos el diálogo sigue abierto, con "Eliminar" disponible para reintentar. Si falla la generación previa, ve el aviso de CA-RF44-F07 y tampoco se llama a `deleteRecurringIncome`.

> Reemplazado en parte por CA-RF06-232 y 236 (criteria/26-save-feedback.md): el texto sale en la ventana de fallo y la confirmación de borrar se cierra.

---

## RF-44 — Idioma y escritorio

### CA-RF44-F41 — En inglés

- **Dado** un dispositivo en inglés
- **Cuando** usa Ingresos recurrentes
- **Entonces** todos los textos salen en inglés, las categorías generales se traducen por `systemKey` y las propias se ven como llegan:

| Español | Inglés |
|---|---|
| Ingresos recurrentes | Recurring income |
| Qué son / Se agregan automáticamente cada mes hasta que los desactives. | What they are / They are added automatically every month until you turn them off. |
| + Agregar ingreso recurrente | + Add recurring income |
| Transferencia · día 30 de cada mes | Bank transfer · day 30 of each month |
| Desactivado | Turned off |
| Ingreso recurrente / Descripción / Día del mes en que llega | Recurring income / Description / Day of the month it arrives |
| Cómo funciona | How it works |
| Guardar ingreso recurrente / Eliminar ingreso recurrente | Save recurring income / Delete recurring income |
| Hoy es el día de este ingreso / Guardar igual | Today is this income's day / Save anyway |
| Cargando tus ingresos recurrentes | Loading your recurring income |
| Categoría actual / Cargando categoría | Current category / Loading category |
| Elegir categoría / Elegir método | Choose category / Choose method |
| Ej: Salario / Ej: 30 | E.g. Salary / E.g. 30 |
| Volver | Back |

- **Y** los demás textos tienen su versión en inglés en el diccionario, sin ninguno en español en la pantalla; los montos siguen el formato del idioma.

### CA-RF44-F42 — Una sola columna en cualquier ancho

- **Dado** un ancho de 1280 px
- **Cuando** ve Ingresos recurrentes
- **Entonces** ve la misma columna centrada que en el teléfono, sin barra lateral ni panel lateral (revisión visual; el Figma de escritorio tiene dos columnas y llegan con la barra lateral).

---

## RF-44 — Adaptador

### CA-RF44-F43 — Lecturas y generación

- **Dado** una sesión vigente
- **Cuando** se llama a `listRecurringIncomes()` y `generateRecurringIncomes(clave)`
- **Entonces** hacen `GET /recurring-incomes` y `POST /recurring-incomes/generation` con el JWT; la primera entrega el contenido de `items` sin redondear, la segunda lleva `Idempotency-Key` con la clave recibida, no lleva cuerpo y entrega los `items` (las transacciones creadas).
- **Y** ambas llevan `X-Time-Zone` con la zona del dispositivo.

### CA-RF44-F44 — Crear y editar

- **Dado** una sesión vigente
- **Cuando** se llama a `createRecurringIncome(datos, clave)` y `updateRecurringIncome(id, cambios)`
- **Entonces** hacen `POST /recurring-incomes` con exactamente `datos` como cuerpo, `Idempotency-Key` con la clave y `X-Time-Zone`; y `PATCH /recurring-incomes/:id` con exactamente `cambios` como cuerpo y `X-Time-Zone`, sin `Idempotency-Key`.
- **Y** el valor con decimales se envía tal cual (3500000.55 llega como 3500000.55).

### CA-RF44-F45 — Eliminar y errores

- **Dado** una sesión vigente
- **Cuando** se llama a `deleteRecurringIncome(id)`
- **Entonces** hace `DELETE /recurring-incomes/:id` sin cuerpo y termina bien con `204`.
- **Y** en todas las funciones, un error llega como `ApiError` con su estado y `code` (incluidos `CATEGORY_NOT_FOUND`, `RECURRING_INCOME_NOT_FOUND`, `IDEMPOTENCY_IN_PROGRESS` e `IDEMPOTENCY_KEY_REUSED`), y sin conexión (o una respuesta que no es JSON, como un `502` del hosting) como `NetworkError`.

---

# RF-45 — Aportes de seguridad social

## RF-45 — Entrar y los estados

### CA-RF45-F01 — Desde el inicio se llega a "Seguridad social"

- **Dado** una sesión vigente en la vista de inicio
- **Cuando** el usuario toca "Seguridad social"
- **Entonces** va a `/contributions`. "Registrar ingreso" y "Registrar egreso" no cambian.

> Decisión aprobada: D2 (el Figma la dibuja dentro de Perfil).

### CA-RF45-F02 — La pantalla solo con sesión

- **Dado** la navegación de la app
- **Cuando** no hay sesión
- **Entonces** `/contributions` no está disponible; con sesión activa, sí.

### CA-RF45-F03 — Título, "Volver" y qué es

- **Dado** la pantalla cargada
- **Cuando** el usuario la ve
- **Entonces** ve "Seguridad social", "Volver" y la frase "Configura tus descuentos de ley para ver tu ingreso neto.".

> Decisión aprobada: D10 (el Figma dice "ingreso disponible real").

### CA-RF45-F04 — Al abrir pide la configuración, sin guardar nada

- **Dado** una sesión vigente
- **Cuando** abre la pantalla
- **Entonces** se llama una sola vez a `getContributionSettings()` y, si D1 es (a), a `getContributionsSummary('2026-12')`; no se llama a `putContributionSettings`.

### CA-RF45-F05 — Carga (incluye el arranque en frío)

- **Dado** que el backend aún no responde (RNF-02)
- **Cuando** abre la pantalla
- **Entonces** ve el título y el indicador "Cargando tu configuración"; no ve los campos, ni "Guardar configuración".

### CA-RF45-F06 — Fallo al cargar la configuración

- **Dado** que `getContributionSettings` falla
- **Cuando** termina
- **Entonces** ve, sin los campos ni "Guardar configuración", un aviso con "Reintentar" que vuelve a pedir la configuración:

| Fallo | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `400`, `500` | "No pudimos cargar tu configuración. Inténtalo de nuevo en unos minutos." |

- **Y** nunca ve el `message` del servidor. Con un `401` la sesión se cierra, sin aviso propio.

La regla de cómo se ven los cinco campos es una sola: si la configuración **nunca se guardó** (`updatedAt` `null`), los cuatro campos de número salen vacíos y muestran su ayuda; si **ya se guardó** (`updatedAt` con fecha), cada campo muestra su valor, también cuando es 0, con el mismo trato para los cuatro. El interruptor siempre refleja `active`.

### CA-RF45-F07 — Nunca se configuró

- **Dado** que el backend responde `active` `false`, todo en 0 y `updatedAt` `null`
- **Cuando** termina de cargar
- **Entonces** ve el interruptor "Descontar automáticamente" desactivado, "% Salud", "% Pensión", "% ARL" y "Base de cotización mensual" vacíos, mostrando solo su ayuda ("Ej: 0,522" en el de ARL y "0" en los otros dos porcentajes; "$ 0" en la base), y "Guardar configuración".
- **Y** los campos no tienen ningún valor escrito: lo que se ve es la ayuda, no un 0 guardado.

### CA-RF45-F08 — Con una configuración guardada

- **Dado** la configuración de ejemplo
- **Cuando** termina de cargar
- **Entonces** ve el interruptor activado, "% Salud" "4", "% Pensión" "4", "% ARL" "0,522" (coma decimal) y "Base de cotización mensual" "$ 3.000.000", como valores de los campos.
- **Y** los porcentajes se ven tal como llegan, con hasta tres decimales; solo el monto se redondea al peso al mostrarlo.
- **Y** con una configuración ya guardada en la que un valor es 0 (`updatedAt` con fecha, `active` `false`, base 0 y los tres porcentajes 0), los cuatro campos muestran su 0 como valor ("0", "0", "0" y "$ 0"), no su ayuda.

### CA-RF45-F09 — Qué dicen las notas fijas

- **Dado** el formulario
- **Cuando** lo ve
- **Entonces** ve "Cómo se aplica" con "Estos porcentajes se descuentan de tu ingreso propio de cada mes. Por ahora, tu ahorro y tus recomendaciones se siguen calculando con tu ingreso sin descuentos.", y, junto a "Guardar configuración", "Al guardar, esto se aplica también a los meses que ya pasaron.".

> Decisión aprobada: D10 (el Figma dice "antes de calcular cuánto tienes disponible") y D13 (cómo se avisa lo retroactivo).

## RF-45 — Editar los campos

### CA-RF45-F10 — El interruptor y los campos siguen usables

- **Dado** el formulario
- **Cuando** el usuario toca "Descontar automáticamente"
- **Entonces** cambia de estado y se anuncia como interruptor (`switch`) con su nombre y su estado.
- **Y** los campos de porcentajes y base se pueden escribir tanto con el interruptor activado como desactivado.

> Decisión aprobada: D12.

### CA-RF45-F11 — El porcentaje acepta coma o punto y hasta tres decimales

- **Dado** el campo "% ARL"
- **Cuando** el usuario escribe "0,522", o "0.522", o "abc0,522"
- **Entonces** el campo muestra "0,522" (letras y signos no se escriben; la coma y el punto valen como separador decimal, se muestra coma; solo puede haber un separador).
- **Y** si escribe "0,5229" conserva "0,522" (hasta tres decimales).
- **Y** con solo "," o con "5," el campo muestra lo escrito: es un valor incompleto, y al tocar "Guardar configuración" ve "Escribe un porcentaje válido, por ejemplo 0,522." y no se llama al backend; con "5,5" (o "5.5") no hay aviso.
- **Y** cada campo de porcentaje se anuncia con su nombre ("% Salud", "% Pensión", "% ARL").

### CA-RF45-F12 — La base escribe pesos enteros

- **Dado** el campo "Base de cotización mensual"
- **Cuando** el usuario escribe "3000000" (o "3.000.000", o "abc3000000")
- **Entonces** muestra "$ 3.000.000": solo dígitos, con puntos de miles y tope de 12 dígitos (999.999.999.999), como el valor del registro.

## RF-45 — Validar antes de guardar

### CA-RF45-F13 — Cada porcentaje entre 0 y 100

- **Dado** el formulario con "% Salud" en "100,5" (o "150")
- **Cuando** toca "Guardar configuración"
- **Entonces** ve "Cada porcentaje debe estar entre 0 y 100." y no se llama al backend.
- **Y** con "100" (y los otros dos en 0) sí se envía; con "0" y con "0,001" también (los extremos válidos del contrato).
- **Y** el aviso sale igual con el interruptor "Descontar automáticamente" apagado: el backend valida los valores aunque no estén activos.

### CA-RF45-F14 — Los tres juntos no pasan de 100

- **Dado** el formulario con "% Salud" en "60", "% Pensión" en "30" y "% ARL" en "10,001"
- **Cuando** toca "Guardar configuración"
- **Entonces** ve "Salud, pensión y ARL no pueden sumar más de 100 %." y no se llama al backend.
- **Y** con "33,333", "33,333" y "33,334" (suman exactamente 100) sí se envía: la suma no falla por errores de redondeo de decimales.
- **Y** el aviso sale igual con el interruptor apagado, se anuncia como alerta y desaparece al corregir un campo.
- **Y** el orden de prioridad de los avisos es: porcentaje incompleto (CA-RF45-F11), porcentaje fuera de 0 a 100 y, al final, la suma; se ve uno solo.

### CA-RF45-F15 — Un campo vacío vale 0

> Reemplazado para los porcentajes por CA-RF45-F31 (`18-qa-findings.md`, D1, #160): un porcentaje vacío ya no se guarda. La base vacía sigue valiendo 0.

- **Dado** el formulario con "% Pensión" y "% ARL" vacíos, "% Salud" en "4" y base "$ 3.000.000"
- **Cuando** toca "Guardar configuración"
- **Entonces** se envía con `pensionPercentage` 0 y `arlPercentage` 0: no hay aviso de "campo obligatorio", porque cualquier valor puede ser 0.

> Decisión aprobada: D12.

## RF-45 — Guardar

### CA-RF45-F16 — Guardar envía siempre los cinco campos

- **Dado** el formulario con el interruptor activado, "4", "4", "0,522" y base 3500000
- **Cuando** toca "Guardar configuración"
- **Entonces** se llama una sola vez a `putContributionSettings({ active: true, contributionBase: 3500000, healthPercentage: 4, pensionPercentage: 4, arlPercentage: 0.522 })`, sin clave de idempotencia y sin `updatedAt`.
- **Y** con el interruptor desactivado se envía igualmente `active: false` con los otros cuatro valores que hay en pantalla.
- **Y** si la base trae decimales (3000000,5) y el usuario no la toca, se envía exactamente 3000000.5; si la toca, el valor nuevo.
- **Y** guardar sin haber cambiado nada (ningún campo ni el interruptor respecto de lo que trajo o guardó el backend; un valor con decimales sin tocar cuenta como sin cambio) no llama al backend, no cierra la pantalla y muestra "No hay cambios por guardar.", anunciado al lector de pantalla; el aviso desaparece al editar.

> Decisión aprobada: D19 (con (b) se envía siempre el `PUT`, repetirlo es seguro).

### CA-RF45-F17 — Al guardar bien, se dice y se avisa que es retroactivo

- **Dado** que `putContributionSettings` responde bien
- **Cuando** termina
- **Entonces** el formulario muestra lo que respondió el backend y ve "Configuración guardada. Se aplica también a los meses que ya pasaron.", anunciado al lector de pantalla; no sale de la pantalla.
- **Y** si D1 es (a), el resumen del mes que se ve se vuelve a pedir (gana siempre la última petición).
- **Y** el aviso desaparece en cuanto el usuario vuelve a editar un campo.

> Decisión aprobada: D13.

> Reemplazado en parte por CA-RF06-227 y 247 (criteria/26-save-feedback.md): «Configuración guardada. Se aplica también a los meses que ya pasaron.» sale solo en el aviso breve, que se quita solo.

### CA-RF45-F18 — Guardando y doble toque

- **Dado** que el backend aún no responde
- **Cuando** toca "Guardar configuración" dos veces
- **Entonces** hay una sola solicitud, se ve un indicador y el botón queda deshabilitado; los campos no se pueden editar mientras guarda.
- **Y** mientras guarda no se puede salir de la pantalla con "Volver" ni con el gesto "atrás".

### CA-RF45-F19 — Errores al guardar

- **Dado** el formulario
- **Cuando** el guardado falla
- **Entonces** sigue con lo escrito y ve:

| Respuesta | Qué ve |
|---|---|
| sin conexión | "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." |
| `400` `VALIDATION_ERROR`, `500` | "No pudimos guardar tu configuración. Revisa los datos e inténtalo de nuevo." |

- **Y** nunca ve el `message` del servidor (es un arreglo de textos, a veces en inglés), ni un aviso por campo: el cliente ya validó antes y el `400` es un respaldo con mensaje general.
- **Y** el aviso es una alerta y desaparece al volver a editar.

### CA-RF45-F20 — "Volver" con cambios sin guardar

- **Dado** el formulario con cambios sin guardar
- **Cuando** toca "Volver"
- **Entonces** la pantalla se cierra, sin llamar al backend y sin pedir confirmación; al abrirla de nuevo trae lo guardado en el backend.

> Decisión aprobada: D11.

---

## RF-45 — Resumen del mes

Estos criterios existen solo si D1 es (a); con (b) se quitan, junto con `getContributionsSummary`.

### CA-RF45-F21 — Abre en el mes actual y pide ese mes

- **Dado** que hoy es 18 de diciembre de 2026
- **Cuando** abre la pantalla
- **Entonces** ve el selector con "diciembre 2026" y se llama a `getContributionsSummary('2026-12')`.
- **Y** al tocar "Mes anterior" (o "Mes siguiente") ve "noviembre 2026" (o "enero 2027") y se pide ese mes; mientras carga no ve cifras del mes anterior y una respuesta tardía de una petición anterior no pisa a la más reciente: gana siempre la última.
- **Y** el selector no tiene tope hacia ningún lado, como el de Presupuesto: un mes futuro llega con ceros, como cualquier mes sin datos.

> Decisión aprobada: D1 (el selector sin tope es un detalle de la opción (a)).

### CA-RF45-F22 — Las cifras son las del backend

- **Dado** el resumen de ejemplo
- **Cuando** lo ve
- **Entonces** ve "Ingreso propio" "$ 3.500.000", "Salud" "$ 120.000", "Pensión" "$ 120.000", "ARL" "$ 15.660", "Total descontado" "$ 255.660" e "Ingreso neto" "$ 3.244.340".
- **Y** "Total descontado" muestra `deducted` (lo que realmente se descontó), no `total`; la suma de los tres aportes no es una fila aparte (con ingresos insuficientes, CA-RF45-F24, ambos valores difieren y se ven los aportes completos con "Total descontado" menor). Cada cifra aparece en la misma fila que su etiqueta.
- **Y** con `netOwnIncome` 999 ve "$ 999": la app no suma ni resta, y redondea al peso al mostrar (15660,4 se ve "$ 15.660").
- **Y** la advertencia de que ahorro y recomendaciones todavía usan el ingreso sin descuentos se dice en un solo lugar, la nota "Cómo se aplica" (CA-RF45-F09); el resumen no la repite.

> Decisión aprobada: D1.

### CA-RF45-F23 — Con los descuentos desactivados

- **Dado** un resumen con `active` `false`, aportes en 0 y `netOwnIncome` igual a `ownIncome`
- **Cuando** lo ve
- **Entonces** ve "Los descuentos están desactivados." y las cifras tal como llegan ("Ingreso neto" igual al "Ingreso propio").

### CA-RF45-F24 — Cuando los ingresos no alcanzan para los aportes

- **Dado** un resumen con `ownIncome` 100000, `total` 255660, `deducted` 100000 y `netOwnIncome` 0
- **Cuando** lo ve
- **Entonces** ve los aportes completos, "Total descontado" "$ 100.000" e "Ingreso neto" "$ 0", y "Este mes tus ingresos no alcanzan para todos los aportes: solo se descuenta lo que ingresó.".
- **Y** la frase aparece exactamente cuando `deducted` es menor que `total`, comparando los dos valores tal como llegan del servidor, sin redondear; cuando son iguales (por ejemplo `total` 255660 y `deducted` 255660) o `deducted` no es menor, no aparece. Es una comparación de presentación permitida, no un cálculo de dinero.

### CA-RF45-F25 — Carga y fallo del resumen, independientes de la configuración

- **Dado** que el resumen aún no responde, o falla, y la configuración ya cargó
- **Cuando** ve la pantalla
- **Entonces** ve el formulario completo y, en el lugar del resumen, el indicador "Cargando tu resumen" o el aviso con "Reintentar" (sin conexión: el texto de conexión; otro fallo: "No pudimos cargar tu resumen. Inténtalo de nuevo en unos minutos."), que vuelve a pedir solo el resumen.
- **Y** si falla la configuración y el resumen responde, ve el aviso de CA-RF45-F06 y no el formulario; el resumen puede verse.

---

## RF-45 — Idioma y escritorio

### CA-RF45-F26 — En inglés

- **Dado** un dispositivo en inglés
- **Cuando** usa Seguridad social
- **Entonces** todos los textos salen en inglés y el porcentaje conserva su formato de idioma (en inglés, punto decimal: "0.522"; en español, coma: "0,522"):

| Español | Inglés |
|---|---|
| Seguridad social | Social security |
| Descontar automáticamente | Deduct automatically |
| % Salud / % Pensión / % ARL | % Health / % Pension / % Occupational risk (ARL) |
| Base de cotización mensual | Monthly contribution base |
| Cómo se aplica | How it applies |
| Guardar configuración | Save settings |
| Configuración guardada. Se aplica también a los meses que ya pasaron. | Settings saved. They also apply to months that have already passed. |
| Ingreso propio / Ingreso neto / Total descontado | Own income / Net income / Total deducted |
| Cargando tu configuración | Loading your settings |

- **Y** los demás textos tienen su versión en inglés en el diccionario, sin ninguno en español en la pantalla.

> Decisión aprobada: D17 (formato del porcentaje en inglés) — si el desarrollador prefiere conservar siempre la coma, se cambia la línea.

### CA-RF45-F27 — Una sola columna en cualquier ancho

- **Dado** un ancho de 1280 px
- **Cuando** ve Seguridad social
- **Entonces** ve la misma columna centrada que en el teléfono, sin barra lateral (revisión visual).

---

## RF-45 — Adaptador

### CA-RF45-F28 — Lecturas

- **Dado** una sesión vigente
- **Cuando** se llama a `getContributionSettings()` (y `getContributionsSummary('2026-12')`, si D1 es (a))
- **Entonces** hacen `GET /contributions/settings` y `GET /contributions/summary?month=2026-12` con el JWT y `X-Time-Zone`, y entregan la respuesta completa sin redondear (el `updatedAt` `null` llega como `null`).

### CA-RF45-F29 — Guardar la configuración

- **Dado** una sesión vigente
- **Cuando** se llama a `putContributionSettings(datos)`
- **Entonces** hace `PUT /contributions/settings` con exactamente los cinco campos de `datos` como cuerpo, sin `Idempotency-Key`, y entrega la configuración que responde el backend.

### CA-RF45-F30 — Errores

- **Dado** una sesión vigente
- **Cuando** el backend responde un error o no responde
- **Entonces** en las tres funciones un error llega como `ApiError` con su estado y `code` (`VALIDATION_ERROR` con su `message` como arreglo ya unido, `INVALID_SESSION`, `INTERNAL_ERROR`), y sin conexión (o una respuesta que no es JSON) como `NetworkError`.

---

## Decisiones tomadas por el desarrollador (2026-12-18)

Cada decisión trae lo que el Figma o el contrato dicen y las opciones; la elegida es la marcada "Recomendada" (en D13, la (b)), y los criterios ya están escritos con ella. Las demás opciones quedan como historia, no como pendientes.

> Decisión aprobada: **D1 — Si "Seguridad social" muestra también el resumen del mes (el Figma solo dibuja la configuración).** El contrato trae `GET /contributions/summary` y la regla del arquitecto es que la pantalla deje claro que el neto sale de ahí.
> (a) **Recomendada:** configuración arriba y, debajo, el resumen del mes con el selector de mes ya existente, sin tope hacia ningún lado como el de Presupuesto (CA-RF45-F21 a F25). Sin él el usuario configura porcentajes y nunca ve su efecto, y el paquete 7.3.1 no tendría dónde verlo. Costo: un adaptador más, un selector y cinco criterios; se aparta del Figma.
> (b) Solo la configuración, como el Figma: el neto no se vería en ninguna pantalla hasta el 7.3.1.
> (c) Resumen solo del mes actual, sin selector: menos trabajo, pero no se vería el efecto retroactivo en meses pasados.

> Decisión aprobada: **D2 — Cómo se llega a cada pantalla (el menú "Más" y la barra aún no existen).** El Figma dibuja "Seguridad social" dentro de Perfil y no dice dónde está la lista de ingresos recurrentes.
> (a) **Recomendada:** un botón por pantalla en el inicio provisional ("Ingresos recurrentes" y "Seguridad social"), como Presupuesto (D11 de Presupuesto); se mueven cuando exista "Más".
> (b) Un acceso en Perfil para "Seguridad social" (como el Figma) y botón en el inicio solo para los ingresos: obliga a cambiar la pantalla de Perfil y sus pruebas.
> (c) Esperar al menú "Más": las pantallas quedan sin acceso.

> Decisión aprobada: **D3 — Método de pago por defecto.** El contrato usa `TRANSFER` si no se envía; el Figma deja "Elegir método".
> (a) **Recomendada:** ninguno elegido y es obligatorio (CA-RF44-F27), como el Figma y como el registro de un movimiento; se envía siempre explícito.
> (b) "Transferencia" ya elegida: un toque menos, y un salario suele llegar así, pero puede guardarse un método sin que el usuario lo haya pensado.
> (c) No pedirlo y dejar que el servidor use `TRANSFER`: el usuario no sabría que se eligió uno.
> Los métodos ofrecidos son efectivo, débito y transferencia (el contrato no admite tarjeta de crédito).

> Decisión aprobada: **D4 — Qué muestra cada tarjeta de la lista.**
> (a) **Recomendada:** nombre, "método · día N de cada mes" y monto (CA-RF44-F15): el día de llegada es lo que el usuario necesita para no duplicarlo a mano.
> (b) Como el Figma: "método · cada mes", sin el día (el día se ve al abrir la hoja).

> Decisión aprobada: **D5 — Activar y desactivar desde el interruptor de la lista.** Por la regla del arquitecto, antes de cualquier cambio se genera lo pendiente.
> (a) **Recomendada:** el interruptor cambia directo (genera, luego `PATCH { active }`), sin confirmación, con indicador y con "Reintentar" solo si falla la generación previa; si falla el `PATCH`, el interruptor vuelve a su estado y el aviso no trae "Reintentar" (CA-RF44-F07, F20 a F22). La generación previa se hace también al reactivar, para que todos los cambios se comporten igual (y el backend recalcula el primer mes con la fecha de hoy).
> (b) Tocar el interruptor abre la hoja de edición: más toques para una acción frecuente.
> (c) Generar previa solo al desactivar, no al reactivar: una llamada menos, pero una regla más.

> Decisión aprobada: **D6 — Eliminar.**
> (a) **Recomendada:** diálogo de confirmación como el resto de la app, desde el enlace rojo "Eliminar ingreso recurrente" de la hoja de edición (CA-RF44-F38), con el aviso de que lo ya agregado se queda en Movimientos.
> (b) Sin diálogo: va contra la regla de CLAUDE.md §5.

> Decisión aprobada: **D7 — Qué categorías se ofrecen.** El contrato rechaza una de egresos con `400`.
> (a) **Recomendada:** solo categorías de ingresos, con el mismo selector del registro, que incluye "Agregar categoría": se reutiliza el componente y el usuario no sale de la hoja para crear una (CA-RF44-F24).
> (b) Solo de ingresos, sin poder crear desde ahí: el usuario tendría que salir a "Mis categorías".

> Decisión aprobada: **D8 — Categoría borrada.** El servidor pasa el ingreso a "Otros ingresos".
> (a) **Recomendada:** la pantalla solo muestra lo que dice el servidor, sin aviso (CA-RF44-F36); la lista no muestra categoría, así que solo se nota al abrir la hoja.
> (b) Avisar al usuario cuando cambió la categoría de un ingreso: el cliente tendría que recordar la anterior; no se justifica.

> Decisión aprobada: **D9 — El interruptor "Activo" al agregar (hueco entre el Figma y el contrato).** El Figma lo dibuja en la hoja "Agregar/editar", pero `POST /recurring-incomes` no recibe `active`: un ingreso nuevo siempre nace activo.
> (a) **Recomendada:** no mostrarlo al agregar (nace activo) y mostrarlo solo al editar (CA-RF44-F23 y F32).
> (b) Mostrarlo también al agregar y, si lo apaga, crear y luego hacer `PATCH { active: false }`: dos solicitudes y un posible fallo a medias.
> (c) Mostrarlo al agregar, activado y deshabilitado: confuso.

> Decisión aprobada: **D10 — Dos textos del Figma de "Seguridad social" chocan con lo que el backend hace hoy.** El Figma dice "para ver tu ingreso disponible real" y "antes de calcular cuánto tienes disponible", pero ahorro y recomendaciones siguen con el ingreso bruto hasta el 7.3.1.
> (a) **Recomendada:** cambiar ambos textos por los de CA-RF45-F03 y F09 (que dicen "ingreso neto" y avisan lo que todavía no cambia), y devolver el del Figma cuando el 7.3.1 consuma el neto.
> (b) Dejar el texto del Figma: promete algo que todavía no ocurre.
> (c) El texto del Figma y, además, la frase de lo que todavía no cambia: pantalla con dos mensajes contradictorios.

> Decisión aprobada: **D11 — Cambios sin guardar al volver.**
> (a) **Recomendada:** descartar sin preguntar, como las demás hojas (CA-RF24-F15 de Tarjetas y CA-RF08-03): se cierra sin llamar al backend (CA-RF44-F37 y CA-RF45-F20). La pantalla de Seguridad social tiene cinco campos, pero guardar es repetible y los valores se ven en pantalla.
> (b) Preguntar "¿Salir sin guardar?" cuando hay cambios: más seguro, pero una regla nueva que solo tendrían estas dos pantallas.

> Decisión aprobada: **D12 — Campos de aportes: vacío y con el interruptor apagado.** El contrato exige los cinco campos y acepta 0 en cualquiera.
> (a) **Recomendada:** un campo vacío vale 0 y no es error; los campos se pueden escribir con el interruptor apagado (CA-RF45-F10 y F15). Los valores se validan igual con el interruptor apagado, porque el backend los valida. Una configuración ya guardada muestra sus ceros como valor, y una nunca guardada, la ayuda (CA-RF45-F07 y F08).
> (b) Obligar a escribir cada campo (aunque sea "0"): cinco avisos nuevos y un paso más para quien solo quiere salud y pensión.
> (c) Bloquear los campos con el interruptor apagado: no se podría preparar la configuración antes de activarla.

> Decisión aprobada: **D13 — Cómo se avisa que la configuración es retroactiva.** El backend la aplica a todos los meses, también a los pasados; guardar es repetible y no destruye datos.
> (a) Diálogo de confirmación antes de guardar, cada vez: lo más claro, pero una pantalla más cada vez.
> (b) **Recomendada:** nota fija junto al botón y el mensaje al guardar que lo repite (CA-RF45-F09 y F17): el usuario lo lee antes y después.
> (c) Solo el mensaje al guardar: se entera tarde.

> Decisión aprobada: **D14 — Cuándo sale el aviso "hoy es el día" (replanteada tras la puerta A).** El Swagger del backend dice que cambiar el día no mueve el primer mes: al editar, el cliente no puede saber si este mes se va a generar.
> (a) **Recomendada:** el aviso sale solo al **crear** (CA-RF44-F29) y al **reactivar** (CA-RF44-F35), en un diálogo antes de enviar con "Volver" y "Guardar igual". Editar, incluido cambiar el día, no avisa.
> (b) Pedir al backend un campo con el primer mes por generar (fuera del paquete) y avisar también al editar con certeza.
> (c) Avisar siempre que el día efectivo sea hoy, también al editar: ruido y a veces falso, porque el cliente no sabe si ya se generó este mes.
> (d) Una nota bajo el campo del día mientras escribe, en vez de diálogo: no detiene al usuario.

> Decisión aprobada: **D15 — Qué se refresca después de generar, y cómo se reconocen los generados.** El contrato no marca las transacciones generadas como recurrentes.
> (a) **Recomendada:** solo Movimientos (si está abierto) se vuelve a pedir al generar algo; Reportes, Ahorro y Presupuesto lo recogen al abrirse. Los generados se ven como cualquier ingreso (CA-RF44-F05).
> (b) Refrescar también Reportes, Ahorro y Presupuesto si están abiertos: más acoplamiento entre pantallas.
> (c) Pedir al backend marcar las generadas: cambia el contrato; fuera del paquete.

> Decisión aprobada: **D16 — Reactivar un ingreso cuyo día efectivo del mes en curso es hoy (replanteada tras la puerta A).** El Swagger dice que al reactivar el primer mes se calcula de nuevo con la fecha de hoy y nunca queda antes del que ya tenía: puede agregarse este mes o no, según lo que ya se haya generado.
> (a) **Recomendada:** sí avisa, con texto prudente, en el mismo diálogo de crear con "Volver" y "Guardar igual": "Si hoy es el día de llegada y este mes aún no se había agregado, se agregará ahora; si ya lo registraste a mano, quedaría dos veces." (CA-RF44-F20 y F35). Vale para el interruptor de la lista y para "Activo" en la hoja.
> (b) Reactivar sin aviso: deja el riesgo de que el usuario duplique un ingreso que ya anotó a mano.

> Decisión aprobada: **D17 — Formato del porcentaje en inglés.**
> (a) **Recomendada:** punto decimal en inglés y coma en español, como el resto de los números de la app (CA-RF45-F26); en ambos idiomas el campo acepta coma o punto.
> (b) Coma siempre, como el campo de porcentaje de la meta de ahorro (CA-RF21-F16): una sola regla, pero un inglés con coma decimal confunde.

> Decisión aprobada: **D18 — Generar justo después de crear o reactivar (nueva, puerta A).** Crear no genera nada por sí solo y reactivar recalcula el primer mes: sin ayuda, el ingreso de hoy aparecería hasta la siguiente apertura o regreso a primer plano, y el aviso de "se agregará ahora" no sería verdad.
> (a) **Recomendada:** tras crear o reactivar con éxito, el cliente llama una vez a la generación (clave nueva), para que el dinero aparezca ya (CA-RF44-F28 y F35). Esa llamada queda exenta de la regla de una por día (CA-RF44-F03). Si falla, no se muestra ningún error de guardado: queda para la siguiente apertura o primer plano.
> (b) No generar después y escribir el texto del diálogo sin prometer cuándo (por ejemplo "Este mes se agregará cuando abras la app. Si ya lo registraste a mano, quedaría dos veces."): una llamada menos, pero el ingreso aparece más tarde.

> Decisión aprobada: **D19 — Guardar sin cambios en Seguridad social (nueva, puerta A).**
> (a) **Recomendada:** guardar sin cambios no envía el `PUT` y dice "No hay cambios por guardar.", igual que editar un ingreso recurrente (CA-RF44-F34) y que Presupuesto (D15 de Presupuesto) (CA-RF45-F16).
> (b) Enviar siempre el `PUT`: repetirlo es seguro, pero es una regla distinta a la del resto de la app.

**Huecos que encontré entre el Figma, los contratos y los RF** (sin decisión propia; solo para que el desarrollador los conozca):
- El Figma de escritorio dibuja dos columnas y un panel lateral para la hoja; se aplica la regla ya decidida de una sola columna.
- El contrato de aportes tiene tres puntos que el frontend quedó en confirmar al backend (tipos JSON numéricos, mes sin datos con `200` y ceros, detalle del campo en `VALIDATION_ERROR`); estos criterios suponen números y que un mes sin datos responde `200` con ceros.
- El contrato dice que la zona horaria se manda "en la creación, el `PATCH` y la generación": el cliente HTTP ya la envía en todas las llamadas, y los criterios de adaptador lo verifican igual.
- La lista no tiene paginación (el backend la entrega entera, la más antigua primero): no hay "Ver más".
- Si la generación crea movimientos mientras el usuario mira Inicio, Reportes o Ahorro, esas cifras quedan viejas hasta que se vuelvan a abrir (D15).
- Reactivar desde la hoja con "Activo" se trata como reactivar (aviso y generación posterior), no como editar: es lo único que hace que cambiar la hoja avise.
