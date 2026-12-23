# Criterios de aceptación — Escritorio de Préstamos (lista con total y botón en la cabecera) · issue #114

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #114, modo ligero.

Cumple RNF-05 (la misma interfaz en web de escritorio, Android e iOS) y RNF-04 (lenguaje cotidiano). Diseño: Figma «Aequo — Design System», marco «Préstamos — Escritorio (real, tabla + panel lateral)» (136:345); captura en `docs/ui/figma/loans-desktop-136-345.png`.

**Numeración:** serie CA-RNF05, desde el 92 (59 a 69: Movimientos; 70 a 82: Categorías; 83 a 91: Tarjetas).

Hoy «Mis préstamos» es una columna de móvil de 420 px: sobre la lista, la tarjeta «Debes en total» (solo si hay préstamos); una fila por préstamo (acreedor, interés y cantidad, saldo); el botón punteado «+ Registrar préstamo» y, si hay préstamos, la nota del dinero recibido. El contenido y el comportamiento (`06-prestamos.md`, CA-RF34; `06-abonos.md`) **no cambian**: aquí solo se dice dónde se ven en escritorio.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** En escritorio (768 px o más) la cabecera va en una fila: el título «Mis préstamos», el bloque «Debes en total» con su importe (el mismo de hoy, solo si hay préstamos, con el mismo nombre accesible «Debes en total, $ …») y, a la derecha, el botón de registrar. Su nombre accesible es el texto actual de la app, «+ Registrar préstamo» (el Figma lo llama «+ Nuevo préstamo»; se conserva el texto que ya existe y ya prueban CA-RF34-F09). Al tocarlo se navega a `/new-loan`. Debajo, los préstamos en un panel (cada fila igual que hoy; tocarla abre su detalle) y la nota del dinero recibido si hay préstamos.
- **D2 — Decidido.** En escritorio no hay botón punteado al final ni el total dentro de la lista: el total aparece **una sola vez**, en la cabecera, y «+ Registrar préstamo» también una sola vez, en la cabecera (antes de las filas).
- **D3 — Decidido.** Los estados cargando, vacío («Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero.») y error con «Reintentar» no cambian y también se ven en escritorio (sin total si no hay datos). El botón de la cabecera está en el estado vacío y no durante la carga ni con el error (igual que hoy el punteado).
- **D4 — Decidido.** En móvil (360 px) nada cambia: columna, total sobre la lista y botón punteado al final.
- **D5 — Decidido.** Sin panel lateral y sin ventana modal en este paquete.
- **D6 — Decidido (fuera de alcance).** El detalle embebido en un panel y el historial de abonos bajo la lista del Figma no se hacen. Tampoco se prueban medidas ni colores.

## Escritorio

### CA-RNF05-92 — Con préstamos se ve la cabecera con el total y el botón, las filas y la nota, sin botón punteado

- **Dado** una sesión activa, en escritorio (1280 px), con los préstamos de «Bancolombia» y «Papá» y un total de $ 1.570.000
- **Cuando** el usuario abre «Mis préstamos»
- **Entonces** ve, en este orden, el título «Mis préstamos», «Debes en total» con «$ 1.570.000» y el botón «+ Registrar préstamo»; después una fila por préstamo en el orden del backend, y al final la nota «El dinero que te prestan cuenta como dinero recibido, no como ingreso propio.»
- **Y** «Debes en total» y «+ Registrar préstamo» aparecen cada uno una sola vez, y el bloque del total se anuncia como «Debes en total, $ 1.570.000».

### CA-RNF05-93 — Tocar un préstamo abre su detalle

- **Dado** la lista en escritorio
- **Cuando** el usuario toca la fila «Papá»
- **Entonces** se navega una sola vez al detalle con su identificador y su nombre.

### CA-RNF05-94 — «+ Registrar préstamo» abre el registro

- **Dado** la lista en escritorio, con o sin préstamos
- **Cuando** el usuario toca «+ Registrar préstamo»
- **Entonces** se navega una sola vez a `/new-loan`.

### CA-RNF05-95 — Sin préstamos se invita a registrar el primero, sin total ni nota

- **Dado** el usuario sin préstamos, en escritorio
- **Cuando** abre «Mis préstamos»
- **Entonces** ve «Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero.» y el botón «+ Registrar préstamo» (una sola vez), y no ve «Debes en total», ninguna fila ni la nota.

### CA-RNF05-96 — Los estados de carga y de error se ven también en escritorio

- **Dado** «Mis préstamos» en escritorio
- **Cuando** los préstamos están cargando, o la consulta falla
- **Entonces** ve, respectivamente, «Cargando tus préstamos» (con el título y sin total, filas ni botón de registrar), o el aviso «No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.» con «Reintentar», que vuelve a consultar y muestra la lista con su total.

## Móvil: no cambia

### CA-RNF05-97 — En móvil el total va sobre la lista y el botón punteado al final

- **Dado** «Mis préstamos» en móvil (360 px), con préstamos
- **Cuando** el usuario la ve
- **Entonces** «Debes en total» aparece una vez, antes de las filas; «+ Registrar préstamo» aparece una vez, después de las filas, y la nota después del botón.

## Fuera de alcance de estas pruebas (los revisa la puerta B)

Las medidas (que el título, el total y el botón estén en la misma fila y el botón a la derecha), el fondo del panel, los colores y lo dicho en D6.
