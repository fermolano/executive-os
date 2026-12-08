# Especificación Modular — M6: Quién es Quién, Organigrama y Recordatorios Humanos

**Ruta:** `/personas`  
**Tablas:** `personas`, `interacciones_persona`, `recordatorios_persona` (eje transversal conectado a M2, M3, M4 y M5).

---

## 1. Propósito
Construir una memoria relacional y estructural viva de todas las personas con las que interactúas (reportes directos, equipos bajo su cargo, junta directiva, clientes, proveedores y personal de soporte), logrando tres objetivos:
1. **Nunca olvidar un nombre o detalle humano:** Buscar por rasgos sueltos (*"la señora del café"*, *"vive lejos"*, *"ciclismo"*).
2. **Entender el organigrama real:** Conocer niveles jerárquicos, cargos y líneas de reporte de cualquier empresa para ejecutar el **Briefing de Reunión en Cascada**.
3. **Cuidar los detalles humanos a tiempo:** Alertar cumpleaños y recordatorios relacionales específicos antes de que pasen.

---

## 2. Dos Vistas Principales en `/personas`

### Vista 1: Directorio Inteligente
* **Buscador Semántico + Descriptores:** Ejecuta `buscar_personas_semantico` buscando simultáneamente en `nombre`, `apodos_descriptores`, `cargo`, `area`, `datos_clave`, `resumen_personal` y embeddings. Resalta el motivo de la coincidencia.
* **Filtros:** Categoría (`Reporte directo`, `Junta Directiva`, `Equipo/Soporte`, `Proveedor`, `Cliente`, `Aliado/Externo`), Área y Nivel jerárquico.
* **Botones de cabecera:** `+ Nueva Persona`, `+ Nuevo Recordatorio`, `Importar Organigrama / Cumpleaños (CSV o PDF/Foto)`.

### Vista 2: Organigrama Interactivo (Árbol Jerárquico)
* Renderiza el árbol completo a partir de `jefe_id` y `nivel_jerarquico` (`0` Junta → `1` Gerencia General → `2` Direcciones → `3` Gerencias → `4` Jefaturas → `5` Analistas).
* Cada nodo muestra: Nombre, Cargo, Área, contador de reportes directos y pequeños indicadores de alertas (semáforo estratégico M3 / delegados vencidos M5 / cumpleaños pronto).
* Permite reasignar `jefe_id` o `cargo` directamente si cambia la estructura de la empresa (o dictando en la Barra Dual: *"Laura ahora le reporta a José como Gerente de Compras"*).

---

## 3. Ficha 360° de Cada Persona (4 Pestañas / Bloques Claros)

Al hacer clic en cualquier persona (o consultarla desde la Barra Dual):

1. **Bloque 1 — Prioridades Estratégicas (visible para Reportes Directos):**
   * Sus 3–5 prioridades estratégicas (M3), vínculo a prioridad de empresa, semáforo de foco y fecha de última revisión estratégica.
   * Botón **"Registrar revisión estratégica"** y botón **"+ Agregar prioridad"**.
2. **Bloque 2 — Operativo Directo (M2 · M4 · M5):**
   * Preguntas abiertas por hacerle (M2) con clic directo para responder.
   * Asuntos delegados a esa persona (M5) con semáforo y botón de seguimiento.
   * Tus pendientes personales hacia esa persona (M4).
3. **Bloque 3 — Radar de su Equipo en Cascada (si tiene reportes en el organigrama):**
   * Interruptor **`Incluir equipo en cascada`** (activo por defecto).
   * Llama a `obtener_briefing_cascada(persona_id, true)`:
     * **Reportes directos (N+1):** Muestra **todos** sus ítems abiertos (M2, M4, M5), cumpleaños próximos, recordatorios y última nota personal.
     * **Reportes indirectos (N+2+):** Muestra únicamente **alertas críticas** (M5 vencidos, M4 prioridad Alta, M2 críticas, cumpleaños $\le 7$ días o recordatorios pendientes), con botón **"Expandir árbol completo"**.
4. **Bloque 4 — Quién es Quién y Recordatorios Humanos:**
   * Apodos/descriptores, cumpleaños (con días faltantes), chips de `datos_clave`, línea de tiempo de `interacciones_persona` y caja rápida `"+ Agregar dato personal"`.
   * Lista de `recordatorios_persona` activos (con `✓ Marcar hecho`) y botón **"Generar mensaje personalizado"** (usa sus `datos_clave` para redactar un saludo genuino).

---

## 4. Carga Masiva: Organigrama y Cumpleaños (`POST /api/v1/m6/import`)

Soporta dos vías sin fricción:
1. **Archivo CSV / Excel:** Carga masiva con columnas estándar (ver plantillas en `docs/07_GUIA_CONSTRUCCION_Y_ENV.md`). Si una fila incluye `reporta_a` con el nombre de un jefe, el importador resuelve primero todas las personas y en una segunda pasada enlaza automáticamente `jefe_id` y marca `es_reporte_directo = true` para quienes reportan a Nivel 1.
2. **Organigrama en PDF o Imagen (desde M1 o M6):** El LLM multimodal extrae la lista de personas, cargos, áreas y relaciones `reporta_a`, muestra una vista previa editable y, al aprobar, crea o actualiza el árbol completo en `personas`.

---

## 5. Recordatorios Relacionales (`recordatorios_persona`)
* **Diferencia frente a M4:** Captura detalles humanos y fechas significativas (*"preguntar por cirugía de su hijo el miércoles"*, *"aniversario de 5 años en la empresa"*), sin contaminar tus pendientes operativos.
* **Opciones:** Fecha objetivo, días de anticipación (`0`, `1` o `3` días antes) y recurrencia (`Unico` o `Anual`).
* **Visibilidad:** Aparecen automáticamente en `Hoy`, en la Ficha 360° y en `/briefing-agente` (6:30 AM).

---

## 6. Criterios de Aceptación (DoD)
* Cargar un CSV de 10 personas con columna `reporta_a` genera automáticamente el árbol jerárquico en la vista Organigrama.
* Buscar `"señora del café"` o `"lejos de la clínica"` devuelve el perfil exacto aunque el nombre real no contenga esas palabras.
* Abrir la ficha de un director con 2 reportes directos y 1 indirecto muestra en cascada todos los pendientes de los directos y las alertas vencidas/cumpleaños del indirecto.