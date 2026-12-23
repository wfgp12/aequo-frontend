# Criterios de aceptación — Contraste del texto atenuado (issue #98)

Estado: Aprobado (2026-12-22, por delegación del desarrollador en el arquitecto). Paquete #98, modo ligero.

Cumple RNF-06 (accesibilidad básica: contraste adecuado y textos legibles) y la regla 5.2 de CLAUDE.md («contraste AA»).

**Problema:** el texto atenuado del modo claro (`--muted-foreground` de `global.css`, hsl 210 4.9% 48.2%, ≈ #757B81) da 4,28:1 sobre blanco y 3,85:1 sobre la superficie `--muted`, por debajo del mínimo AA para texto pequeño (4,5:1). El texto de las gráficas (`chartColors('light').secondaryText`, también #757B81) tiene el mismo problema. El modo oscuro ya cumple.

## Decisiones

- **D1 — Decidido.** El mínimo es 4,5:1 (WCAG AA, texto normal), en modo claro y en modo oscuro.
- **D2 — Decidido.** Se arregla oscureciendo solo los tokens de texto atenuado del modo claro (`--muted-foreground` y `secondaryText` claro). Las superficies (`--background`, `--card`, `--muted`) y el resto de la paleta no cambian.
- **D3 — Decidido.** Se prueba leyendo los valores reales del repositorio (`global.css` y `lib/utils/theme.ts`), sin dibujar pantallas: la razón de contraste se calcula con la fórmula de WCAG (luminancia relativa de sRGB). Los colores son los de los tokens: si alguien los cambia a uno que no cumple, la prueba falla.

**Convenciones**

- «Modo claro» es el bloque `:root` de `global.css`; «modo oscuro» es el `:root` dentro de `@media (prefers-color-scheme: dark)`.
- Un token HSL se escribe «matiz saturación% luminosidad%» (por ejemplo `210 4.9% 48.2%`).
- Los pares que se miden son los que la app usa de verdad: texto atenuado sobre el fondo, sobre las tarjetas y sobre la superficie atenuada; texto principal sobre el fondo; y el texto del botón amarillo sobre el amarillo.

---

## Texto de la interfaz

### CA-RNF06-01 — El texto atenuado se lee sobre el fondo, las tarjetas y la superficie atenuada (modo claro)

- **Dado** el modo claro
- **Cuando** se compara `--muted-foreground` con `--background`, con `--card` y con `--muted`
- **Entonces** cada razón de contraste es de al menos 4,5:1.

### CA-RNF06-02 — El texto atenuado se lee sobre el fondo, las tarjetas y la superficie atenuada (modo oscuro)

- **Dado** el modo oscuro
- **Cuando** se compara `--muted-foreground` con `--background`, con `--card` y con `--muted`
- **Entonces** cada razón de contraste es de al menos 4,5:1.

### CA-RNF06-03 — El texto principal se lee sobre el fondo (claro y oscuro)

- **Dado** el modo claro y el modo oscuro
- **Cuando** se compara `--foreground` con `--background`
- **Entonces** la razón de contraste es de al menos 4,5:1 en cada modo.

### CA-RNF06-04 — El texto del botón principal se lee sobre el amarillo (claro y oscuro)

- **Dado** el modo claro y el modo oscuro
- **Cuando** se compara `--primary-foreground` con `--primary`
- **Entonces** la razón de contraste es de al menos 4,5:1 en cada modo.

## Gráficas

### CA-RNF06-05 — El texto de las gráficas se lee sobre su fondo (claro y oscuro)

- **Dado** las gráficas en modo claro y en modo oscuro
- **Cuando** se compara `chartColors(modo).secondaryText` con `chartColors(modo).background`
- **Entonces** la razón de contraste es de al menos 4,5:1 en cada modo.

## Comprobación de la calculadora

### CA-RNF06-06 — La calculadora de contraste de las pruebas es correcta

- **Dado** la función que calcula la razón de contraste y convierte los tokens HSL
- **Cuando** se mide blanco contra negro, un color contra sí mismo, y los tokens HSL de blanco, negro y un gris conocido
- **Entonces** blanco contra negro da 21:1, un color contra sí mismo da 1:1 y las conversiones HSL dan los RGB esperados; así una prueba de contraste que pasa no depende de una calculadora equivocada.

## Fuera de alcance

- Color de los íconos, bordes (`--border`, `--input`, `--ring`) y colores de las series de las gráficas: no son texto.
- Texto sobre imágenes y estados de foco: no existen en el paquete.
- Que cada pantalla use el token correcto (el tamaño de los textos, qué se atenúa): lo revisa la puerta B.
