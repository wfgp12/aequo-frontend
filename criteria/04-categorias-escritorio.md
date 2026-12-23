# Criterios de aceptación — Escritorio de Categorías (lista + panel lateral) · issue #110

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #110, modo ligero.

Cumple RNF-05 (la misma interfaz en web de escritorio, Android e iOS) y RNF-04 (lenguaje cotidiano). Diseño: Figma «Aequo — Design System», marcos «Categorías — Escritorio (real, tabla + panel lateral)» (134:297) y el panel «Nueva categoría» (165:948); capturas en `docs/ui/figma/categories-desktop-134-297.png` y `categories-desktop-panel-165-948.png`.

**Numeración:** serie CA-RNF05, desde el 70 (el 59 al 69 los reserva el escritorio de Movimientos, #108, `03-movimientos-escritorio.md`).

Hoy «Mis categorías» es una columna de móvil de 420 px con el selector Egresos / Ingresos, las categorías propias y generales y, al tocar una propia o el botón punteado de agregar, una hoja modal («Editar categoría» o «Nueva categoría»). El comportamiento de crear, renombrar y eliminar está en `02-categorias-crear.md` y `02-categorias-gestion.md` y **no cambia**: aquí solo se dice dónde se ve en escritorio.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** En escritorio (ancho de 768 px o más) la pantalla usa el ancho del contenido: cabecera con el título «Mis categorías» (el de siempre), el selector Egresos / Ingresos y a la derecha el botón «+ Nueva categoría» (texto visible con «+»; nombre accesible «Nueva categoría»); debajo, las categorías (secciones «TUS CATEGORÍAS» y «GENERALES», igual que hoy) a la izquierda y, a la derecha, el panel lateral si hay uno abierto. En móvil nada cambia (columna, hojas modales, botón punteado al final de la lista).
- **D2 — Decidido.** En escritorio el botón punteado «+ Nueva categoría de egreso / de ingreso» de la lista no se muestra: lo reemplaza el botón de la cabecera. En móvil sigue igual.
- **D3 — Decidido.** Tocar una categoría propia abre a la derecha el panel «Editar categoría» (mismo título, campo «Nombre», «Guardar», «Eliminar categoría» con la misma confirmación y «Cerrar») en lugar de la hoja modal. Guardar, eliminar, renombrar, los avisos de error y «Esta categoría ya no existe» se comportan igual que hoy; tras guardar o eliminar, el panel se cierra y la lista se recarga.
- **D4 — Decidido.** «+ Nueva categoría» abre a la derecha el panel «Nueva categoría» (tipo según el selector actual, campo «Nombre», «Guardar» y «Cerrar») en lugar de la hoja modal. Crear funciona igual que hoy y, tras crear, el panel se cierra y la lista se recarga. Solo hay un panel abierto a la vez: abrir uno cierra el otro.
- **D5 — Decidido.** Las categorías generales siguen sin abrir nada. Los estados cargando, error con «Reintentar» y vacío no cambian y también se ven en escritorio.
- **D6 — Decidido.** Los paneles no son diálogos modales (no tapan ni bloquean la lista). Los nombres accesibles de campos y botones son los mismos que los de las hojas de hoy: el botón de guardar se llama «Guardar» (tanto al editar como al crear), no «Guardar cambios» ni «Guardar categoría». La confirmación de eliminar sí sigue siendo un diálogo modal.

## Escritorio

### CA-RNF05-70 — Sin panel se ve la cabecera completa y las listas, sin ventana modal ni botón punteado

- **Dado** una sesión activa, en escritorio (1280 px), con categorías propias («Mascotas», «Gimnasio») y generales
- **Cuando** el usuario abre «Mis categorías»
- **Entonces** ve el título «Mis categorías», el selector con «Egresos» y «Ingresos», el botón «Nueva categoría» (con el texto «+ Nueva categoría»), las secciones «TUS CATEGORÍAS» y «GENERALES» con sus categorías y la nota de las generales; no ve ningún panel («Editar categoría» ni «Nueva categoría» como título), ninguna ventana modal ni el botón punteado «+ Nueva categoría de egreso».

### CA-RNF05-71 — Tocar una categoría propia abre el panel «Editar categoría», sin ventana modal

- **Dado** la pantalla en escritorio
- **Cuando** el usuario toca «Mascotas»
- **Entonces** ve a la derecha «Editar categoría» con el tipo «Egreso» fijo, el campo «Nombre» con «Mascotas» y los botones «Guardar», «Eliminar categoría» y «Cerrar»; la lista sigue a la vista; no se abre ninguna ventana modal.

### CA-RNF05-72 — «Cerrar» oculta el panel sin guardar ni eliminar nada

- **Dado** el panel «Editar categoría» abierto y un nombre nuevo escrito
- **Cuando** el usuario toca «Cerrar»
- **Entonces** el panel desaparece, la categoría sigue con su nombre y no se llamó al backend para renombrar ni eliminar; al volver a abrirla, el campo muestra el nombre guardado.

### CA-RNF05-73 — Renombrar envía lo mismo que hoy, cierra el panel y recarga la lista

- **Dado** el panel «Editar categoría» de «Mascotas»
- **Cuando** el usuario escribe «Animales» y toca «Guardar»
- **Entonces** se envía el cambio de nombre de esa categoría («Animales»), el panel se cierra y la lista, vuelta a pedir, muestra «Animales» y ya no «Mascotas».

### CA-RNF05-74 — Si guardar falla, el panel sigue abierto con el aviso de siempre

- **Dado** el panel «Editar categoría» abierto
- **Cuando** el usuario toca «Guardar» y no hay conexión con el servidor
- **Entonces** ve «No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.» como aviso, el panel sigue abierto con lo escrito.
- **Y** si el backend responde que la categoría ya no existe (404), ve «Esta categoría ya no existe.», el panel sigue abierto y la lista se vuelve a pedir (la categoría ya no aparece).

### CA-RNF05-75 — Eliminar pide confirmación; cancelar no elimina; confirmar cierra el panel y recarga

- **Dado** el panel «Editar categoría» de «Mascotas»
- **Cuando** el usuario toca «Eliminar categoría»
- **Entonces** aparece la confirmación «¿Eliminar "Mascotas"?» y todavía no se elimina nada.
- **Y** si toca «Cancelar», la confirmación se cierra, el panel sigue abierto y no se elimina nada.
- **Y** si toca «Eliminar» en la confirmación, se elimina esa categoría, la confirmación y el panel se cierran y la lista ya no muestra «Mascotas».

### CA-RNF05-76 — «+ Nueva categoría» abre el panel «Nueva categoría», sin ventana modal

- **Dado** la pantalla en escritorio, con «Egresos» seleccionado
- **Cuando** el usuario toca «Nueva categoría» de la cabecera
- **Entonces** ve a la derecha «Nueva categoría» con el tipo «Egreso» fijo, el campo «Nombre» vacío y los botones «Guardar» y «Cerrar»; la lista sigue a la vista; no se abre ninguna ventana modal. Con «Ingresos» seleccionado el panel muestra el tipo «Ingreso».
- **Y** «Cerrar» lo oculta sin crear nada.

### CA-RNF05-77 — Crear una categoría cierra el panel y recarga la lista

- **Dado** el panel «Nueva categoría» abierto
- **Cuando** el usuario escribe «Plantas» y toca «Guardar»
- **Entonces** se envía la creación de «Plantas» de tipo egreso (una vez), el panel se cierra y la lista, vuelta a pedir, muestra «Plantas».

### CA-RNF05-78 — Solo hay un panel a la vez

- **Dado** el panel «Editar categoría» abierto
- **Cuando** el usuario toca «Nueva categoría» de la cabecera
- **Entonces** ve «Nueva categoría» y ya no «Editar categoría».
- **Y** si estando el panel «Nueva categoría» abierto toca una categoría propia, ve «Editar categoría» con ese nombre y ya no «Nueva categoría».

### CA-RNF05-79 — Una categoría general no abre nada

- **Dado** la pantalla en escritorio
- **Cuando** el usuario toca una categoría general («Alimentación»)
- **Entonces** no aparece ningún panel ni ventana modal.

### CA-RNF05-80 — Cambiar a Ingresos conserva la cabecera y quita el botón punteado

- **Dado** la pantalla en escritorio
- **Cuando** el usuario toca «Ingresos»
- **Entonces** ve las categorías de ingreso («Freelance», «Salario»), sigue viendo el título, el selector y el botón «Nueva categoría», y no ve el botón punteado «+ Nueva categoría de ingreso».

### CA-RNF05-81 — Los estados de la lista se ven también en escritorio

- **Dado** la pantalla en escritorio
- **Cuando** las categorías están cargando, o la consulta falla
- **Entonces** ve «Cargando tus categorías», o el aviso «No pudimos cargar tus categorías. Inténtalo de nuevo en unos minutos.» con «Reintentar», que vuelve a consultar y muestra la lista; en ningún caso aparece un panel.

## Móvil: no cambia

### CA-RNF05-82 — En móvil siguen las hojas modales y el botón punteado

- **Dado** la pantalla en móvil (360 px)
- **Cuando** el usuario la ve y toca una categoría propia o el botón punteado
- **Entonces** ve el botón punteado «+ Nueva categoría de egreso» al final de «TUS CATEGORÍAS» y no ve el botón «Nueva categoría» de la cabecera; tocar una propia abre la hoja modal «Editar categoría»; tocar el botón punteado abre la hoja modal «Nueva categoría».

## Fuera de alcance de estas pruebas (los revisa la puerta B)

Las medidas exactas (ancho de la lista y del panel, que el título, el selector y el botón estén en la misma fila), el panel gris de fondo, los colores y que el botón de la cabecera esté a la derecha.
