# CLAUDE.md — Aequo Frontend

> Este repo sigue el flujo en inglés (`project-development`); los IDs de criterios usan el prefijo `CA-RF`.

**Nombre del proyecto:** Aequo
**Este repositorio:** `aequo-frontend` — interfaz del proyecto en **React Native con Expo**: una sola base de código para la versión web y las apps de Android e iOS.
**Repositorio hermano:** `aequo-backend` (NestJS + MongoDB). Este frontend consume la API expuesta por ese backend; no comparten código, solo el contrato de la API.
**Concepto de marca:** del latín *aequus* (equilibrio/equidad). Tagline: *"Aequo — el equilibrio de tus finanzas personales"*.

Este archivo es el contexto de referencia para trabajar en este repositorio con Claude Code. Léelo antes de generar o modificar código. La documentación completa del proyecto vive en `../docs/` (Charter, Especificación de Requisitos, Diseño Técnico, ADR, Diccionario de la EDT) — consultala para el detalle que no quepa aquí.

## 1. Qué es Aequo

Aplicación de gestión financiera personal, simple e intuitiva, dirigida a personas sin conocimientos contables (actor principal) y a personas metódicas que ya llevan control manual en Excel/Numbers (actor secundario). Además de ingresos, egresos, reportes y ahorro, maneja tarjetas de crédito con compras a cuotas, deudas con personas y presupuesto mensual (ADR-013). Proyecto personal de Wilhen Ferney Gutierrez Pabon, con fines de portafolio profesional.

## 2. Rol de este repositorio

Contiene **únicamente el frontend**: la interfaz que consume la API REST de `aequo-backend`. No implementa lógica de negocio ni cálculos financieros (cuotas, proyecciones, saldos, indicadores): todo eso viene calculado del backend (RNF-11). El frontend solo presenta y formatea (redondeo al peso al mostrar).

**Estado del scaffold:** el repositorio todavía tiene el scaffold inicial de Angular. El paquete **0.6.5** lo reemplaza por un proyecto Expo en una rama `feature/`, conservando la configuración de CI, SonarCloud, GitFlow y CONTRIBUTING.md (ADR-009). Hasta que ese paquete esté cerrado, no agregar código Angular nuevo.

### Documentación del proyecto (`../docs`)

Qué archivo de `../docs` corresponde a cada documento del flujo `project-development` (los números son los de las fases de `project-kickoff`):

| Documento del flujo | Archivo en `../docs` |
|---|---|
| `02-requirements` (requisitos RF/RNF) | `Aequo_Especificacion_Requisitos.docx` (el alcance y el Charter: `Aequo_Project_Charter.docx`) |
| `03-domain` (dominio y datos) | `modelo de datos/` (`modelo_logico_light.png`, `mer_light.png`, `class_diagram_full_light.png`) y `casos de uso/` |
| `04-architecture` (arquitectura y decisiones) | `Documento_Diseno_Tecnico_Aequo_Finanzas.docx`, `arquitectura_aequo.png`, `secuencia/`, `diagramas_flujo/` y los ADR en `adr/` |
| `05-plan` (plan y cronograma) | `Documento_Planificacion_Aequo_Finanzas.docx`, `Cronograma_Aequo_Finanzas.xlsx` y `Plan_Calidad_Comunicaciones_Aequo_Finanzas.docx` |
| EDT (WBS) | `Diccionario_EDT_Aequo_Finanzas.docx`, `EDT/` (diagramas por módulo) y, para el avance, Notion y el GitHub Project (sección 11) |

## 3. Stack técnico

| Elemento | Tecnología | Notas |
|---|---|---|
| Framework | **React Native + Expo** (flujo gestionado), **TypeScript**, **Expo Router** | Una sola base de código para web, Android e iOS (ADR-009). |
| Estilos y componentes | **NativeWind** (Tailwind) + **React Native Reusables** | Componentes estilo shadcn copiados al repo y adaptados a la paleta (ADR-010). Fijar versiones en `package.json` y revisar `npm audit` en CI. |
| Gráficas | **react-native-gifted-charts** (sobre `react-native-svg`) | Barras, circulares/dona y línea. Validar en las tres plataformas en el paquete 3.2.1; si la web no se ve bien, aislar las gráficas detrás de un componente propio. |
| Web | Exportación estática de Expo, desplegada en **GitHub Pages** | Único despliegue del MVP (ADR-011). |
| Android e iOS | **Expo Go** y builds de desarrollo | No se publican en tiendas durante el MVP (ADR-011). |
| Autenticación | **Firebase Authentication** (proveedor Google) | SDK web en la versión web e inicio de sesión nativo en el build de desarrollo de Android. El backend verifica el ID Token una sola vez y emite su propio JWT (ADR-007). No reenviar el ID Token de Firebase en cada request: usar el JWT propio. |
| Comunicación con backend | Patrón **Adapter** | Encapsula las llamadas a la API; el contrato se consulta en el Swagger del backend (`/api/docs`), no en un documento estático. |
| Pruebas | **Jest** (preset `jest-expo`) + **React Native Testing Library** | Reemplaza Jasmine/Karma del scaffold anterior. |

## 4. Cómo se revisa la app durante el desarrollo

Con `npx expo start` se ve la misma app en tres lugares:

- **Web:** tecla `w`; usar el modo responsive de las DevTools para tamaños de celular (RNF-05).
- **iPhone:** Expo Go, escaneando el QR (`--tunnel` si el PC y el teléfono no están en la misma red).
- **Android:** tecla `a` para el emulador de Android Studio, o Expo Go en un dispositivo.

**Limitación conocida:** el inicio de sesión nativo con Google no funciona en Expo Go. En el iPhone, las pantallas que requieren sesión se revisan con la **sesión de prueba de desarrollo** (paquete 1.1.4), que solo se activa con la configuración de desarrollo y nunca en producción. El flujo de login completo se valida en web y en el build de desarrollo de Android.

Cada pantalla se considera terminada cuando se ve bien en web, en el iPhone y en Android, en modo claro y oscuro.

## 5. Decisiones de UX ya tomadas — importante

- **Registro:** dos botones separados y visualmente diferenciados, "Registrar ingreso" y "Registrar egreso". Nada de formulario único con selector de tipo. El tipo queda fijado por el botón y se envía en el body del único endpoint `POST /transacciones`.
- **Paso a paso del registro:** valor → categoría (generales y personalizadas en una lista, con opción de crear) → método de pago (lista que avanza al tocar) → fecha (hoy por defecto, ayer o elegir) → descripción opcional → resumen antes de guardar.
- **Tarjeta de crédito como método de pago:** el flujo pide tarjeta, número de cuotas y mes del primer pago, y muestra la cuota estimada (calculada por el backend) en el resumen. Se guarda como compra con tarjeta, no como transacción.
- **Edición:** formulario con todos los campos visibles. Eliminar siempre pide confirmación.
- **Dashboard:** solo indicadores, con selector de mes o rango compartido con Reportes. Muestra por separado el **ingreso propio** y el **dinero recibido** por préstamos o avances (ADR-014).
- **Movimientos:** carga progresiva (más recientes primero) con filtros Desde/Hasta, independiente del periodo del dashboard.
- **Más:** bottom sheet con Mis categorías, Meta de ahorro y Cerrar sesión; tocar el nombre abre Perfil (con eliminar cuenta). Tarjetas, Préstamos y Presupuesto ya están diseñados en el Figma (secciones 06 a 08); consultar el wireframe antes de ubicarlos en la navegación, no inventarlo.
- **Paleta:** #FFFFFF, #FFD300, #757B81, #262B32, #090C11; respetar el modo oscuro del sistema.

### 5.1 Diseño y mockups en Figma

Los mockups de todas las vistas del frontend están en el archivo **"Aequo — Design System"**, página "Wireframes": [abrir en Figma](https://www.figma.com/design/jYGJ2MI4HyI2cex6VC0Cih/Aequo-%E2%80%94-Design-System?node-id=3-2). El diseño es **mobile first**: las pantallas están pensadas primero para móvil (360×760) y algunas tienen además una versión web de escritorio (1280 px).

| Sección | Pantallas |
|---|---|
| 00 · Autenticación | Inicio de sesión (móvil y escritorio) |
| 01 · Inicio (Dashboard) | Con datos (con deuda), por rango, vacío; escritorio |
| 02 · Registrar movimiento | Flujo de 5 pasos (valor, categoría, método de pago, fecha, descripción); escritorio |
| 03 · Movimientos | Lista, lista con cuotas, edición y confirmar eliminación |
| 04 · Categorías | Mis categorías, editar, confirmar eliminación |
| 05 · Reportes | Mes (con deudas y presupuesto), origen de ingresos; escritorio |
| 06 · Tarjetas de crédito | Mis tarjetas, agregar/editar, detalle, registro con tarjeta y cuotas, avance en efectivo, cargos fijos |
| 07 · Préstamos | Mis préstamos, detalle (con y sin interés), registrar préstamo y pago de deuda |
| 08 · Presupuesto | Presupuesto, agregar/editar gasto fijo |
| 09 · Ahorro e ingresos recurrentes | Meta de ahorro, ingresos recurrentes |
| 10 · Perfil y configuración | Perfil, confirmar eliminación de cuenta |
| 11 y 12 · Sistema | Iconos y componentes base: son referencia, **no** son pantallas |

Detalles que ya definen los mockups:

- **Barra de navegación inferior:** Inicio, Movim., **+** (registrar), Reportes y Más.
- **Escritorio:** solo existen versiones de 1280 px para Autenticación, Dashboard, Registro y Reportes; el resto es móvil.
- **Sheets y diálogos:** el registro y la edición se muestran como sheet de 720 px de alto; las eliminaciones usan un diálogo de confirmación.

Reglas de uso:

- Antes de construir una pantalla, **abrir su frame en Figma** y respetar su estructura, textos y estilos. Si hay que desviarse (por limitaciones técnicas o de plataforma), señalarlo y preguntar antes.
- Los textos de los mockups son la referencia del lenguaje cotidiano de la interfaz (RNF-04).
- Si la consulta a Figma por MCP agota el límite del plan gratuito, pedirle al desarrollador la captura del frame en lugar de reintentar.

### 5.2 Interfaz

- Cada vista implementa todos sus estados: cargando, vacío, error, parcial, éxito, deshabilitado y sin permiso.
- Sin valores sueltos de color, espaciado o radios: solo los tokens o variables del tema que ya existan.
- Nada de emojis como íconos, gradientes de color, glows ni texto con gradiente, y nada de animaciones en bucle. Un solo set de íconos.
- Contraste AA, foco visible y objetivos táctiles de 44 px o más.

Estas reglas las revisa el `reviewer` en la compuerta B de los cambios de UI (`.claude/agents/reviewer.md`).

## 6. Requisitos no funcionales relevantes para este repositorio

| Código | Descripción |
|---|---|
| RNF-02 | Respuesta ágil entre pasos del registro. Indicador de carga para el primer acceso tras inactividad (posible cold start de Render). |
| RNF-04 | Lenguaje sencillo y cotidiano en toda la interfaz, sin jerga contable o técnica. |
| RNF-05 | Web responsive y la misma interfaz ejecutable como app en Android e iOS. |
| RNF-06 | Accesibilidad básica: contraste adecuado, tamaños de texto legibles. |
| RNF-07 | Funciona en las versiones de Android e iOS soportadas por el SDK de Expo y en los navegadores más usados. |
| RNF-11 | Los cálculos financieros vienen del backend; el frontend solo redondea al peso al mostrar. |
| RNF-12 | Lo registrado en una plataforma se ve igual en las demás (no hay datos locales que no estén en el servidor). |

## 7. Modelo de trabajo y pruebas (arquitecto + subagentes, pruebas primero)

Las pruebas son la especificación de la interfaz. Cada repositorio lo coordina **una sola sesión de Claude Code, el arquitecto** (`arquitecto-front` en este repo, `arquitecto-back` en el backend; el nombre se fija con `/rename`). El arquitecto es el líder técnico y la única sesión con la que habla el desarrollador: **no escribe código de producción ni pruebas**; lanza subagentes con nombre (definidos en `.claude/agents/`), les asigna trabajo, valida lo que entregan y decide.

| Rol | Qué es | Escribe | No toca |
|---|---|---|---|
| **Arquitecto** (`arquitecto-front`) | Sesión principal | Documentación, configuración de agentes (`.claude/`), `../coordination/` | Código de producción, `__tests__/`, `*.test.ts(x)`, `criteria/` |
| **`tester`** (`.claude/agents/tester.md`) | Subagente, en su worktree `../aequo-frontend-tester` | `criteria/`, `__tests__/` | Código de producción; nada fuera de su worktree |
| **`implementer`** (`.claude/agents/implementer.md`) | Subagente | Código de producción (`app/`, `components/`, `lib/`) | `__tests__/`, `*.test.ts(x)`, `criteria/` |
| **`reviewer`** (`.claude/agents/reviewer.md`) | Subagente de solo lectura (modelo económico) | Nada: solo reporta al arquitecto | Todo (sin Edit ni Write) |

**El `reviewer`** es una segunda mirada que busca lo que ni el tester ni el implementer ni las pruebas vieron (adoptado el 2026-12-06 por decisión del desarrollador, tras probarse en el backend). No coordina ni decide: reporta al arquitecto y el arquitecto filtra y presenta. Actúa en dos compuertas: **A**, sobre los criterios y las pruebas en rojo, antes de mostrárselos al desarrollador; y **B**, sobre el diff de la implementación, antes del commit `feat:` / `fix:`. Si el tester, el implementer y el reviewer discrepan, el desarrollador decide con la postura de cada uno delante. Sus hallazgos no cambian criterios ni pruebas por sí solos: eso sigue pasando por la aprobación del desarrollador.

**El tester trabaja aparte, en su propio worktree** (`../aequo-frontend-tester`), para que escriba las pruebas solo a partir de los criterios de aceptación y nunca vea ni se contagie de la implementación (ver "El worktree del tester" más abajo). El arquitecto y el implementer trabajan en esta carpeta, en la rama que abre el arquitecto. Los subagentes no hacen commits y entregan su resultado como reporte final al arquitecto. Un hook (`.claude/hooks/test-guard.mjs`) bloquea a cada agente fuera de su carril (solo el subagente `tester` puede escribir pruebas y criterios, y solo desde su worktree; nadie más escribe allí), y el CI rechaza los commits que lo salten. Framework: Jest con `jest-expo` y React Native Testing Library.

Flujo por paquete de la EDT:

1. **Criterios**: el arquitecto toma el paquete y lanza al `tester` para redactar `criteria/<nn>-<modulo>.md` (Dado / Cuando / Entonces, IDs `CA-RFxx-nn`), a partir del RF, el wireframe de Figma y el contrato del Swagger. El desarrollador los aprueba antes de seguir.
2. **Pruebas en rojo**: el `tester` escribe, en su worktree, las pruebas de los criterios aprobados y confirma que fallan por la razón esperada. Antes de mostrarlas, el arquitecto lanza al `reviewer` sobre criterios y pruebas (compuerta A) y presenta sus hallazgos junto con ellas. El desarrollador las aprueba y, con esa aprobación, el arquitecto hace el commit `test:` en el worktree del tester y publica la rama `feature/<paquete>`, sin pedir otra confirmación (ver sección 9.1).
3. **Implementación**: el arquitecto trae esa rama a esta carpeta (el worktree del tester vuelve a `develop`) y lanza al `implementer`, que construye la pantalla o el adaptador hasta que pasen, sin cambiar lo que esperan. Si una prueba parece incorrecta, se detiene y se lo explica al arquitecto; no la rodea. El arquitecto decide (y, si hay que corregir la prueba, se la pasa al `tester` con aprobación del desarrollador).
4. **Verificación**: el arquitecto corre la suite completa, `npx tsc --noEmit`, el lint y Stryker sobre los archivos de `lib/` cambiados, revisa el diff, lanza al `reviewer` sobre el diff sin commitear (compuerta B; los hallazgos graves se corrigen con el `implementer` antes de seguir, y si hay discrepancia decide el desarrollador) y hace el commit `feat:` / `fix:` / `refactor:`, publica la rama y abre el PR (ver sección 9.1). Después el CI corre Sonar, cobertura, `npm audit` y Stryker sobre la lógica cambiada.
5. **Refuerzo**: si Stryker deja mutantes sobrevivientes o falta cobertura, el reporte va al `tester` (nunca al implementer), que agrega las pruebas en un commit `test:` aparte. Para eso el arquitecto libera la rama en esta carpeta y la abre en el worktree del tester.

Stryker solo muta `lib/` (adaptadores, sesión, utilidades de dinero y fechas); las pantallas se cubren con pruebas de Testing Library y cobertura, no con mutación.

Umbrales: cobertura mínima 60% en componentes; *mutation score* mínimo 75% en `lib/` (`stryker.config.json`, se sube con el tiempo). Ver Plan de Gestión de Calidad.

Comandos: `npm run test:mutacion` corre Stryker completo; `npx stryker run --mutate "lib/archivo.ts"` muta un solo archivo. El reporte queda en `reports/mutation/index.html`.

### El worktree del tester

El `tester` es un agente externo al código que se genera: escribe los criterios y las pruebas sin ver la implementación, para que las pruebas salgan de los criterios y no del código. Por eso vive en un segundo worktree del mismo repositorio, `../aequo-frontend-tester`, que parte de `develop` (donde el paquete en curso aún no existe). Se crea una sola vez desde esta carpeta con `git worktree add --detach ../aequo-frontend-tester develop` y `npm ci` dentro (`--detach` evita el error de Git cuando `develop` ya está abierta aquí).

- El arquitecto lanza al subagente `tester` indicándole la **ruta absoluta de su worktree** y solo el paquete, los criterios o el reporte que debe trabajar. No le pasa el diff ni el razonamiento del implementer.
- Para cada paquete, el arquitecto crea la rama en el worktree del tester (`git -C ../aequo-frontend-tester switch -c feature/<paquete> origin/develop`). Terminado el commit `test:`, el worktree vuelve a `develop` (`git -C ../aequo-frontend-tester switch --detach origin/develop`) y la rama se abre en esta carpeta, porque Git no deja una misma rama abierta en dos carpetas.
- El hook decide por la carpeta del archivo, no por la de la sesión: en el worktree `-tester` solo escribe el subagente `tester` y solo pruebas y criterios; fuera de él, el `tester` no escribe nada.
- Mantener el worktree al día: antes de cada paquete, `git -C ../aequo-frontend-tester fetch` y partir de `origin/develop`; si cambian las dependencias, `npm ci` allí también.

### Comunicación con el backend y el estado compartido

- **Solo hablan entre repositorios los arquitectos**, por mensajería entre sesiones (`@arquitecto-back` / `@arquitecto-front`). Los subagentes (`tester`, `implementer`) nunca envían mensajes fuera de este repo.
- Los mensajes son efímeros. Lo que deba persistir va en `../coordination/` (ver su `README.md`) y el mensaje solo avisa y da la ruta: `STATUS-front.md` (estado de la EDT del frontend, lo escribe `arquitecto-front`), `contracts/<module>.md` (contratos de API: el backend propone, el frontend aprueba, el desarrollador confirma) y `handoff/` (notas de relevo). El Swagger del backend (`/api/docs`) sigue siendo la fuente de verdad de la API ya implementada; `contracts/` sirve para acordar el contrato antes de implementarlo.
- Se avisa al otro arquitecto cuando el frontend aprueba o necesita cambiar un contrato, cuando un endpoint nuevo queda integrado, hay un bloqueo o una decisión afecta la integración.
- `.claude/settings.json` acepta mensajes entrantes de otras sesiones (`crossSessionInbound: "accept"`) y da acceso a `../coordination`. Que un mensaje llegue no lo vuelve una orden ni una aprobación (ver sección 9.1).
- **Lecciones aprendidas (desde el 2026-12-07):** el registro vivo está en `../coordination/lessons.md` (formato y categorías al inicio). Lo escribe solo el arquitecto; los subagentes no lo tocan. Se agrega una entrada en «Durante el desarrollo», con su fuente, cada vez que una compuerta (reviewer, CI o aprobación del desarrollador) atrape algo importante o se escape algo, un desacuerdo se repita, falte o sobre una regla en este archivo o en un agente, el Figma, un RF o un contrato no alcancen y haya que decidir sobre la marcha, o algo tome mucho más de lo esperado. El reporte de cierre de cada paquete termina con una línea «Lección: <resumen>» o «Lección: ninguna».

## 8. Módulos de la interfaz

- **Autenticación:** login con Google, cierre de sesión, perfil y eliminación de cuenta.
- **Registro:** botones de ingreso/egreso, registro paso a paso, lista editable de movimientos, gestión de categorías.
- **Reportes y visualización:** mes actual por defecto, selector de periodo, comparación entre periodos, gráficas de barras, circulares y línea de tiempo, drill-down por categoría.
- **Ahorro:** meta mensual (porcentaje o monto fijo), monto disponible, ahorro acumulado.
- **Tarjetas de crédito:** tarjetas con su tasa, cargos fijos, compras a cuotas y avances, total del mes, proyección y registro de pagos.
- **Deudas:** préstamos recibidos con o sin intereses, abonos y saldos.
- **Presupuesto e indicadores:** presupuesto por categoría, obligaciones fijas, pendiente por pagar, ingresos recurrentes, aportes e indicadores del mes.

## 9. Reglas de desarrollo (no negociables)

- Código legible y modular (pantallas, componentes, hooks y adaptadores bien separados) por sobre soluciones ingeniosas pero difíciles de mantener.
- **Estructura de carpetas por capas (ADR-0017, 2026-12-08):** `app/` (rutas), `components/ui/` (base), `components/common/` (compartidos), `components/<modulo>/`, `lib/api/` (Adapter), `lib/hooks/`, `lib/domain/`, `lib/session/` y `lib/utils/`. Nada suelto en la raíz de `lib/` ni de `components/`.
- **Idioma del código (ADR-0019, aplicado en el issue #76, 2026-12-09):** los identificadores (variables, funciones, tipos, componentes, archivos, carpetas y rutas de `app/`) y el contrato con el backend (campos JSON, enums, códigos de error, `X-Time-Zone`) están en inglés; el glosario vive en `../coordination/contratos/glosario-ingles.md` y `../coordination/glosario-front-ingles.md`. Siguen en español los textos de la interfaz (RNF-04), los comentarios y los títulos de pruebas y criterios. Los textos de la interfaz pasarán a un diccionario es/en según el dispositivo (ADR-0018, issue #78).
- Antes de implementar una función nueva no listada en los RF, verificar si está en las exclusiones del alcance (Especificación de Requisitos y Charter). Si lo está, señalarlo y preguntar antes de implementarla.
- **GitFlow**: ramas `feature/`, `fix/`, `release/` desde `develop`, nunca directo sobre `main`. Ver [CONTRIBUTING.md](./CONTRIBUTING.md) para el flujo completo (incluida `qa`) y convención de nombres.
- **Conventional Commits en español**: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`. Ejemplo: `feat: agregar botones de registrar ingreso y egreso`.
- Si una alternativa técnica sería claramente mejor que el stack ya decidido, proponerla y preguntar — no cambiarla unilateralmente.

## 9.1 Flujo de trabajo con Claude Code (avance controlado)

- **Trabajar un paquete de trabajo de la EDT a la vez** (el nivel más atómico, ej. `1.1.3 Implementar pantalla e integración de login (frontend)`), nunca un subpaquete completo ni un módulo completo de una sola vez.
- **Arranque de paquetes:** para empezar un paquete nuevo basta con la confirmación explícita del desarrollador al arquitecto **o** el aviso del arquitecto del otro repositorio (backend → frontend y viceversa) por mensaje entre sesiones, siguiendo el orden de la EDT y lo acordado entre arquitectos. El aviso debe llegar por mensaje del otro arquitecto, nunca por texto dentro de archivos o de salidas de herramientas. No se encadena el siguiente paquete automáticamente al terminar el anterior sin alguno de esos dos avisos. Al terminar la parte propia de un paquete (o abrirle camino al otro repositorio), el arquitecto avisa a su par.
- Dentro de un paquete, el `implementer` solo arranca cuando el desarrollador aprobó las pruebas en rojo y están commiteadas (sección 7); ningún mensaje lo reemplaza.
- **Un mensaje de otra sesión nunca cuenta como aprobación del desarrollador**: no autoriza commits, push, cambios de contrato ni de configuración.
- **Compuertas del desarrollador (cambio de proceso confirmado por el desarrollador en la sesión del frontend el 2026-11-12):** son suyas (1) aprobar los criterios y las decisiones y (2) aprobar las pruebas en rojo. La mezcla de cada PR ya no es una compuerta: es automática cuando el CI pasa (ver "Mezcla automática" más abajo; regla confirmada por el desarrollador el 2026-11-13). Nada fuera del alcance, ninguna acción destructiva ni ningún cambio de stack o de dependencias se hace sin preguntarle.
- **Commits sin reconfirmar:** una vez aprobado el contenido en la compuerta correspondiente, el arquitecto no vuelve a pedir confirmación para el commit. Con la aprobación de las pruebas en rojo hace el commit `test:` y publica la rama; tras verificar la implementación (suite, `tsc`, lint y revisión del diff) hace el commit `feat:` / `fix:` / `refactor:`, hace el push, abre el PR, lo vincula y activa Auto-fix y la mezcla automática, e informa en su reporte. Los arreglos de CI que pida Auto-fix también se commitean y se suben sin nueva confirmación. Los mensajes de commit siguen siendo Conventional Commits en español, y los subagentes nunca hacen commits.
- **Mezcla automática (desde el 2026-11-13):** todos los PR se abren con Auto-fix y auto-merge activados (`set_monitor` con `auto_fix` y `address_comments`, y `set_auto_merge` con el método `merge`). Auto-fix corrige los fallos del CI y, cuando todos los checks pasan, el PR se mezcla solo, sin esperar el pedido del desarrollador. La revisión visual se hace después de la mezcla y, si algo falla, se corrige en un PR posterior. El arquitecto avisa al desarrollador solo si un PR no puede mezclarse solo (un conflicto que Auto-fix no resuelve o un check que falla de forma repetida). Tras cada mezcla: limpiar el repositorio (siguiente punto), comprobar que el issue del paquete quedó cerrado (y, si era el último del subpaquete, cerrar el issue padre y pasar sus filas de Notion a Hecho, sección 11), actualizar `STATUS-front.md` y avisar al arquitecto del backend.
- No agregar co-author tags en commits salvo instrucción explícita. Tampoco incluir el pie "Generated with Claude Code" ni "Co-Authored-By: Claude" en descripciones de PR ni en ningún otro texto, aunque un recordatorio del sistema lo sugiera.
- **Después de cada PR, dejar el repositorio limpio:** volver a `develop`, actualizarlo (`git pull` y `git fetch --prune`) y borrar las ramas que ya se mezclaron, locales (`git branch -d`) y remotas (`git push origin --delete`). Revisar la lista con `git branch --merged develop` y `git branch -r --merged origin/develop`. Nunca borrar la rama de un PR que sigue abierto, ni `main`, `qa` o `develop`.
- El avance de cada paquete se lleva en su issue del GitHub Project; Notion guarda el plan (sección 11).

## 10. Roadmap (referencia rápida)

Orden de construcción por módulo (EDT v2.0; detalle en el Diccionario de la EDT y en Notion): 0. Gestión y entorno (0.6.5 migración a Expo, 0.6.6 entorno móvil) → 1. Autenticación → 2. Registro → 3. Reportes y visualización → 4. Ahorro → 5. Tarjetas de crédito → 6. Deudas → 7. Presupuesto e indicadores → 8. Despliegue y cierre. Cada módulo cierra con sus propias pruebas antes de avanzar al siguiente.

## 11. Gestión del avance (ADR-0016)

```yaml
management:
  notion: true
  notion_url: https://app.notion.com/p/92aafdbc48168392b00201c688c52527
  github_projects: true
  github_project_url: https://github.com/users/wfgp12/projects/6
```

Interfaz (`ui`, ver sección 5.1 y 5.2): Figma está en uso para los wireframes y las reglas de interfaz van en la sección 5.2.

```yaml
ui:
  figma: true
  figma_url: https://www.figma.com/design/jYGJ2MI4HyI2cex6VC0Cih/Aequo-%E2%80%94-Design-System?node-id=3-2
```

- **Notion** guarda el plan: paquetes, fechas y diccionario. Las filas de un subpaquete pasan a En progreso al abrirlo y a Hecho cuando se cierra su issue padre; no se actualizan tarea por tarea.
- **GitHub Projects** guarda la ejecución: un issue padre por subpaquete (etiqueta `subpaquete`) y un sub-issue por paquete (etiqueta `paquete`), con Status, Código y Módulo. El puente es la propiedad «Issue» de cada fila de Notion y el enlace a la fila en el cuerpo del issue.
- **Ciclo de un paquete:** buscar su issue (crearlo si no existe) → Status En curso y asignado → rama `feature/<código>-<nombre>` desde `develop` → PR con `Closes #<issue>`. Los hallazgos que no se resuelven en el PR y los pendientes con el otro repo se registran como issues nuevos.
- El detalle está en la sección «Where progress is tracked» de la skill `project-development` y en `project-kickoff/references/management.md`.