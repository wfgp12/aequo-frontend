# Criterios de aceptación — Escritorio de Meta de ahorro e Ingresos recurrentes (dos columnas y formulario lateral) · issue #118

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #118, modo ligero.

Cumple RNF-05 (la misma interfaz en web de escritorio, Android e iOS) y RNF-04 (lenguaje cotidiano). Diseño: Figma «Aequo — Design System», marcos «Ahorro — Escritorio (real, 2 columnas)» (142:457) y «Ahorro — Panel lateral: agregar/editar ingreso recurrente» (160:440); capturas en `docs/ui/figma/savings-desktop-142-457.jpg` y `savings-desktop-panel-160-440.jpg`.

**Numeración:** serie CA-RNF05, desde el 107 (98 a 106: Presupuesto).

Hoy «Meta de ahorro» es una columna de móvil (progreso del mes, recomendaciones, formulario de la meta y ahorro anotado) y los ingresos recurrentes viven en otra pantalla, «Ingresos recurrentes», cuyo formulario es una hoja modal. El contenido y el comportamiento (`04-ahorro-meta.md`, `04-ahorro-progreso.md`, `04-recomendaciones.md`, `04-ahorro-real.md` y `07-income-contributions.md`, CA-RF44) **no cambian**: aquí solo se dice dónde se ve cada cosa en escritorio.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** Escritorio = ancho de 768 px o más. En móvil las dos pantallas quedan como hoy (pruebas de no regresión).
- **D2 — Decidido.** «Meta de ahorro» en escritorio: título en la cabecera y dos columnas. Izquierda: panel «Ingresos recurrentes» con su texto de explicación («Se agregan automáticamente cada mes hasta que los desactives.»), una fila por ingreso con su interruptor y el botón «+ Agregar ingreso recurrente». Derecha: la tarjeta «Tu meta este mes» (texto nuevo) con el progreso del mes (mes, «Ahorro de este mes», avance, lo que falta), las recomendaciones y la meta (fijarla, cambiarla o quitarla, con los botones de hoy). El ahorro anotado («Ahorro que has anotado») queda debajo de las dos columnas. Los ingresos recurrentes se piden aquí con la misma consulta que en su pantalla.
- **D3 — Decidido.** El formulario del ingreso recurrente se abre como panel lateral a la derecha, no modal, titulado «Ingreso recurrente», con el botón «Cerrar» (✕). En móvil sigue la hoja.
- **D4 — Decidido.** La ruta «Ingresos recurrentes» se conserva. En escritorio muestra la lista y el mismo panel lateral; en móvil, igual que hoy.
- **D5 — Decidido.** Los diálogos de confirmación (el aviso de «hoy» al reactivar un ingreso, quitar la meta) siguen como ventanas modales.
- **D6 — Decidido.** Estados en escritorio: cargando, vacío (sin ingresos recurrentes queda el botón de agregar; sin meta, el formulario para fijarla) y error con «Reintentar», cada fuente por separado, como hoy.
- **D7 — Decidido (fuera de alcance).** Cambiar reglas de la meta o de los ingresos, y los textos existentes. Texto nuevo (única excepción): el título «Tu meta este mes». Tampoco se prueban medidas ni colores.

## Meta de ahorro en escritorio

### CA-RNF05-107 — Se ven los dos paneles y el ahorro anotado debajo, sin ventana modal

- **Dado** una sesión activa, en escritorio (1280 px), el 17 de septiembre de 2026, con tres ingresos recurrentes, una meta de $ 1.500.000, un ahorro del mes de $ 1.250.000 (83 %) y una recomendación
- **Cuando** el usuario abre «Meta de ahorro»
- **Entonces** ve, en este orden, el título «Meta de ahorro»; el panel «Ingresos recurrentes» (una sola vez) con su texto de explicación, las filas «Salario» ($ 3.500.000), «Arriendo de local» y «Clases particulares» y «+ Agregar ingreso recurrente»; la tarjeta «Tu meta este mes» con «Septiembre 2026», «Ahorro de este mes» «$ 1.250.000», «83%», «Te faltan $ 250.000 para tu meta», «Meta mensual», «Guardar meta» y «Quitar meta»; y al final «Ahorro que has anotado».
- **Y** las recomendaciones («Recomendaciones para tu ahorro» con su mensaje) están dentro de la tarjeta «Tu meta este mes», antes de «Ahorro que has anotado»; no hay ninguna ventana modal ni formulario abierto.

### CA-RNF05-108 — Cada ingreso recurrente trae su interruptor y su estado

- **Dado** la pantalla en escritorio
- **Cuando** el usuario mira el panel «Ingresos recurrentes»
- **Entonces** ve un interruptor por ingreso, encendido en «Salario» y apagado en «Clases particulares» (que dice «Desactivado»), en el orden del backend, y la lista se pidió una sola vez.

### CA-RNF05-109 — Desactivar un ingreso desde el panel funciona como en su pantalla

- **Dado** el panel «Ingresos recurrentes» en escritorio
- **Cuando** el usuario apaga el interruptor de «Salario»
- **Entonces** se envía el cambio de ese ingreso a inactivo, igual que en la pantalla «Ingresos recurrentes», sin abrir ventana modal.

### CA-RNF05-110 — La meta se guarda y se quita como hoy

- **Dado** la pantalla en escritorio, sin meta del mes
- **Cuando** el usuario escribe un monto y toca «Guardar meta»
- **Entonces** no ve «Quitar meta» antes de guardar; se envía la creación con el tipo, el valor y el mes de siempre, ve «Meta guardada.», aparece «Quitar meta» y al tocarlo se abre el diálogo «¿Quitar tu meta de ahorro?» como ventana modal.

### CA-RNF05-111 — Tocar un ingreso abre su formulario como panel lateral

- **Dado** el panel «Ingresos recurrentes» en escritorio
- **Cuando** el usuario toca la fila «Salario»
- **Entonces** ve el panel «Ingreso recurrente» con la descripción «Salario» ya escrita, los botones «Guardar ingreso recurrente» y «Cerrar», y la tarjeta «Tu meta este mes» sigue a la vista; no se abre ninguna ventana modal.

### CA-RNF05-112 — «+ Agregar ingreso recurrente» abre el panel vacío y «Cerrar» lo oculta sin guardar

- **Dado** la pantalla en escritorio
- **Cuando** el usuario toca «+ Agregar ingreso recurrente»
- **Entonces** ve el panel «Ingreso recurrente» con la descripción vacía y sin «Eliminar ingreso recurrente», sin ventana modal.
- **Y** al escribir algo y tocar «Cerrar», el panel desaparece, no se llamó al backend para crear, cambiar ni eliminar y, al abrirlo de nuevo, está vacío.

### CA-RNF05-113 — Guardar un cambio envía solo lo que cambió, cierra el panel y recarga la lista

- **Dado** el panel de «Salario» abierto
- **Cuando** el usuario cambia la descripción a «Sueldo» y toca «Guardar ingreso recurrente»
- **Entonces** se envía una sola actualización de ese ingreso con solo la descripción, el panel se cierra y la lista se vuelve a pedir.

### CA-RNF05-114 — Cada fuente carga y falla por separado

- **Dado** la pantalla en escritorio
- **Cuando** una de sus fuentes está cargando, vacía o falla
- **Entonces**
  - sin ingresos recurrentes: ve «Todavía no tienes ingresos recurrentes…» y el botón «+ Agregar ingreso recurrente», sin interruptores, y la meta se ve igual;
  - mientras cargan los ingresos recurrentes: ve «Cargando tus ingresos recurrentes» sin botón de agregar, y lo demás ya está a la vista;
  - si fallan los ingresos recurrentes: ve «No pudimos cargar tus ingresos recurrentes…» con «Reintentar», que vuelve a pedir solo esa lista y muestra las filas; la meta y el progreso siguen a la vista;
  - si falla el progreso: ve «No pudimos cargar tu progreso de ahorro…» con «Reintentar progreso de ahorro», que pide solo el progreso; los ingresos recurrentes y el formulario de la meta siguen a la vista.

## Ingresos recurrentes en escritorio (la ruta se conserva)

### CA-RNF05-116 — Tocar un ingreso o «+ Agregar» abre el panel lateral

- **Dado** «Ingresos recurrentes» en escritorio
- **Cuando** el usuario toca la fila «Salario», o «+ Agregar ingreso recurrente»
- **Entonces** ve el panel «Ingreso recurrente» (con los datos de «Salario» y «Eliminar ingreso recurrente», o vacío), la lista sigue a la vista y no se abre ninguna ventana modal; «Cerrar» lo oculta sin llamar al backend para crear, cambiar ni eliminar.

### CA-RNF05-117 — Guardar envía lo mismo que hoy y, si falla, el panel sigue abierto

- **Dado** el panel «Ingreso recurrente» nuevo, lleno con «Salario», categoría «Salario», método «Transferencia», monto 3500000 y día 15
- **Cuando** el usuario toca «Guardar ingreso recurrente»
- **Entonces** se envía una sola creación con el cuerpo de siempre y una clave UUID, el panel se cierra y la lista se vuelve a pedir.
- **Y** si el backend responde un error, ve «No pudimos guardar tu ingreso recurrente. Revisa los datos e inténtalo de nuevo.», el panel sigue abierto con lo escrito y no hay ventana modal.

## Aviso de «hoy» y móvil

### CA-RNF05-118 — El aviso de «hoy» sigue siendo modal y en móvil el formulario sigue siendo una hoja

- **Dado** «Ingresos recurrentes» en escritorio, el 18 de diciembre, con «Clases particulares» desactivado y con día 18
- **Cuando** el usuario enciende su interruptor
- **Entonces** ve «Hoy es el día de este ingreso» como ventana modal.
- **Y** en móvil (360 px), «+ Agregar ingreso recurrente» abre la hoja modal «Ingreso recurrente» (con «Volver», no «Cerrar»).

### CA-RNF05-115 — En móvil «Meta de ahorro» queda como hoy

- **Dado** «Meta de ahorro» en móvil (360 px)
- **Cuando** el usuario la abre
- **Entonces** ve el título, «Septiembre 2026», «Ahorro de este mes» y «Guardar meta» en ese orden, y no ve el panel «Ingresos recurrentes», «Tu meta este mes», interruptores ni «+ Agregar ingreso recurrente»; la lista de ingresos recurrentes no se pide.

## Fuera de alcance de estas pruebas (los revisa la puerta B)

Las medidas (dos columnas, panel lateral a la derecha), el fondo gris de los paneles, los colores y lo dicho en D7. Que el texto de recomendación que dice «más abajo» siga siendo cierto en escritorio.

> Pendiente de decisión: el aviso «Todavía no fijaste tu meta de este mes. Hazlo más abajo…» de las recomendaciones dice «más abajo»; en escritorio el formulario queda en la misma tarjeta. No se cambia (D7) y no se prueba.
