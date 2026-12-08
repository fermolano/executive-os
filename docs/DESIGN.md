# Sistema de Diseño — Executive OS

Léelo **antes** de escribir markup, estilos o componentes nuevos. Define cómo se ve y se comporta Executive OS: un segundo cerebro gerencial **rápido, escaneable y sobrio**, que un gerente general revisa en segundos antes de una reunión o entre dos compromisos.

Este documento tiene dos fuentes, cada una con un papel distinto:

- **Qué hay en cada pantalla:** la propuesta del ejecutivo, plasmada en el prototipo `docs/executive_os_segundo_cerebro_gerencial_v2.html` y en las especificaciones `docs/00`–`07`. Esto incluye los módulos, sus nombres, el orden del briefing, los bloques de la ficha 360° y los flujos. **No se cambia sin consultarlo.** El alcance de la v1 lo define `docs/superpowers/specs/2026-12-07-executive-os-v1-design.md`.
- **Cómo se construye visualmente:** este documento, que define layout, color, tipografía, componentes y movimiento.

Evitamos dos extremos: el "AI design slop" (gradientes, brillos, glassmorphism) y el minimalismo de plantilla (tarjetas con borde para todo, KPIs idénticos, botones píldora).

---

## 1. Principios

1. **Escaneable antes que legible.** El ejecutivo no lee párrafos: escanea nombres, estados y fechas. Nada de texto narrativo en listas.
2. **Cada pantalla responde una pregunta operativa.**
   - Hoy: *"¿Qué requiere mi atención hoy?"*
   - Personas: *"¿Quién es y qué tengo con él o ella?"*
   - Delegados: *"¿Qué se está atrasando?"*
   - Bandeja: *"¿Qué propuso la IA y lo apruebo?"*
3. **Elevación tonal sobre bordes.** Las zonas se separan con contraste de fondo (marco gris frío y lienzo blanco), no con cajas de borde de `1px` alrededor de cada bloque.
4. **Énfasis relativo.** Lo que está al día es neutro. El color se reserva para la **acción principal**, las **alertas reales** (vencido, próximo, cumpleaños de hoy) y lo que **requiere decisión** (capturas por aprobar).
5. **Geometría nítida.** Radios de `6px` a `8px`. Prohibido `rounded-full` en botones de acción y `rounded-xl` en contenedores de datos. Solo los avatares son circulares.
6. **La IA propone, el usuario decide.** Todo lo que viene de la IA se ve como **propuesta** (borde punteado o etiqueta "Propuesta") hasta que se aprueba. Nunca se presenta como dato confirmado.

### Prioridad visual
Cada pantalla se diseña para que el ojo sepa dónde entrar y en qué orden seguir.

- **Una pantalla, una pregunta, un orden de lectura.** Antes de maquetar, escribe la pregunta que responde y el orden en que se lee (por ejemplo: quién es, qué hay para hoy, qué tengo con él o ella, su equipo, datos de contexto).
- **Lo accionable hoy va arriba, agrupado en un solo panel destacado** (fondo sutil y barra de acento a la izquierda). Si no hay nada, el panel no se renderiza: no hay "Hoy" vacío.
- **Estados y fechas junto a su etiqueta.** El contenido de lectura se limita a unos `720px` y se alinea a la izquierda. Se evitan las columnas pegadas al borde derecho en pantallas anchas: el chip o la fecha va justo después del texto que describe.
- **Una acción principal visible.** Las acciones raras o destructivas (desactivar, borrar) van en un menú de desbordamiento con el ícono `MoreHorizontal` de lucide, nunca con el texto `·`.
- **Separar y enfatizar con recursos gráficos, no con texto.** No se usa `·` ni otro carácter como separador: se usan espacio, divisores finos, paneles de fondo sutil, barras de acento, íconos, chips, alineación, peso y tamaño de letra. En `<option>` y asuntos de correo, donde no hay forma gráfica, se usa paréntesis o dos puntos.
- **Títulos en palabras del ejecutivo**, no del sistema: "Contigo", "Su equipo", "Sobre Ana", no "Operativo directo" ni "Equipo en cascada".
- **Estados vacíos cortos y sin consejos.** Dicen qué falta en pocas palabras: "Sin notas.", no "Aún no hay notas. Buen momento para agregar una".

---

## 2. Layout (Workspace Shell)

### Escritorio (`≥ 1024px`)
- **Barra lateral fija de `240px`** sobre `--bg-frame`:
  - **Encabezado:** nombre de la app y, debajo, el nombre del usuario.
  - **Acción principal:** la caja de captura vive en el encabezado del lienzo de Hoy y está disponible en todas las vistas con el atajo `C`. La barra lateral tiene el botón `Anotar` (sólido, color de marca).
  - **Búsqueda rápida:** botón `Buscar ⌘K`, que abre `cmdk`.
  - **Navegación operativa**, en el orden del prototipo, con contador cuando aplica:
    - `Hoy`
    - `Bandeja`, con el número de capturas por aprobar
    - `Personas`
    - `Preguntas`, con el número de abiertas críticas
    - `Pendientes`
    - `Delegados`, con el número de vencidos
  - **Anclado abajo:** `Ajustes` (preferencias, tokens de agentes, registro de accesos, importar CSV) y el perfil. La configuración nunca va dentro de Hoy.
- **Lienzo principal:** hoja blanca (`--bg-surface`) con radio de `10px` en la esquina superior izquierda, flotando sobre `--bg-frame`.
- **Contenedor interno:** ancho máximo de `1200px` y padding de `24px` a `32px`. Dentro del lienzo no se anidan tarjetas: las secciones se separan con `32px` de espacio y divisores `1px solid --border-subtle`.

### Móvil (`< 1024px`)
- **Navegación inferior fija** de 5 ítems con ícono y etiqueta corta, altura mínima de `56px`: `Hoy`, `Bandeja`, `Anotar` (central, destacado), `Personas`, `Más`.
- **Captura en móvil:** pantalla completa con un `textarea` grande, compatible con el dictado de Wispr Flow y con el botón Enviar al alcance del pulgar.
- **Detalles en hojas inferiores** (`vaul`), nunca en modales centrados: la ficha de persona, la edición rápida, la revisión de una captura y el modal "Delegar →".
- **Área táctil mínima** de `44px × 44px`.

### Acciones contextuales
- Prohibido dejar filas de botones sueltos en medio de la pantalla.
- Cada acción vive en el encabezado de la sección que afecta. Por ejemplo, `+ Nueva persona` e `Importar CSV` viven en Personas, no en Hoy.
- En listas, las acciones secundarias (editar, completar, delegar, seguimiento) aparecen al pasar el cursor en escritorio y con el menú de desbordamiento (ícono `MoreHorizontal`) en móvil.

---

## 3. Color

Dirección visual: **ejecutiva sobria**. Neutros fríos más el índigo del prototipo original como color de marca.

### Superficies y neutros

| Token | Valor | Uso |
|---|---|---|
| `--bg-frame` | `#F4F5F7` | Barra lateral y marco exterior |
| `--bg-surface` | `#FFFFFF` | Lienzo principal, popovers, hojas |
| `--bg-subtle` | `#F8FAFC` | Fila en hover, encabezados de tabla, chips neutros |
| `--border-subtle` | `#E5E7EB` | Separadores y bordes de inputs |
| `--border-strong` | `#D1D5DB` | Inputs en hover y focus |
| `--ink-primary` | `#0F172A` | Texto principal y títulos |
| `--ink-secondary` | `#475569` | Metadatos y etiquetas |
| `--ink-muted` | `#94A3B8` | Placeholders, fechas lejanas, inactivos |

### Marca y semántica

| Token | Valor | Uso |
|---|---|---|
| `--brand` | `#4F46E5` | Botón primario, ítem activo de la barra lateral, anillo de foco, enlaces de acción |
| `--brand-hover` | `#4338CA` | Hover del botón primario |
| `--brand-soft` | `#EEF2FF` | Fondo de ítem activo, chip "Propuesta", selección |
| `--status-warn` | `#B45309` | **Próximo** (vence en ≤ 2 días o check-in hoy), cumpleaños en los próximos días |
| `--status-warn-soft` | `#FFFBEB` | Fondo de chip de alerta |
| `--status-danger` | `#E11D48` | **Vencido**, conflictos en la bandeja, errores y acciones destructivas |
| `--status-danger-soft` | `#FFF1F2` | Fondo de chip vencido o de error |
| `--status-ok` | `#047857` | Solo como confirmación puntual (toast de éxito, "Respondida"), nunca como estado de fondo de una lista |

### Semáforos del dominio

| Estado | Tratamiento |
|---|---|
| Delegado *A tiempo* | Chip neutro (`--bg-subtle` / `--ink-secondary`). **Sin color.** |
| Delegado *Próximo* | Chip `--status-warn-soft` / `--status-warn` |
| Delegado *Vencido* | Chip `--status-danger-soft` / `--status-danger` |
| Pendiente prioridad *Alta* | Punto `--status-warn` junto al título. *Media* y *Baja* van sin marca. |
| Pregunta *crítica* | Ícono `AlertCircle` en `--status-danger`, sin fondo |
| Cumpleaños hoy | Chip `--brand-soft` / `--brand` con ícono `Cake` |
| Captura por aprobar | Contador `--brand` en la navegación. Cada acción propuesta lleva borde punteado `--border-strong`. |

### Reglas
- Sin gradientes, sin sombras de color y sin glassmorphism.
- Las sombras se usan solo en elementos flotantes (dropdowns, popovers, toasts, hojas): `0 4px 12px rgba(15, 23, 42, 0.08)`.
- **Un solo botón sólido de marca por vista o sección.** Las acciones secundarias van en blanco con borde `--border-subtle`, o con fondo `--bg-subtle`. Nada de botones *ghost* sin contraste para acciones importantes.
- Contraste mínimo AA (4.5:1) para texto. Por eso `--status-warn` es `#B45309` y no un ámbar más claro.

---

## 4. Tipografía

**Una sola familia: `IBM Plex Sans`**, en pesos `400`, `500`, `600` y `700`, cargada con `next/font/google`. Prohibido Inter, fuentes del sistema como fuente principal y serif decorativas.

### Números y fechas
- Todos los números, fechas y contadores usan **la misma `IBM Plex Sans`** con `font-variant-numeric: tabular-nums` (clase `tabular-nums` de Tailwind). Su cero es limpio y sus dígitos tienen ancho uniforme.
- **Prohibido usar cualquier fuente cuyo cero tenga punto o barra.** Eso excluye IBM Plex Mono, JetBrains Mono, Fira Code y SF Mono, entre otras.
- **Prohibido activar la variante `slashed-zero`** (`font-variant-numeric: slashed-zero` o la feature `zero`).
- Si algún día se necesita mostrar código o un token (por ejemplo, el prefijo `eos_capture_ab12` en Ajustes), se usa IBM Plex Sans en `500` con `tracking-wide`, no una fuente monoespaciada.

### Escala

| Nivel | Tamaño | Peso | Tracking / Line-height | Uso |
|---|---|---|---|---|
| **Título de página** | `22px` | `700` | `-0.02em` / `1.2` | Encabezado del lienzo |
| **Dato protagonista** | `28px` | `700` | `-0.03em` / `1.1` | El número principal de Hoy (p. ej. "3 vencidos") |
| **Título de sección** | `15px` | `600` | `-0.01em` / `1.3` | Encabezados de bloque |
| **Cuerpo / fila** | `14px` | `400` / `500` | `0` / `1.45` | Nombres, títulos de tareas, contenido |
| **Meta** | `12px`–`13px` | `400` / `500` | `0` / `1.4` | Cargo, área, fechas, "hace 3 días" |
| **Encabezado de tabla** | `11px` | `600` | `+0.04em` / `1.2` | Columnas: el único lugar en MAYÚSCULAS |

### Alineación
- **Texto a la izquierda; fechas, días restantes y contadores a la derecha** con `tabular-nums`. Esos dos bordes limpios ordenan la vista sin líneas verticales.
- **Fechas cortas en español:** `9 dic`, `hoy`, `mañana`, `ayer`, `hace 3 días`. La fecha completa aparece en un tooltip.

---

## 5. Patrones clave

### A. Hoy: jerarquía asimétrica (prohibido poner 4 cajas iguales)
- **Arriba:** la caja dual `Anotar | Preguntar`, con su modo visible. Conserva los ids semánticos del prototipo (`eos-dual-input`, `eos-mode-capturar`, `eos-mode-preguntar`, `eos-dual-submit`, `eos-query-result`).
- **Bloque protagonista** (izquierda, ~60%): *lo que requiere atención hoy*, en filas escaneables:
  - delegados vencidos y próximos;
  - pendientes críticos;
  - preguntas críticas.

  Lleva un dato protagonista ("4 asuntos vencidos") y una acción directa en cada fila.
- **Columna secundaria** (derecha, ~40%), con bloques compactos apilados:
  - **Personas hoy:** cumpleaños y recordatorios, con `✓ Hecho`.
  - **Bandeja:** "3 capturas por aprobar", con el enlace `Revisar →`.
- **Estado vacío:** "Nada vencido ni crítico hoy. Buen momento para tus 1-a-1."

### B. Listas y filas (sin párrafos narrativos)
Nunca: *"José Ramírez tiene un asunto delegado que venció ayer sobre el flujo de caja"*. La fila se arma así:

1. **Ancla izquierda:** avatar circular de `28px` con iniciales (`JR`), el nombre en `500` y el cargo en `--ink-muted`.
2. **Qué:** título de la tarea, pregunta o recordatorio en `--ink-primary`, truncado a una línea.
3. **Estado en chip:** `rounded-md`, `px-2 py-0.5`, `text-xs font-medium` (ver semáforos).
4. **Derecha:** fecha corta o días restantes con `tabular-nums`.

### C. Momento estrella: la Bandeja de aprobación
Es el flujo que más importa para confiar en la herramienta.

- **Escritorio, vista dividida:**
  - **Izquierda:** lista compacta de capturas con canal (`App` / `Instinct`), hora y las primeras palabras del texto.
  - **Derecha:** arriba, el texto original completo como cita; debajo, una tarjeta por acción propuesta.
    - Cada tarjeta tiene un ícono de tipo (pregunta, pendiente, delegado, persona, recordatorio, nota) y campos editables en línea.
    - Las de **cerrar o actualizar** muestran **antes → después**: el valor anterior tachado en `--ink-muted` y el nuevo en `--ink-primary`.
    - Las de **persona ambigua** muestran las candidatas para elegir.
    - Las de **conflicto** ("cambió desde la propuesta") llevan chip `--status-danger`.
  - **Acciones:** `Aprobar todo (A)` como único botón sólido, `Descartar (D)` y un checkbox por tarjeta para aprobar solo algunas.
- **Estados de la captura:**
  - `procesando`: esqueleto con el texto "Analizando…".
  - `error`: mensaje claro y botón `Reintentar`.
- **Móvil:** la lista ocupa toda la pantalla y cada captura se revisa en una hoja `vaul`.

### D. Ficha 360° de persona
Pregunta que responde: *"¿Qué tengo que hacer hoy con esta persona?"* Orden de lectura:

1. **Encabezado:** avatar con iniciales correctas, nombre, cargo como texto y área como chip tenue, y "Reporta a" con enlace. La acción principal es `Editar`; `Desactivar` o `Reactivar` viven en el menú `MoreHorizontal`, con su confirmación. El cumpleaños aparece aquí como línea discreta ("Cumpleaños 8 dic") solo si no está cerca.
2. **Hoy** (solo si hay algo): panel de fondo sutil con barra de acento. Cada fila lleva ícono y una línea corta:
   - cumpleaños de hoy o dentro de la ventana de alerta;
   - recordatorios de hoy, vencidos o en su ventana de aviso, con `Hecho` en la misma fila;
   - alertas de su equipo (delegados vencidos o próximos y preguntas críticas de N+1 y N+2), como "{Nombre}, de su equipo: {tarea}" con el semáforo al lado.
3. **Contigo:** preguntas abiertas, delegados con su semáforo y mis pendientes con esta persona, cada uno con su chip o fecha justo después del texto. Vacío: "Sin pendientes, preguntas ni delegados abiertos." Ningún ítem se repite con Hoy.
4. **Su equipo** con contador numérico y un control discreto para ocultar o ver al equipo (activo por defecto).
   - N+1 con todos sus ítems.
   - N+2 en adelante solo con alertas y la acción `Expandir árbol`.
   - Agrupado por persona con sangría, nunca en tabla plana.
5. **Sobre {nombre}:** lista de definición con datos clave (chips con etiqueta), "También le dicen", resumen, recordatorios próximos (los que aún no están en Hoy), línea de tiempo de notas y la caja `+ Agregar dato personal`, con el aviso de no registrar salud ni otros datos sensibles.

El contenido se limita a `720px` y se alinea a la izquierda. La ficha se abre como página en escritorio y como hoja `vaul` en móvil. El resultado de "¿qué tengo con X?" en Hoy usa este mismo componente.

### E. Organigrama
En la v1 es un **árbol indentado**, no un diagrama gráfico.

- Cada nodo muestra nombre, cargo, el número de reportes y puntos de alerta (vencidos, cumpleaños pronto).
- Se puede expandir y colapsar con el teclado.
- El nodo "yo" es la raíz.

---

## 6. Componentes y librerías

No se reinventan interacciones complejas ni se dejan los estilos por defecto de shadcn.

- **Base:** `shadcn/ui` + Tailwind CSS, con `--radius: 0.5rem` para botones y contenedores, y `0.375rem` para inputs y chips.
- **Íconos:** `lucide-react`, con trazo de `1.75px` y tamaño de `16px` a `18px`. Nunca emojis como íconos de interfaz.
- **Toasts:** `sonner`. Son obligatorios al aprobar o descartar una captura, al delegar, al completar, al revocar un token y en los errores.
- **Hojas móviles:** `vaul`.
- **Búsqueda rápida:** `cmdk` con `⌘K` / `Ctrl+K`. Salta a cualquier persona, pregunta o delegado y también abre "Anotar".
- **Atajos de teclado** en escritorio:
  - `C`: capturar;
  - `/`: buscar;
  - `A` / `D`: aprobar o descartar en la Bandeja;
  - `J` / `K`: moverse por las listas.

  Se muestran en tooltips.
- **No se usan** librerías de animación decorativa ni de gráficos en la v1.

---

## 7. Movimiento y accesibilidad

**Regla de oro:** algo se mueve *solo* para confirmar una acción o para mostrar un cambio de estado real.

- **Permitido:**
  - hover en filas (`duration-150`);
  - apertura de hojas (`vaul`) y toasts (`sonner`);
  - una fila que sale de la lista al completarla o delegarla;
  - el contador de la Bandeja cuando cambia.
- **Accesibilidad obligatoria:**
  - Todo elemento interactivo lleva `focus-visible:ring-2 focus-visible:ring-[--brand] focus-visible:ring-offset-2`.
  - Se respeta `@media (prefers-reduced-motion: reduce)`.
  - Todo input tiene un `<label>` visible encima; el placeholder nunca es la única etiqueta.
  - El color nunca es la única señal: cada chip de estado lleva texto ("Vencido") y no solo el color.

---

## 8. Textos y microtexto

- **Español neutro, en segunda persona y con tuteo:** "Tienes 3 capturas por aprobar".
- **Números concretos en vez de adjetivos:** "4 delegados vencidos, el más antiguo hace 6 días", no "Varios asuntos atrasados".
- **Estados vacíos concretos y cortos:** dicen qué falta, sin consejos ni relleno (ver Prioridad visual). Nunca "No hay datos" a secas.
  - Personas vacía: "Aún no hay personas. Importa el organigrama en CSV o captura la primera dictando."
  - Bandeja vacía: "No hay capturas por revisar. Estás al día."
- **Errores claros**, que digan qué pasó y qué hacer: "No pude analizar esta captura (el servicio de IA no respondió). Tu texto quedó guardado; pulsa Reintentar."
- **Para lo que viene de la IA**, verbos de propuesta: "Propone crear…", "Propone cerrar…". Nunca "Creé…" antes de que se apruebe.

---

## 9. Checklist antes de dar por terminada una pantalla

- [ ] **Layout:** ¿usa barra lateral y lienzo blanco en escritorio, y navegación inferior con hojas `vaul` en móvil?
- [ ] **Superficies:** ¿se evitaron tarjetas con borde innecesarias dentro del lienzo?
- [ ] **Geometría:** ¿radios de `6px`–`8px` y ninguna píldora en los botones de acción?
- [ ] **Jerarquía:** ¿queda claro en un segundo cuál es el dato o la acción principal?
- [ ] **Escaneabilidad:** ¿filas en lugar de párrafos, y fechas y contadores con `tabular-nums`, pegados al texto que describen?
- [ ] **Prioridad visual:** ¿la pantalla responde una pregunta, con orden de lectura claro y lo accionable hoy arriba en un solo panel (que no se renderiza si está vacío)?
- [ ] **Ancho de lectura:** ¿el contenido se limita a unos `720px` y los estados y fechas no quedan a 2000px de su etiqueta?
- [ ] **Una acción principal:** ¿hay un solo botón principal visible y lo raro o destructivo va en el menú `MoreHorizontal`?
- [ ] **Sin `·`:** ¿la separación y el énfasis son gráficos (espacio, divisores, chips, íconos) y no con `·` ni otros caracteres?
- [ ] **Voz del ejecutivo:** ¿los títulos usan sus palabras y los estados vacíos son cortos y sin consejos?
- [ ] **Tipografía:** ¿todo en IBM Plex Sans, sin fuentes monoespaciadas ni ceros con punto o barra?
- [ ] **Color:** ¿lo que está al día va en neutro, con color solo para alertas, propuestas y la acción principal?
- [ ] **IA:** ¿todo lo propuesto por la IA se distingue de lo confirmado?
- [ ] **Contexto:** ¿cada acción está en su sección y no flota suelta?
- [ ] **Móvil:** ¿funciona a `390px` sin scroll horizontal y con áreas táctiles de `≥ 44px`?
- [ ] **Feedback:** ¿cada acción de guardar, aprobar o delegar dispara un toast de `sonner` con un mensaje específico?
- [ ] **Contenido:** ¿se respetan los bloques y nombres del prototipo del ejecutivo?
