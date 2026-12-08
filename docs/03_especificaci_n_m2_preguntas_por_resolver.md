# Especificación Modular — M2: Preguntas por Resolver

**Ruta:** `/preguntas`  
**Tabla principal:** `preguntas` (conectada a `personas`, `prioridades_estrategicas` y `documentos` en M1).

---

## 1. Propósito
Asegurar que ninguna duda crítica de la curva de aprendizaje en la nueva posición se pierda en cuadernos o chats, facilitar reuniones 1-a-1 filtrando por área o persona, y convertir cada respuesta obtenida en **conocimiento permanente** dentro del Módulo 1.

---

## 2. Campos del Registro

| Campo | Tipo | Obligatorio | Detalle |
| :--- | :--- | :--- | :--- |
| `tema` | Texto corto | Sí | Título rápido para escanear la lista en segundos. |
| `pregunta` | Texto largo | Sí | Detalle exacto de la inquietud a resolver. |
| `area` | Texto (catálogo dinámico) | Sí | Se alimenta de las áreas existentes en el organigrama (M6) más creación libre. |
| `persona_id` | FK `personas` | Opcional | A quién se le hará la pregunta (cruza con Ficha 360° y cascada). |
| `prioridad_id` | FK `prioridades_estrategicas` | Opcional | Vincula la duda con una prioridad estratégica (M3). |
| `es_critica` | Booleano | No (false) | Si es `true`, aparece en `/briefing-agente` y en cascada de nivel N+2. |
| `estado` | Enum | Sí | `Abierta` · `Respondida` · `Archivada`. |
| `respuesta` | Texto largo | Al cerrar | Respuesta documentada tras la conversación. |

---

## 3. Interacciones Clave de la Pantalla

1. **Creación rápida:** Formulario compacto superior (Tema, Pregunta, Área, Persona, Crítica) además de la captura por voz desde la Barra Dual.
2. **Filtros combinables instantáneos:**
   * Chips de **Área** (dinámicos según la organización activa).
   * Selector de **Persona** (ideal al sentarse en un 1-a-1).
   * Pestañas de estado: **Abiertas** (por defecto) | **Respondidas** | **Todas**.
3. **Modal de Lectura y Respuesta (1 clic sobre la tarjeta):**
   * Permite leer/editar la pregunta y escribir o dictar con **Wispr Flow** la respuesta en vivo durante la reunión.
   * Botón principal: **"Guardar respuesta e indexar en M1"**.

---

## 4. Automatización M2 → M1 (`POST /api/v1/m2/answer`)

Al guardar una respuesta no vacía:
1. Actualiza `preguntas`: `respuesta`, `estado = 'Respondida'`, `respondida_at = now()`.
2. Crea (o actualiza si ya existía `documento_m1_id`) un documento en `documentos`:
   * `titulo`: `"[M2 · {area}] {tema}"`
   * `tipo`: `'Respuesta_M2'`
   * `categoria`: `{area}`
   * `resumen`: respuesta resumida + nombre de la persona fuente.
3. Genera el embedding del texto completo (`Tema + Pregunta + Respuesta + Fuente`) e inserta/reemplaza en `fragmentos_conocimiento`.
4. Guarda `documento_m1_id` en la pregunta para mantener sincronización bidireccional si editas la respuesta después.

---

## 5. Criterios de Aceptación (DoD)
* Filtrar por `Finanzas` + `José` muestra únicamente las preguntas abiertas asignadas a él en esa área.
* Responder una pregunta y navegar a `M1 → Aprendidas desde M2` muestra inmediatamente el registro, y una consulta posterior en el Analista IA puede citar esa respuesta.