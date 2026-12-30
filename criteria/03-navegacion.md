# Criterios de aceptación — 3.3.4 Navegación de la app (barra inferior, barra lateral y hoja «Más»)

Estado: Aprobado (2026-12-18). Paquete 3.3.4, issue #94. Modo aislado. El desarrollador aprobó las decisiones D1 a D10 y los ajustes de la puerta A el 2026-12-18.

Cumple RNF-05 (web responsive y la misma interfaz en Android e iOS) y RNF-04 (lenguaje cotidiano). Diseño: Figma «Aequo — Design System», marcos 37:517 y 4:57 (barra inferior), 37:329 (hoja «Más») y 99:264 (barra lateral de escritorio); resumen en `docs/ui/navigation-and-home.md`, sección 3.

Alcance del paquete: solo la estructura de navegación y el Inicio mínimo. El contenido real del Inicio (indicadores, selector de mes, deuda pendiente) es el paquete 3.3.5. El escritorio de cada pantalla (tablas, paneles) es trabajo aparte: las pantallas conservan su columna móvil dentro del envoltorio.

Convenciones de estos criterios:

- «Móvil» = ancho de 360 px; «escritorio» = ancho de 1280 px (los de los marcos de Figma). El punto de corte es de 768 px (D8): ancho menor a 768 es móvil, ancho de 768 o más es escritorio.
- Los textos están en español (idioma por defecto); en inglés salen del diccionario de textos, como el resto de la app (ADR-0018).
- La navegación no llama al backend: la hoja «Más» y las barras muestran textos fijos. Por eso no tienen estado de carga, de error del backend ni vacío propios (ver CA-RNF05-34).
- Las pruebas abren la app real (`renderRouter('app')`) y miran lo que ve el usuario (texto, rol, nombre, estado «seleccionado» y la ruta que queda abierta). No miran la estructura interna: sirven igual si la implementación usa las pestañas de Expo Router o un envoltorio propio.
- **No se cubren con pruebas de Testing Library** (los revisa la puerta B, `ui-no-slop`, CLAUDE.md 5.2): el tamaño táctil de 44 px, el contraste AA, la paleta y el modo oscuro, el peso visual distinto de los dos botones de registro (CA-RNF05-09), el recorte a una línea de un nombre largo (CA-RNF05-23), que la barra inferior vuelva a verse al cerrar el registro (CA-RNF05-13), que el contenido de las pantallas termine por encima de la barra inferior (CA-RNF05-39) y la presentación de la hoja (arrastre, fondo oscurecido, toque fuera, gesto de cerrar).
- Roles de accesibilidad (D5), uno por superficie: barra inferior = pestañas (`tab`) y el «+» central = botón; barra lateral = enlaces (`link`) para las secciones y para el usuario, botones para «+ Ingreso», «− Egreso» y «Cerrar sesión»; hoja «Más» = enlaces (`link`) para el encabezado del usuario y para las filas de pantallas, botones para «Cerrar sesión» y «Cerrar»; hoja de «+» = botones.
- El nombre accesible de una fila de la hoja «Más» empieza por su título y puede seguir con el subtítulo.
- «Dos toques seguidos» significa que los dos ocurren antes de que la pantalla se redibuje (como un doble toque real). La prueba del cierre de sesión deja pendiente el cierre de Firebase para que la hoja o la barra sigan en pantalla; la del registro hace los dos toques dentro de un mismo `act`.

## Decisiones (decididas por el desarrollador el 2026-12-18)

- **D1 — Decidido.** Seguridad social va como fila «Seguridad social» en la hoja «Más» (grupo «Planificación», debajo de «Ingresos recurrentes») y como entrada en la barra lateral (después de «Ingresos recurrentes»). Ingresos recurrentes va en la barra lateral después de Presupuesto. No se agrega ningún enlace dentro de Ingresos recurrentes.
- **D2 — Decidido.** Regla única: la flecha «Volver» se oculta en las pantallas que la barra visible ya enlaza. Móvil: Inicio, Movimientos y Reportes sin flecha; Mis tarjetas, Mis préstamos, Presupuesto, Mis categorías, Meta de ahorro, Ingresos recurrentes y Seguridad social (todo lo que se llega desde «Más») con flecha. Escritorio: todas las entradas de la barra lateral sin flecha. El Perfil, los detalles (`/cards/<id>`, `/loans/<id>`, cargos fijos) y los formularios la conservan siempre (los flujos de Nuevo préstamo y Avance de efectivo, que hoy salen con «✕ Cerrar», conservan ese botón).
- **D3 — Decidido.** «+» en móvil abre una hoja pequeña con «Registrar ingreso» (oscuro, primario) y «Registrar egreso» (gris, secundario), más «Cerrar». En escritorio, «+ Ingreso» y «− Egreso» de la barra lateral abren directo el registro con su tipo (su nombre accesible contiene «Ingreso» / «Egreso»; las pruebas no dependen del signo «−»).
- **D4 — Decidido.** Subtítulos fijos de la hoja «Más», sin montos: Mis tarjetas «Tus tarjetas y compras a cuotas»; Mis préstamos «Lo que debes a otras personas»; Presupuesto «Gastos fijos y límites»; Meta de ahorro «Cuánto quieres ahorrar al mes»; Mis categorías «Crea y edita tus categorías»; Ingresos recurrentes «Salario y otros ingresos automáticos»; Seguridad social «Tus aportes a salud y pensión» (texto nuevo, a revisar). Los montos del Figma («$ 1.850.000 en deuda», «$ 6.000.000 pendientes», «$ 1.500.000 al mes») quedan **sin cubrir** para un paquete posterior.
- **D5 — Decidido.** Los roles de la lista de convenciones.
- **D6 — Decidido.** Móvil: «Más» queda marcado en todo lo que sale de la hoja, incluido el Perfil y los detalles. Escritorio: los detalles conservan marcada la sección de su lista y el Perfil no marca ninguna.
- **D7 — Decidido.** El registro (`/new-transaction`), Nuevo préstamo, Avance de efectivo y los límites del presupuesto no llevan barra inferior en móvil; en escritorio sí llevan la barra lateral.
- **D8 — Decidido.** Punto de corte de 768 px. Solo existe una barra montada a la vez: la otra no está en el árbol de la pantalla (no basta con ocultarla con estilos).
- **D9 — Decidido.** «Cerrar sesión» en escritorio es un botón debajo del usuario, al pie de la barra lateral, sin confirmación. El resultado: la sesión se cierra y se ve el login sin barras. Un doble toque cierra la sesión una sola vez (la acción no se repite).
- **D10 — Decidido.** Nombre ausente: se muestra el correo. Nombre largo: solo se comprueba que se ve el nombre y que abre el Perfil.

---

## Sesión: cuándo existe la navegación

### CA-RNF05-01 — Sin sesión no se muestra ninguna barra

- **Dado** que no hay sesión iniciada, en móvil y en escritorio
- **Cuando** el usuario abre la app
- **Entonces** ve el login («Continuar con Google») y no ve ninguna pestaña de la barra inferior, ni la barra lateral, ni el botón «Registrar movimiento», ni «Cerrar sesión».

### CA-RNF05-02 — Mientras se lee la sesión guardada no se muestra ninguna barra

- **Dado** que la app aún está leyendo la sesión guardada
- **Cuando** el usuario espera (RNF-02)
- **Entonces** no ve el login ni ninguna barra.

### CA-RNF05-03 — Con sesión activa, al abrir la app se ve el Inicio dentro de la navegación

- **Dado** una sesión activa
- **Cuando** el usuario abre la app en «/»
- **Entonces** ve el Inicio y la navegación de su tamaño de pantalla: en móvil las pestañas de la barra inferior, en escritorio los enlaces de la barra lateral.

---

## Barra inferior (móvil)

### CA-RNF05-04 — La barra inferior tiene cinco controles, en orden

- **Dado** una sesión activa, en móvil
- **Cuando** el usuario está en el Inicio
- **Entonces** ve, en este orden: la pestaña «Inicio», la pestaña «Movim.», el botón «Registrar movimiento» (el «+» redondo), la pestaña «Reportes» y la pestaña «Más».

### CA-RNF05-05 — El ítem de la sección actual se distingue

- **Dado** una sesión activa, en móvil
- **Cuando** el usuario está en el Inicio, en Movimientos («/transactions») o en Reportes («/reports»)
- **Entonces** en cada caso solo la pestaña de esa sección («Inicio», «Movim.» o «Reportes») está marcada como seleccionada.

### CA-RNF05-06 — Tocar un ítem lleva a su sección

- **Dado** una sesión activa, en móvil, en el Inicio
- **Cuando** el usuario toca «Movim.», luego «Reportes» y luego «Inicio»
- **Entonces** queda abierta, en cada paso, la ruta de esa sección (`/transactions`, `/reports` y `/`) y la pestaña tocada queda seleccionada.

### CA-RNF05-07 — «Más» queda seleccionado en todo lo que sale de la hoja, y la barra se ve

- **Dado** una sesión activa, en móvil
- **Cuando** el usuario está en Mis tarjetas («/cards»), el detalle de una tarjeta («/cards/<id>»), sus cargos fijos («/cards/<id>/charges»), Mis préstamos («/loans»), el detalle de un préstamo («/loans/<id>»), Presupuesto («/budget»), Meta de ahorro («/savings-goal»), Mis categorías («/categories»), Ingresos recurrentes («/recurring-incomes»), Seguridad social («/contributions») o el Perfil («/profile»)
- **Entonces** ve las cuatro pestañas y solo «Más» está seleccionada.

### CA-RNF05-08 — La barra inferior se puede usar con lector de pantalla

- **Dado** una sesión activa, en móvil
- **Cuando** se consultan los controles de la barra por su rol y su nombre exacto
- **Entonces** «Inicio», «Movim.», «Reportes» y «Más» se encuentran como pestañas con ese nombre, y el botón redondo se encuentra como botón con el nombre exacto «Registrar movimiento» (no como pestaña). Ninguno depende solo del ícono para tener nombre.

### CA-RNF05-09 — El botón «+» abre una hoja con dos botones separados

- **Dado** una sesión activa, en móvil
- **Cuando** el usuario toca «Registrar movimiento» (el «+»)
- **Entonces** ve una hoja pequeña con tres botones: «Registrar ingreso», «Registrar egreso» y «Cerrar» (CLAUDE.md 5: dos botones distintos, sin selector de tipo), y el registro todavía no se abre (la ruta sigue siendo «/»).
- Que los dos botones de registro tengan distinto peso visual (primario oscuro y secundario gris) lo revisa la puerta B.

### CA-RNF05-10 — Cada botón de registro abre el registro con su tipo

- **Dado** que el usuario abrió la hoja de «+»
- **Cuando** toca «Registrar ingreso» (o, en otra prueba, «Registrar egreso»)
- **Entonces** queda abierta la ruta «/new-transaction» con el tipo INCOME (o EXPENSE), y la hoja de «+» ya no está abierta: en pantalla hay un solo botón «Cerrar», el del propio registro.

### CA-RNF05-11 — Se puede cerrar la hoja de «+» sin registrar

- **Dado** que el usuario abrió la hoja de «+»
- **Cuando** toca «Cerrar»
- **Entonces** los botones «Registrar ingreso» y «Registrar egreso» dejan de verse, sigue en la misma pantalla y no se abrió ningún registro.

### CA-RNF05-12 — Doble toque en «+» o en un botón de registro abre un solo registro

- **Dado** una sesión activa, en móvil
- **Cuando** el usuario toca «Registrar movimiento» dos veces seguidas, y en otra prueba toca dos veces seguidas «Registrar ingreso» en la hoja
- **Entonces** hay una sola hoja (un solo botón «Registrar ingreso») y se abre una sola entrada del registro: en pantalla hay un solo botón «Cerrar» y, al tocarlo una vez, el usuario vuelve a la pantalla anterior («/») y no queda otro registro debajo. La implementación necesita una protección contra el doble toque (no basta con que la hoja se cierre al primer toque).

### CA-RNF05-13 — Los formularios no llevan la barra inferior en móvil

> D7

- **Dado** una sesión activa, en móvil
- **Cuando** el usuario abre el registro de movimiento («/new-transaction» con tipo), Nuevo préstamo («/new-loan»), Avance de efectivo («/cash-advance») o los límites del presupuesto («/budget-limits»)
- **Entonces** no ve ninguna pestaña de la barra inferior ni el botón «Registrar movimiento».

---

## Hoja «Más» (móvil)

### CA-RNF05-14 — La hoja empieza cerrada y se abre desde «Más»

- **Dado** una sesión activa, en móvil
- **Cuando** el usuario está en el Inicio y no ha tocado nada
- **Entonces** no ve la hoja ni sus filas (por ejemplo «Mis tarjetas» o «Cerrar sesión»); al tocar la pestaña «Más» ve la hoja abierta.

### CA-RNF05-15 — Encabezado con el usuario

- **Dado** la hoja «Más» abierta y un usuario llamado «Ana Prueba»
- **Cuando** el usuario mira el encabezado
- **Entonces** ve «Ana Prueba» y debajo «Ver perfil».

### CA-RNF05-16 — «Ver perfil» abre el Perfil y cierra la hoja

- **Dado** la hoja «Más» abierta
- **Cuando** el usuario toca el encabezado («Ana Prueba / Ver perfil»)
- **Entonces** queda abierta la ruta «/profile» y la hoja ya no se ve.

### CA-RNF05-17 — Grupos y filas, con su subtítulo fijo

- **Dado** la hoja «Más» abierta
- **Cuando** el usuario la recorre
- **Entonces** ve, en este orden:
  - el grupo «Cuentas y deudas» con «Mis tarjetas» («Tus tarjetas y compras a cuotas») y «Mis préstamos» («Lo que debes a otras personas»);
  - el grupo «Planificación» con «Presupuesto» («Gastos fijos y límites»), «Meta de ahorro» («Cuánto quieres ahorrar al mes»), «Mis categorías» («Crea y edita tus categorías»), «Ingresos recurrentes» («Salario y otros ingresos automáticos») y «Seguridad social» («Tus aportes a salud y pensión», texto nuevo a revisar);
  - al final, «Cerrar sesión».
- El orden se comprueba así: el nombre del usuario, «Ver perfil», cada grupo antes de sus filas, cada subtítulo después de su título y «Cerrar sesión» después de todo lo demás.
- La hoja de este paquete no muestra montos: los subtítulos son fijos y los montos del Figma quedan para un paquete posterior.

### CA-RNF05-18 — Elegir una fila abre su pantalla y cierra la hoja

- **Dado** la hoja «Más» abierta
- **Cuando** el usuario toca, en pruebas separadas, «Mis tarjetas», «Mis préstamos», «Presupuesto», «Meta de ahorro», «Mis categorías», «Ingresos recurrentes» o «Seguridad social»
- **Entonces** queda abierta la ruta «/cards», «/loans», «/budget», «/savings-goal», «/categories», «/recurring-incomes» o «/contributions», respectivamente, y la hoja ya no se ve.

### CA-RNF05-19 — La hoja se cierra con «Cerrar»

- **Dado** la hoja «Más» abierta
- **Cuando** el usuario toca «Cerrar»
- **Entonces** la hoja deja de verse, el usuario sigue en la misma pantalla y la pestaña «Más» queda sin seleccionar si esa pantalla no es de las de CA-RNF05-07.

### CA-RNF05-20 — Las filas se pueden usar con lector de pantalla

- **Dado** la hoja «Más» abierta
- **Cuando** se consultan sus controles por rol y nombre
- **Entonces** el encabezado del usuario («Ver perfil») y las siete filas de pantallas se encuentran como enlaces (`link`) cuyo nombre empieza por su título, y «Cerrar sesión» y «Cerrar» se encuentran como botones con ese nombre exacto.

### CA-RNF05-21 — Cerrar sesión cierra la sesión y vuelve al login

- **Dado** la hoja «Más» abierta con sesión activa
- **Cuando** el usuario toca «Cerrar sesión» (sin pedir confirmación, como hoy)
- **Entonces** se cierra la sesión (se borra la sesión guardada), la app muestra el login y ya no se ve ninguna barra ni la hoja.

### CA-RNF05-22 — Doble toque en «Cerrar sesión» cierra la sesión una sola vez

- **Dado** la hoja «Más» abierta
- **Cuando** el usuario toca «Cerrar sesión» dos veces seguidas
- **Entonces** el cierre de sesión se ejecuta una sola vez (aunque el cierre de Firebase tarde en terminar y la hoja siga en pantalla) y, cuando termina, el usuario ve el login. Hoy el cierre de sesión del Perfil no tiene esa protección: este criterio pide que la hoja la tenga (la implementación decide si la pone en la hoja o en el cierre de sesión de la sesión).

### CA-RNF05-23 — Nombre largo o ausente en el encabezado

- **Dado** la hoja «Más» abierta, con un usuario cuyo nombre tiene más de 80 caracteres, y en otra prueba con un usuario sin nombre (texto vacío)
- **Cuando** el usuario mira el encabezado
- **Entonces** con el nombre largo ve el nombre y, al tocar el encabezado, se abre el Perfil; con el nombre vacío ve el correo del usuario en lugar del nombre, sin texto «undefined», y «Ver perfil» sigue abriendo el Perfil.
- El recorte a una línea del nombre largo lo revisa la puerta B.

---

## Barra lateral (escritorio)

### CA-RNF05-24 — Entradas de la barra lateral

- **Dado** una sesión activa, en escritorio
- **Cuando** el usuario está en el Inicio
- **Entonces** ve a la izquierda el logo «Aequo» (es de la barra lateral: sigue en pantalla al pasar a otra sección, por ejemplo Movimientos) y, como enlaces y en este orden: «Inicio», «Movimientos», «Reportes», «Categorías», «Meta de ahorro», «Tarjetas», «Préstamos», «Presupuesto», «Ingresos recurrentes» y «Seguridad social».

### CA-RNF05-25 — Solo hay una barra montada a la vez, con el corte en 768 px

- **Dado** una sesión activa
- **Cuando** el ancho de la pantalla es de 360, 767, 768 o 1280 px
- **Entonces** con 360 y 767 px hay pestañas y botón «Registrar movimiento» y ningún enlace de la barra lateral; con 768 y 1280 px hay enlaces de la barra lateral y ninguna pestaña ni botón «Registrar movimiento». En ningún caso se ven las dos a la vez (en cada ancho, el control «Inicio» aparece una sola vez).

### CA-RNF05-26 — Al cambiar el ancho de la ventana cambia la navegación

- **Dado** una sesión activa en Reportes, con 1280 px
- **Cuando** la ventana se estrecha a 360 px y luego vuelve a ensancharse
- **Entonces** la barra lateral se reemplaza por la barra inferior (y al revés), sin salir de Reportes y sin recargar la app.

### CA-RNF05-27 — Cada entrada lleva a su sección y queda seleccionada

- **Dado** una sesión activa, en escritorio
- **Cuando** el usuario toca, en pruebas separadas, «Inicio», «Movimientos», «Reportes», «Categorías», «Meta de ahorro», «Tarjetas», «Préstamos», «Presupuesto», «Ingresos recurrentes» o «Seguridad social»
- **Entonces** queda abierta la ruta «/», «/transactions», «/reports», «/categories», «/savings-goal», «/cards», «/loans», «/budget», «/recurring-incomes» o «/contributions», respectivamente, y solo esa entrada está marcada como seleccionada.

### CA-RNF05-28 — En los detalles y formularios sigue marcada la sección a la que pertenecen

- **Dado** una sesión activa, en escritorio
- **Cuando** el usuario está en el detalle de una tarjeta («/cards/<id>», «/cards/<id>/charges»), en Avance de efectivo («/cash-advance»), en el detalle de un préstamo («/loans/<id>»), en Nuevo préstamo («/new-loan»), en los límites del presupuesto («/budget-limits») o en Seguridad social («/contributions»)
- **Entonces** solo está seleccionada, respectivamente, «Tarjetas», «Tarjetas», «Tarjetas», «Préstamos», «Préstamos», «Presupuesto» o «Seguridad social»; en el Perfil («/profile») no hay ninguna entrada seleccionada.

### CA-RNF05-29 — «+ Ingreso» y «− Egreso» abren el registro directo

- **Dado** una sesión activa, en escritorio
- **Cuando** el usuario toca el botón «Ingreso» de la barra (o, en otra prueba, el botón «Egreso»), cuyo nombre accesible contiene «Ingreso» (o «Egreso»)
- **Entonces** queda abierta la ruta «/new-transaction» con el tipo INCOME (o EXPENSE), sin ninguna hoja intermedia (no aparecen «Registrar ingreso» ni «Registrar egreso»). Con un doble toque se abre una sola entrada del registro: al tocar una vez «Cerrar» en el registro, vuelve a «/».

> Cambia en el paquete #125: en escritorio el registro es un formulario combinado y se sale con «Cancelar» (CA-RNF05-147), no con «Cerrar». La prueba busca «Cancelar»; el resto del criterio sigue igual.

### CA-RNF05-30 — El usuario y «Ver perfil» al pie de la barra lateral

- **Dado** una sesión activa de «Ana Prueba», en escritorio
- **Cuando** el usuario mira el pie de la barra lateral
- **Entonces** ve «Ana Prueba» y «Ver perfil»; al tocar el enlace «Ver perfil» queda abierta la ruta «/profile». El nombre largo o ausente se comporta como en CA-RNF05-23.

### CA-RNF05-31 — Cerrar sesión desde la barra lateral

- **Dado** una sesión activa, en escritorio
- **Cuando** el usuario toca el botón «Cerrar sesión» (debajo del usuario, sin confirmación)
- **Entonces** la sesión se cierra (se borra la sesión guardada) y se ve el login sin ninguna barra; con dos toques seguidos, aunque el cierre de Firebase tarde en terminar y la barra siga en pantalla, el cierre se ejecuta una sola vez.

### CA-RNF05-32 — La barra lateral se puede usar con lector de pantalla

- **Dado** una sesión activa, en escritorio, en Reportes
- **Cuando** se consultan los controles por rol y nombre
- **Entonces** las diez secciones se encuentran como enlaces con su nombre exacto, el enlace «Reportes» está seleccionado y los demás no, y «Cerrar sesión» y los botones de «Ingreso» y «Egreso» se encuentran como botones.

### CA-RNF05-33 — En escritorio los formularios llevan la barra lateral

> D7

- **Dado** una sesión activa, en escritorio
- **Cuando** el usuario abre el registro de movimiento, Nuevo préstamo, Avance de efectivo o los límites del presupuesto
- **Entonces** sigue viendo la barra lateral.

---

## Estados que no aplican a la navegación

### CA-RNF05-34 — La navegación no depende del backend

- **Dado** una sesión activa, con el backend sin responder (sin conexión)
- **Cuando** el usuario usa la barra inferior y la hoja «Más» (móvil) o la barra lateral (escritorio)
- **Entonces** las barras, la hoja y sus textos se ven igual y se puede navegar; el error o la carga de cada pantalla lo muestra la pantalla de destino, no la navegación.

---

## Inicio mínimo

### CA-RNF05-35 — El Inicio solo saluda mientras llega el dashboard

> Reemplazado el 2026-12-22 (paquete 3.3.5, aprobado por el desarrollador): este criterio y la parte del Inicio de CA-RNF05-36 los reemplazan CA-RF20-12, 13, 31, 55 y 57 de `03-inicio.md`. El resto de este archivo no cambia.

- **Dado** una sesión activa de «Ana Prueba»
- **Cuando** el usuario está en el Inicio, en móvil y en escritorio
- **Entonces** ve el saludo «Hola, Ana Prueba» (CA-RF01-02) y la navegación, y nada más del dashboard: ninguna cifra ni texto con números, ni selector «Mes» / «Rango» (son el paquete 3.3.5).
- El título «Aequo» (h1) del Inicio provisional desaparece: el logo «Aequo» vive solo en la barra lateral, de modo que en escritorio el texto «Aequo» aparece una sola vez y en móvil no aparece (en móvil no hay logo). Esto no contradice CA-RF01-02, que pide solo «Hola, <nombre>».

### CA-RNF05-36 — La lista provisional de botones desaparece del Inicio

- **Dado** una sesión activa, en móvil, con la hoja «Más» cerrada y sin haber tocado «+»
- **Cuando** el usuario está en el Inicio
- **Entonces** en móvil no ve «Registrar ingreso», «Registrar egreso», «Movimientos», «Meta de ahorro», «Mis tarjetas», «Mis préstamos», «Presupuesto», «Ingresos recurrentes», «Seguridad social», «Mis categorías» ni «Mi perfil», y en pantalla no hay ningún enlace y el único botón es el «+» de la barra. En escritorio no ve «Registrar ingreso», «Registrar egreso», «Mis tarjetas», «Mis préstamos» ni «Mi perfil»; cada una de las diez secciones aparece una sola vez como enlace (el de la barra lateral) y los únicos botones son «Ingreso», «Egreso» y «Cerrar sesión» de la barra.

---

## Ninguna pantalla queda sin acceso

### CA-RNF05-37 — Todas las rutas de la lista provisional siguen alcanzables

- **Dado** una sesión activa
- **Cuando** el usuario recorre solo la navegación (en móvil: barra inferior, hoja «Más» y hoja de «+»; en escritorio: la barra lateral)
- **Entonces** llega a Movimientos, Reportes, Tarjetas, Préstamos, Presupuesto, Meta de ahorro, Mis categorías, Ingresos recurrentes, Seguridad social, Perfil y al registro de ingreso y de egreso. Nuevo préstamo, Avance de efectivo y los límites del presupuesto se siguen alcanzando desde los botones de Préstamos, Tarjetas y Presupuesto, que ya cubren las pruebas de esas pantallas.

> Cambia en el paquete #125: en escritorio, tras abrir el registro de ingreso o de egreso, se vuelve con «Cancelar» (CA-RNF05-147), no con «Cerrar». El caso móvil (hoja de «+») conserva «Cerrar».

### CA-RNF05-38 — Seguridad social se alcanza desde la hoja «Más» y desde la barra lateral

> D1

- **Dado** una sesión activa
- **Cuando** el usuario toca «Seguridad social» en la hoja «Más» (móvil) o en la barra lateral (escritorio)
- **Entonces** queda abierta la pantalla Seguridad social («/contributions»). La pantalla Ingresos recurrentes no lleva ningún enlace «Seguridad social».

### CA-RNF05-39 — Las pantallas existentes funcionan dentro del envoltorio

- **Dado** una sesión activa, con la respuesta de error del backend (cada pantalla muestra su estado de error)
- **Cuando** el usuario abre cada una de las pantallas existentes dentro de la navegación
- **Entonces** cada una muestra su título y su estado, igual que sin la navegación, y las pruebas existentes de cada pantalla siguen pasando. Que la navegación no tape sus botones (en móvil el contenido termina por encima de la barra inferior) lo revisa la puerta B.

### CA-RNF05-40 — Las secciones de la barra visible no traen flecha de volver

> D2

- **Dado** una sesión activa
- **Cuando** el usuario está, en móvil, en el Inicio, Movimientos o Reportes; o, en escritorio, en cualquier entrada de la barra lateral (Inicio, Movimientos, Reportes, Mis categorías, Meta de ahorro, Mis tarjetas, Mis préstamos, Presupuesto, Ingresos recurrentes o Seguridad social)
- **Entonces** no ve el botón «Volver» (la flecha ‹) en la cabecera de esa pantalla.

### CA-RNF05-41 — Las demás pantallas conservan su flecha de volver

> D2

- **Dado** una sesión activa
- **Cuando** el usuario está, en móvil, en Mis tarjetas, Mis préstamos, Presupuesto, Mis categorías, Meta de ahorro, Ingresos recurrentes o Seguridad social; o, en móvil y en escritorio, en el Perfil, el detalle de una tarjeta, sus cargos fijos, el detalle de un préstamo o los límites del presupuesto
- **Entonces** ve el botón «Volver». En Nuevo préstamo y Avance de efectivo, en móvil y en escritorio, ve el botón «Cerrar» de su flujo (✕), como hoy.

---

## Casos agregados en la revisión (puerta A)

### CA-RNF05-42 — Si la sesión vence con la app abierta, se ve el login sin barras ni hoja

- **Dado** una sesión activa, en móvil, con la hoja «Más» abierta
- **Cuando** la sesión vence sola (la prueba la arma con 10 s de margen y no espera de verdad: el router de prueba usa temporizadores falsos), o el backend responde 401 a una llamada autenticada
- **Entonces** el usuario ve el login («Continuar con Google») y no ve ninguna barra ni la hoja.

### CA-RNF05-43 — Al volver a entrar, la hoja «Más» no reaparece abierta

- **Dado** que el usuario cerró la sesión con la hoja «Más» abierta
- **Cuando** vuelve a entrar con Google
- **Entonces** ve el Inicio con la barra inferior y la hoja cerrada (no ve «Cerrar sesión» ni los grupos de la hoja).

### CA-RNF05-44 — Mis tarjetas → detalle → Volver → de vuelta en Mis tarjetas

- **Dado** una sesión activa, en móvil, en Mis tarjetas abierta desde la hoja «Más»
- **Cuando** el usuario abre el detalle de una tarjeta y toca «Volver»
- **Entonces** vuelve a Mis tarjetas («/cards»), con «Más» seleccionada y sin hoja abierta.

### CA-RNF05-45 — La pantalla de ruta inexistente no lleva barras

- **Dado** una sesión activa, en móvil y en escritorio
- **Cuando** el usuario abre una ruta que no existe
- **Entonces** ve «Esta pantalla no existe.» con «Volver al inicio» y no ve ninguna barra.

### CA-RNF05-46 — Tras registrar y volver con «Cerrar», la hoja de «+» queda cerrada

- **Dado** una sesión activa, en móvil, que abrió el registro desde la hoja de «+»
- **Cuando** el usuario toca «Cerrar» en el registro
- **Entonces** vuelve a la pantalla anterior («/») y no ve «Registrar ingreso» ni «Registrar egreso».

---

### CA-RNF05-47 — La navegación sale en inglés cuando el dispositivo está en inglés

> Agregado en la puerta A. Pendiente de aprobación (decisión D11, textos en inglés propuestos).

- **Dado** una sesión activa y el dispositivo en inglés
- **Cuando** el usuario ve la barra inferior, abre la hoja de «+» y la hoja «Más» (móvil), o ve la barra lateral (escritorio)
- **Entonces** todos los textos de la navegación salen en inglés (ver D11) y no queda ninguno de los textos en español de estos criterios.

## Flecha de volver (#99)

Estado: Aprobado (2026-12-23, decisiones D1 a D4 del arquitecto por delegación del desarrollador). Issue #99, modo ligero.

Hoy el botón «Volver» (el glifo ‹, componente `BackArrow`) solo mide lo que mide el glifo más un margen de toque de 12; su objetivo táctil queda por debajo de los 44 px que pide CLAUDE.md 5.2.

- **D1 — Decidido.** El botón mide al menos 44 × 44 px por sí mismo (clases `min-h-11` y `min-w-11`, 2,75 rem = 44 px) con el glifo centrado, sin depender del margen de toque (`hitSlop`).
- **D2 — Decidido.** No cambian el nombre accesible («Volver»), el rol (botón), la posición ni el comportamiento (vuelve a la pantalla anterior; se desactiva cuando la pantalla lo pide; solo aparece donde corresponde según CA-RNF05-40 y 41).
- **D3 — Decidido.** El alcance es solo esta flecha. Otros controles con margen de toque (selector de mes, calendario) son otro paquete.
- **D4 — Decidido.** Testing Library no mide píxeles: se prueba el contrato de las clases del botón (`min-h-11`, `min-w-11`, `items-center` y `justify-center`), que son las que fijan los 44 px y el centrado. Las pruebas leen las clases que la aplicación le da al botón «Volver» (se observa lo que se le pasa al botón al dibujarlo, no su estructura interna).

Numeración: la sección de íconos (#97) usa CA-RNF05-48 a 54; estos criterios empiezan en el 55 para no chocar cuando se junten las dos ramas.

### CA-RNF05-55 — El botón «Volver» tiene un objetivo táctil de al menos 44 × 44

- **Dado** una sesión activa, en móvil, en una pantalla con flecha de volver (Mis tarjetas, Mis préstamos, Presupuesto, Mis categorías, Meta de ahorro, Ingresos recurrentes, Seguridad social)
- **Cuando** el usuario ve la cabecera
- **Entonces** el botón «Volver» lleva las clases `min-h-11` y `min-w-11` (44 × 44 px como mínimo) y centra su glifo (`items-center` y `justify-center`), y ya no depende de un margen de toque agregado (`hitSlop`) para llegar a 44 px.

### CA-RNF05-56 — Lo mismo en las pantallas de detalle y de formulario, en móvil y escritorio

- **Dado** una sesión activa en una pantalla de detalle con flecha (Perfil, detalle de tarjeta), en móvil y en escritorio
- **Cuando** el usuario ve la cabecera
- **Entonces** el botón «Volver» cumple CA-RNF05-55.

### CA-RNF05-57 — Conserva su nombre, su rol y su glifo, y sigue llevando atrás

> Ajustado por #160 (CA-RNF05-192): en lugar del glifo ‹ lleva un ícono del juego del proyecto.

- **Dado** el usuario en «Mis tarjetas», a la que llegó desde el Inicio por la hoja «Más», en móvil
- **Cuando** toca el botón «Volver»
- **Entonces** el botón se encuentra por rol «botón» y nombre «Volver», muestra el glifo ‹, y al tocarlo se ve de nuevo el Inicio (la ruta `/`).

### CA-RNF05-58 — No aparece donde no debe

- **Dado** una sesión activa
- **Cuando** el usuario está en Reportes o Movimientos en móvil, o en cualquier sección enlazada por la barra lateral en escritorio (por ejemplo «Mis tarjetas»)
- **Entonces** no hay botón «Volver» (CA-RNF05-40): el cambio de tamaño no lo agrega donde la barra visible ya enlaza la sección.

> Fuera de alcance de estas pruebas (los revisa la puerta B): que el glifo se vea centrado con precisión, su tamaño y que el área de toque real mida 44 px en un dispositivo.

## Íconos de las barras (#97)

Estado: Aprobado (2026-12-22, decisiones del arquitecto D1 a D5 por delegación del desarrollador). Issue #97, modo ligero.

Hasta ahora las barras y la hoja «Más» solo llevaban etiquetas; el Figma pone un ícono donde hoy hay un marcador gris.

- **D1 — Decidido.** Sin dependencias nuevas: un único juego propio de íconos de línea en `components/ui/icon.tsx` (`<Icon name={...} />`). Nombres: `home`, `activity`, `plus`, `reports`, `more`, `categories`, `savings`, `cards`, `loans`, `budget`, `recurring`, `contributions`.
- **D2 — Decidido.** Dónde va cada uno:
  - Barra inferior: `home`, `activity`, `reports` y `more` en sus pestañas, y `plus` dentro del botón redondo central (reemplaza el «+» de texto).
  - Barra lateral: un ícono por cada una de las diez secciones (Inicio = `home`, Movimientos = `activity`, Reportes = `reports`, Categorías = `categories`, Meta de ahorro = `savings`, Tarjetas = `cards`, Préstamos = `loans`, Presupuesto = `budget`, Ingresos recurrentes = `recurring`, Seguridad social = `contributions`).
  - Hoja «Más»: un ícono en las siete filas de pantallas (Mis tarjetas = `cards`, Mis préstamos = `loans`, Presupuesto = `budget`, Meta de ahorro = `savings`, Mis categorías = `categories`, Ingresos recurrentes = `recurring`, Seguridad social = `contributions`). La fila del perfil **no** lleva ícono.
  - No cambian: «+ Ingreso», «− Egreso», «Cerrar sesión» y el usuario de la barra lateral, ni la flecha › de la hoja.
- **D3 — Decidido.** Los íconos son decorativos: el nombre accesible de cada pestaña, enlace y botón **no cambia** y el ícono no se anuncia (oculto a accesibilidad). Cada ícono lleva `testID` `icon-<nombre>` (por ejemplo `icon-home`); las pruebas lo buscan dentro de su elemento, incluyendo los ocultos a accesibilidad.
- **D4 — Decidido.** El color del ícono sigue al estado (seleccionado = color de texto principal, no seleccionado = gris del tema). No se prueba.
- **D5 — Decidido.** No cambian el tamaño táctil, el orden ni las rutas; con el ícono, la etiqueta de texto de cada pestaña sigue visible.

### CA-RNF05-48 — Móvil: cada pestaña de la barra inferior lleva su ícono

- **Dado** una sesión activa, en móvil, en el Inicio
- **Cuando** el usuario ve la barra inferior
- **Entonces** la pestaña «Inicio» contiene el ícono `home`, «Movim.» el ícono `activity`, «Reportes» el ícono `reports` y «Más» el ícono `more`; cada pestaña tiene exactamente un ícono y su etiqueta de texto sigue visible.

### CA-RNF05-49 — Móvil: el botón central lleva el ícono «+», no un símbolo de texto

- **Dado** el mismo caso
- **Cuando** el usuario ve el botón redondo central «Registrar movimiento»
- **Entonces** contiene el ícono `plus` (uno solo) y ya no hay ningún texto «+» suelto en la barra.

### CA-RNF05-50 — Móvil: los nombres, el orden y la selección de la barra no cambian

- **Dado** el mismo caso
- **Cuando** el usuario mira y toca la barra
- **Entonces** las cuatro pestañas se siguen llamando «Inicio», «Movim.», «Reportes» y «Más», en ese orden, con el botón «Registrar movimiento» entre «Movim.» y «Reportes»; «Inicio» está seleccionada; al tocar «Movim.» pasa a ser la seleccionada y se abre `/transactions`; y cada pestaña conserva su mismo ícono, esté o no seleccionada.

### CA-RNF05-51 — Escritorio: cada una de las diez secciones lleva su ícono dentro de su enlace

- **Dado** una sesión activa, en escritorio
- **Cuando** el usuario ve la barra lateral
- **Entonces** el enlace «Inicio» contiene `home`, «Movimientos» `activity`, «Reportes» `reports`, «Categorías» `categories`, «Meta de ahorro» `savings`, «Tarjetas» `cards`, «Préstamos» `loans`, «Presupuesto» `budget`, «Ingresos recurrentes» `recurring` y «Seguridad social» `contributions`; cada enlace tiene exactamente un ícono y siguen en el mismo orden de siempre.

### CA-RNF05-52 — Escritorio: lo que no lleva ícono

> Ajustado por #160 (CA-RNF05-192): el contenido de la pantalla puede tener sus propios íconos; cada ícono de sección sale una sola vez.

- **Dado** el mismo caso
- **Cuando** el usuario ve el resto de la barra lateral
- **Entonces** los botones de la barra lateral (su nombre contiene «Ingreso» y «Egreso»), el enlace del usuario («Ver perfil») y «Cerrar sesión» no llevan ícono, y no hay ningún ícono de la barra inferior (`plus` ni `more`): en escritorio no existe esa barra.

### CA-RNF05-53 — Hoja «Más»: las siete filas de pantallas llevan su ícono y el perfil no

> Ajustado por #160 (CA-RNF05-192): la fila del perfil lleva el ícono de su flecha en lugar de «›».

- **Dado** una sesión activa, en móvil, con la hoja «Más» abierta
- **Cuando** el usuario ve la hoja
- **Entonces** «Mis tarjetas» contiene `cards`, «Mis préstamos» `loans`, «Presupuesto» `budget`, «Meta de ahorro» `savings`, «Mis categorías» `categories`, «Ingresos recurrentes» `recurring` y «Seguridad social» `contributions` (uno por fila); la fila del usuario («Ver perfil»), «Cerrar sesión» y «Cerrar» no llevan ícono; cada fila conserva su título y su subtítulo y sigue llevando a su pantalla.

### CA-RNF05-54 — Los íconos son decorativos: no se anuncian ni cambian los nombres accesibles

> Ajustado por #160 (CA-RNF05-192): los 12 íconos se cuentan sin las flechas que reemplazan a los símbolos de texto.

- **Dado** el Inicio con la barra inferior (móvil), la hoja «Más» abierta (móvil) y la barra lateral (escritorio)
- **Cuando** se consultan por el lector de pantalla (rol y nombre)
- **Entonces** ningún ícono es visible para la accesibilidad (ocultos), y los nombres accesibles son exactamente los de siempre: pestañas «Inicio», «Movim.», «Reportes» y «Más»; botón «Registrar movimiento»; enlaces de la barra lateral con el nombre de la sección; filas de la hoja «Más» cuyo nombre empieza por su título.

> Fuera de alcance de estas pruebas (los revisa la puerta B): el color de cada ícono según su estado (D4), su trazo, tamaño y aspecto, el tamaño táctil y el contraste. Los íconos no tienen texto, así que no cambian los criterios de idioma (CA-RNF05-47).

## Decisión pendiente

- **D11 — Textos en inglés (propuesta, a aprobar).** Los que ya existen en el diccionario: «Reports», «Add income», «Add expense», «Close», «Sign out», «My cards», «My loans», «Budget», «Savings goal», «My categories», «Recurring income», «Social security», «Transactions», «Cards», «Loans». Textos nuevos propuestos:
  - Barra inferior: «Home», «Activity» (para «Movim.»: el nombre completo «Transactions» no cabe en una pestaña de 360 px), «More», y el botón central «Register transaction».
  - Hoja «Más»: «View profile», grupos «Accounts and debts» y «Planning»; subtítulos «Your cards and installment purchases», «What you owe other people», «Fixed expenses and limits», «How much you want to save each month», «Create and edit your categories», «Salary and other automatic income» y «Your health and pension contributions».
  - Barra lateral: «Home», «Categories» y los botones «+ Income» y «− Expense» (el nombre accesible contiene «Income» / «Expense»).

## Sin cubrir

- Los montos del Figma en la hoja «Más» («$ 1.850.000 en deuda», «$ 6.000.000 pendientes», «$ 1.500.000 al mes»): paquete posterior.
- Foto o inicial del usuario en el encabezado (el Figma solo dibuja un círculo gris).
- Presentación de la hoja (arrastre, fondo oscurecido, toque fuera, gesto de cerrar) y que la barra inferior vuelva a verse al cerrar el registro: no se puede observar sin falsos positivos con Testing Library; los revisa la puerta B.
- El marco «Vacío» y los estados del Inicio: paquete 3.3.5.

## Enlaces en la web (#155)

Estado: Aprobado (2026-12-29, por el desarrollador). Issue #155, modo ligero.

- **D1 — Decidido.** La entrada de la vista actual se queda como está (no es un `<a>` con dirección); las pruebas admiten las dos formas.
- **D2 — Decidido.** Ctrl/Cmd+clic en una fila de «Más» no exige que la hoja se cierre ni que siga abierta.
- **D3 — Decidido.** Se aprueba CA-RNF05-183: la barra lateral reemplaza la vista y desde «Más» se puede volver.

En la web, tocar un enlace de la barra lateral, de la hoja «Más» o el nombre al pie de la barra hace que el navegador recargue toda la aplicación, y se pierde lo que está en memoria (por ejemplo el aviso de un envío sin confirmar). La barra inferior y los botones no recargan.

Cómo se prueba: estos criterios solo se ven en el navegador, así que sus pruebas dibujan la barra lateral y la hoja «Más» con react-native-web. «Sin recargar» significa que el clic sobre el enlace (`<a>`) queda cancelado y la vista la cambia la propia app. «Los enlaces» son las diez secciones de la barra lateral, el usuario al pie, y el usuario y las filas de la hoja «Más».

Estos criterios son de navegación: no hay llamada al backend, así que no tienen estado de carga, de error ni vacío.

En Android e iOS nada cambia: lo siguen comprobando las pruebas que ya existen (CA-RNF05-16, 18, 27, 30 y 44, y CA-RF49-07 a 10).

### CA-RNF05-177 — El clic navega sin recargar la app

- **Dado** el usuario en la web, con la barra lateral o la hoja «Más» a la vista
- **Cuando** hace clic en (o toca) un enlace a otra vista
- **Entonces** se abre esa vista sin que el navegador recargue la página.

### CA-RNF05-178 — Enter navega sin recargar la app

- **Dado** el usuario en la web, con el foco en un enlace a otra vista
- **Cuando** pulsa Enter
- **Entonces** se abre esa vista sin que el navegador recargue la página.

### CA-RNF05-179 — Siguen siendo enlaces reales con su dirección

- **Dado** el usuario en la web
- **Cuando** mira un enlace a otra vista (por ejemplo, con el cursor encima)
- **Entonces** es un enlace del navegador (`<a>`) con la dirección de esa vista, por ejemplo «/cards».

### CA-RNF05-180 — Abrir en otra pestaña o ventana sigue funcionando

- **Dado** el usuario en la web
- **Cuando** hace Ctrl+clic, Cmd+clic, Mayús+clic o clic con el botón central en un enlace
- **Entonces** la app no lo intercepta (el navegador abre la pestaña o ventana) y la vista actual no cambia.

### CA-RNF05-181 — El enlace de la vista actual no la vuelve a abrir

- **Dado** el usuario en la vista a la que apunta el enlace (barra lateral, usuario al pie o fila de «Más»)
- **Cuando** hace clic en él
- **Entonces** no se recarga la página, se queda en la misma vista, no se apila otra en el historial y, si era la hoja «Más», se cierra (CA-RF49-08 y 09 en la web).

### CA-RNF05-182 — La hoja «Más» se cierra al navegar

- **Dado** la hoja «Más» abierta en una ventana angosta del navegador
- **Cuando** el usuario elige su nombre o una fila
- **Entonces** la hoja se cierra y se ve la vista elegida, sin recargar.

### CA-RNF05-183 — El historial queda como en el teléfono

- **Dado** el usuario en la web
- **Cuando** navega con un enlace
- **Entonces** desde la barra lateral la sección nueva reemplaza a la anterior (no se acumulan), y desde la hoja «Más» puede volver con un solo paso a la vista de la que salió.
