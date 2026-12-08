# Especificación Modular — M3: Prioridades Estratégicas (Empresa + Reportes Directos)

**Ruta:** `/prioridades`  
**Tablas:** `prioridades_estrategicas`, `revisiones_estrategicas`.

---

## 1. Propósito
Establecer y proteger el **norte estratégico** en dos niveles complementarios, explícitamente separado de las tareas operativas delegadas (M5):
1. **Nivel Empresa (Tu Foco):** Las prioridades estratégicas clave del negocio ordenadas por foco (`↑ / ↓`), con Impacto y Urgencia (`H/M/L`).
2. **Nivel Reportes Directos (Gobierno del Equipo):** Las 3 a 5 metas/prioridades estratégicas de cada reporte directo, vinculadas a las prioridades de la empresa, para realizar revisiones estratégicas periódicas, detectar desviaciones y recalibrar el foco.

---

## 2. Estructura de Interfaz (3 Vistas dentro de M3)

### Vista A: Prioridades de la Empresa
* Lista numerada (`#1`, `#2`, `#3`...) con **flechas `↑` / `↓`** (y soporte drag-and-drop opcional) que reordenan `orden_posicion` inmediatamente.
* El Top 3 se resalta visualmente porque alimenta el Briefing Matutino (`/hoy` y `/briefing-agente`).
* Badges interactivos de **Impacto (`H / M / L`)** y **Urgencia (`H / M / L`)** editables en 1 clic.
* Indicador de tracción por cada prioridad:
  * Cuántos **reportes directos** tienen metas alineadas a ella.
  * Cuántas preguntas (M2), pendientes (M4) y delegados (M5) están empujándola.

### Vista B: Tablero de Reportes Directos (Alineación Estratégica)
* Cuadrícula o filas desplegables listando automáticamente a todas las personas con `es_reporte_directo = true` en M6.
* Para cada reporte directo muestra:
  * Nombre, cargo, fecha de **última revisión estratégica** (en rojo si supera 30 días).
  * Sus **3 a 5 prioridades estratégicas ordenadas** (`↑ / ↓`), con badge de a qué prioridad de empresa (`#1`, `#2`...) aporta y su **Semáforo de Foco** (`En foco` / `Desviándose` / `En riesgo`).
  * Acciones directas por reporte:
    * **`+ Agregar prioridad`** (para crear una nueva meta estratégica para esa persona).
    * **`Registrar revisión estratégica`** (abre modal para documentar la reunión estratégica, actualizar semáforos y dejar notas de corrección de rumbo).
    * **`Preparar reunión estratégica`** (abre resumen listo para la sesión: prioridades, desvíos, última nota y comparación contra sus delegados tácticos en M5).

### Vista C: Radar de Brechas Estratégicas (Automático)
Alimenta una barra o panel superior ejecutando `detectar_brechas_estrategicas(30)`:
1. **Prioridades huérfanas:** Metas de la empresa que ningún reporte directo tiene asignadas.
2. **Deriva táctica:** Reportes directos que tienen $\ge 3$ tareas delegadas activas en M5 sin relación con ninguna prioridad estratégica.
3. **Cadencia vencida:** Reportes directos con más de 30 días (configurable en `organizaciones.config_json`) sin revisión estratégica registrada.

---

## 3. Reglas de Separación: Prioridad Estratégica (M3) vs. Tarea Delegada (M5)

| Dimensión | Prioridad Estratégica del Reporte (M3) | Tarea Delegada (M5) |
| :--- | :--- | :--- |
| **Horizonte** | Trimestral / Semestral / Anual. | Días o semanas con fecha límite concreta. |
| **Naturaleza** | Resultado de negocio, foco del rol, KPI objetivo. | Entregable específico o acción puntual. |
| **Seguimiento** | Reunión Estratégica periódica (semáforo de foco). | Reunión Operativa / Check-in (semáforo de plazo). |
| **Vínculo** | Puede ser padre de múltiples tareas en M5. | Puede ligarse opcionalmente a una prioridad M3. |

---

## 4. Criterios de Aceptación (DoD)
* Subir la prioridad `#4` de empresa al puesto `#1` con `↑` actualiza `orden_posicion` en Supabase y cambia de inmediato el Top 3 en `/hoy` y `/briefing-agente`.
* Desde la Vista de Reportes Directos puedes editar, reordenar o agregar una prioridad estratégica a un director sin tocar sus tareas delegadas de M5.
* Al registrar una **Reunión Estratégica** con un reporte directo, desaparece su alerta de cadencia vencida y la bitácora queda visible tanto en M3 como en su Ficha 360° en M6.