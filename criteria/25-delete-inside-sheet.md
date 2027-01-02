# Criterios de aceptación — 25. Confirmar dentro de la hoja (issue #181)

Estado: Borrador

En iPhone no se puede eliminar desde una hoja: se toca «Eliminar cargo fijo» y la pregunta no aparece. La causa probable (sin verificar en un dispositivo) es que la confirmación se abre como una segunda ventana al lado de la ventana de la hoja, y iOS no la muestra. En las pruebas no se puede imitar iOS, así que se comprueba lo observable: **con una hoja abierta en el móvil, la confirmación está dentro de la ventana de la hoja**.

**Hojas cubiertas** (una prueba por cada una en cada criterio): editar tarjeta, editar cargo fijo, editar compra o avance, límite de categoría, gasto fijo («Quitar de este mes» y «Deshacer el pago»), editar categoría, ingreso recurrente, ahorro del mes («Borrar lo anotado») y editar movimiento. Además, el aviso «Hoy es el día de este ingreso», que se abre sobre la hoja del ingreso recurrente.

**No cambian** (se confirman sobre una pantalla, sin hoja abierta): eliminar un pago del mes de una tarjeta, eliminar un préstamo o un abono, quitar la meta de ahorro, eliminar la cuenta y el aviso de salir sin guardar del registro.

**No cambian los textos.** No hay carga ni vacío nuevos: la confirmación no pide datos al abrirse.

**Revisión manual (no la cubren las pruebas):** en un iPhone, eliminar un cargo fijo de una tarjeta y un movimiento, y ver que la pregunta aparece y que al confirmar se cierra todo.

## RF-06 — Eliminar siempre pide confirmación, también en iPhone

### CA-RF06-219 — La pregunta aparece dentro de la ventana de la hoja

- **Dado** una hoja abierta en el móvil
- **Cuando** el usuario toca el botón de eliminar (o quitar, borrar o deshacer)
- **Entonces** ve la pregunta, «Cancelar» y el botón que confirma dentro de la misma ventana de la hoja, sin una segunda ventana al lado, y todavía no se envía nada

### CA-RF06-220 — «Cancelar» y «atrás» cierran solo la pregunta

- **Dado** la pregunta abierta sobre una hoja
- **Cuando** el usuario toca «Cancelar» o usa «atrás» de Android
- **Entonces** se cierra solo la pregunta, la hoja sigue abierta y no se envía nada

### CA-RF06-221 — Mientras elimina se espera dentro de la hoja

- **Dado** la pregunta abierta sobre una hoja
- **Cuando** el usuario confirma con dos toques seguidos y el backend tarda (arranque de Render)
- **Entonces** se envía una sola solicitud, ve el indicador dentro de la ventana de la hoja, no puede tocar «Cancelar» ni confirmar de nuevo, y «atrás» no cierra nada

### CA-RF06-222 — Si falla, el aviso se ve en la pregunta

- **Dado** la pregunta abierta sobre una hoja y sin conexión con el servidor
- **Cuando** el usuario confirma
- **Entonces** ve el aviso dentro de la pregunta, en la ventana de la hoja, la hoja sigue abierta y puede reintentar

> Reemplazado por CA-RF06-232, 236 y 240 (criteria/26-save-feedback.md): la pregunta se cierra y el fallo sale en una ventana dentro de la ventana de la hoja.

### CA-RF06-223 — Eliminado, o ya estaba eliminado

- **Dado** la pregunta abierta sobre una hoja
- **Cuando** el usuario confirma y el backend elimina o contesta que ya no existe (404)
- **Entonces** la hoja se cierra, la pantalla se vuelve a cargar y no hay aviso de error

### CA-RF06-224 — El lector de pantalla no alcanza lo de la hoja

- **Dado** un lector de pantalla y la pregunta abierta sobre una hoja
- **Cuando** recorre la pantalla
- **Entonces** solo alcanza la pregunta: lo de la hoja queda fuera de su alcance

### CA-RF06-225 — «Hoy es el día de este ingreso» también aparece dentro de la hoja

- **Dado** la hoja de un ingreso recurrente nuevo, completa, con el día de hoy
- **Cuando** el usuario toca «Guardar ingreso recurrente»
- **Entonces** ve el aviso dentro de la ventana de la hoja; «Volver» y «atrás» cierran solo el aviso sin guardar, y «Guardar igual» guarda una sola vez

### CA-RF06-226 — En escritorio todo sigue igual

- **Dado** escritorio, donde la hoja es un panel al lado y no una ventana
- **Cuando** el usuario pide eliminar desde el panel
- **Entonces** la pregunta se abre como una ventana sobre la pantalla y el panel sigue siendo un panel
