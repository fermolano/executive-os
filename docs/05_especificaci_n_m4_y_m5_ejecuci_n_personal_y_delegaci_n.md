# Especificación Modular — M4 (Mis Pendientes) y M5 (Asuntos Delegados)

**Rutas:** `/pendientes` (M4) y `/delegados` (M5)  
**Tablas:** `pendientes`, `delegados` (conectadas a `personas` y `prioridades_estrategicas`).

---

## 1. Propósito
Separar con total nitidez lo que **solo tú puedes hacer** (M4) de lo que **ya transferiste al equipo pero debes controlar** (M5), permitiendo mover tareas de M4 a M5 en un solo clic y redactar seguimientos claros sin microgestión.

---

## 2. Módulo 4: Mis Pendientes (`/pendientes`)

### Campos y Reglas
* `titulo`, `notas`, `fecha_limite`, `prioridad` (`Alta` / `Media` / `Baja`), `persona_id` (opcional, si involucra a alguien), `prioridad_id` (vínculo estratégico M3), `estado` (`Pendiente` / `En progreso` / `Completado` / `Delegado`).
* **Orden por defecto:** Vencidos primero → Hoy → Prioridad Alta → Fecha ascendente.
* **Filtro clave:** Botón **"Solo foco crítico"** (muestra únicamente `prioridad = 'Alta'` o `fecha_limite <= hoy`).
* **Acciones por ítem:**
  * Checkbox para marcar completado (`completado_at = now()`).
  * Botón **"Delegar →"** que abre modal ligero pidiendo: Responsable (`persona_id`), `fecha_limite` y `fecha_checkin`.

### Transacción de Delegación (`POST /api/v1/m4/delegate`)
1. Inserta nuevo registro en `delegados` copiando `titulo` → `tarea`, `prioridad_id`, y guardando `pendiente_origen_id`.
2. Marca el pendiente original en `pendientes` con `estado = 'Delegado'` (preserva trazabilidad histórica sin duplicarlo en pendientes abiertos).

---

## 3. Módulo 5: Asuntos Delegados (`/delegados`)

### Campos y Reglas
* `tarea`, `persona_id` (responsable obligatorio), `fecha_limite` (obligatoria), `fecha_checkin` (fecha intermedia de verificación antes del vencimiento), `prioridad_id` (opcional M3), `estado` (`A tiempo` / `Próximo` / `Vencido` / `Completado` / `Cancelado`), `notas_seguimiento`.
* **Cálculo automático de semáforo diario (al consultar o al abrir):**
  * Si `estado` no es `Completado`/`Cancelado`:
    * `fecha_limite < hoy` → **`Vencido`** (rojo).
    * `fecha_limite <= hoy + 2 días` o `fecha_checkin = hoy` → **`Próximo`** (ámbar).
    * En otro caso → **`A tiempo`** (índigo/verde).
* **Filtros:** Por **Responsable** (incluyendo opción *"Solo reportes directos"*), por **Semáforo** y por **Prioridad Estratégica**.
* **Visualización adaptativa:** Tabla limpia en PC; tarjetas compactas en móvil.

### Generador de Seguimiento en 1 Clic
Cada asunto delegado incluye el botón **"Seguimiento"**, que abre un modal con dos borradores listos para copiar (editables):
1. **Correo ejecutivo:** Asunto claro, fecha comprometida, solicitud breve de estatus y pregunta de desbloqueo (*"¿necesitas alguna decisión de mi parte?"*).
2. **WhatsApp corto:** Directo, cordial y accionable.

---

## 4. Criterios de Aceptación (DoD)
* Delegar un pendiente desde M4 desaparece de la lista abierta de M4 y aparece inmediatamente en M5 bajo el responsable seleccionado y en su Ficha 360° (M6).
* Un asunto delegado cuya `fecha_limite` sea ayer aparece automáticamente como `Vencido` en M5, en `/hoy` y en `/briefing-agente`.
* El modal de seguimiento permite alternar entre correo y WhatsApp y copiar el borrador al portapapeles en 1 clic.