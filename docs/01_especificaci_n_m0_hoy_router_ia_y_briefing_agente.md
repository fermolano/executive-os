# Especificación Modular — M0: Hoy (Centro de Mando), Router IA y `/briefing-agente`

**Ruta principal:** `/hoy`  
**Ruta agente Instinct:** `/briefing-agente`  
**Dependencias:** Lee y escribe sobre los 6 módulos (`M1`–`M6`).

---

## 1. Propósito
Servir como puerta de entrada única de fricción cero para el día a día ejecutivo:
* **En movimiento (Wispr Flow / Instinct):** Capturar cualquier pensamiento, nota humana, pregunta, pendiente o delegación en una sola caja de texto sin elegir módulo primero.
* **Antes de una reunión:** Consultar en lenguaje natural (*"Prepárame la reunión estratégica con José"*, *"¿Cómo se llama la señora del café?"*) y recibir una respuesta 360° en segundos.
* **A las 6:30 AM:** Proveer el Briefing Matutino tanto visualmente en `/hoy` como en formato semántico puro en `/briefing-agente` para que Instinct lo envíe por WhatsApp.

---

## 2. Componentes de la Pantalla `/hoy`

1. **Barra Dual Persistente (presente en el encabezado de toda la app):**
   * Selector de modo: **`Capturar (Dictado)`** vs. **`Preguntar (360°)`**.
   * Atributos HTML semánticos obligatorios para que **Instinct** la opere sin ambigüedad:
     * `id="eos-dual-input"` / `aria-label="Caja de captura o consulta ejecutiva"`
     * `id="eos-mode-capturar"` / `id="eos-mode-preguntar"`
     * `id="eos-dual-submit"`
     * `id="eos-query-result"` (contenedor limpio donde aparece la respuesta 360° para que Instinct la lea).
   * Botón de micrófono opcional (grabación de audio nativa en celular cuando no se usa Wispr Flow).
2. **Bloque Briefing Matutino:**
   * Top 3 Prioridades de la Empresa (M3).
   * Pendientes críticos de hoy y vencidos (M4).
   * Asuntos delegados vencidos o con check-in hoy (M5).
   * Alerta discreta si hay reportes directos sin revisión estratégica $>30$ días (M3) o capturas pendientes de aprobación.
3. **Bloque Destacado: Detalles y Recordatorios de Personas (M6):**
   * Cumpleaños de hoy y próximos 3 días con sus datos personales clave y botón **"Generar mensaje"**.
   * Recordatorios relacionales activos con botones **"✓ Marcar hecho"** y **"Generar mensaje"**.
4. **Cuadrícula de 6 Tarjetas de Navegación (M1–M6):**
   * Cada tarjeta muestra contador activo en vivo y abre la vista enfocada de ese módulo.

---

## 3. Especificación del Router IA (`POST /api/v1/router/capture`)

### Flujo de Procesamiento (4 pasos)
1. **Normalización:** Si entra audio, transcribir a texto; si entra texto (Wispr Flow o Instinct), usar tal cual.
2. **Inyección de Contexto Vivo:** Adjuntar al prompt del sistema:
   * Fecha actual exacta y día de la semana (zona horaria del usuario).
   * Lista compacta de `personas` (`id`, `nombre`, `apodos_descriptores`, `cargo`, `area`, `es_reporte_directo`).
   * Lista de prioridades activas (`id`, `titulo`, `alcance`, `persona_id`).
3. **Clasificación Multi-Intención (Structured Output JSON):**
   Un solo dictado puede producir **N acciones simultáneas** en distintos módulos:
   ```json
   {
     "confianza_global": 0.94,
     "acciones": [
       {
         "modulo": "M5_DELEGADO",
         "persona_id": "uuid-jose",
         "tarea": "Entregar flujo de caja Q1",
         "fecha_limite": "2026-12-11",
         "fecha_checkin": "2026-12-09"
       },
       {
         "modulo": "M6_NOTA_Y_RECORDATORIO",
         "persona_id": "uuid-jose",
         "dato_personal": "Su hija se gradúa el 20 de junio",
         "recordatorio": {
           "motivo": "Felicitarlo por la graduación de su hija",
           "fecha_objetivo": "2027-06-20",
           "recurrencia": "Unico",
           "dias_anticipacion": 1
         }
       }
     ]
   }
   ```
4. **Regla de Confianza (Candado anti-ruido):**
   * Si `confianza_global >= 0.80` y texto corto ($< 500$ caracteres): insertar directo en BD, guardar traza en `capturas_log` (`estado = 'aplicado'`) y mostrar Toast con botón **"Deshacer / Revisar"**.
   * Si `confianza_global < 0.80` o si crea una persona nueva ambigua: guardar en `capturas_log` (`estado = 'pendiente_aprobacion'`) y mostrar tarjeta de confirmación en 1 clic antes de insertar.

---

## 4. Especificación de Consulta 360° (`POST /api/v1/router/query`)

El clasificador de intención de consulta enruta automáticamente a uno de 5 motores:
1. **`REUNION_ESTRATEGICA_PERSONA`:** Detecta frases como *"reunión estratégica con X"*, *"metas de X"*, *"foco de X"*. Devuelve sus prioridades estratégicas (M3), vínculos a prioridades de empresa, estado de foco, última revisión estratégica y posibles desviaciones tácticas.
2. **`REUNION_OPERATIVA_O_CASCADA`:** Detecta *"¿qué temas tengo con X?"*, *"reunión operativa con X"*, *"pendientes de X"*. Llama a `obtener_briefing_cascada(persona_id, true)` y retorna temas directos + cascada de reportes directos e indirectos + datos personales clave.
3. **`BUSQUEDA_DESCRIPTOR_M6`:** Detecta *"¿cómo se llama la señora del café?"*, *"¿quién vive lejos de...?"*. Llama a `buscar_personas_semantico` y entrega nombre, cargo, datos clave y acceso a Ficha 360°.
4. **`ANALISIS_NUMERICO_EXCEL`:** Detecta menciones de cifras, EBITDA, OPEX, ingresos, variaciones o nombres de Excel cargados. Delega al motor determinístico de M1.
5. **`RAG_CONOCIMIENTO_M1`:** Preguntas generales sobre documentos, políticas, actas o respuestas aprendidas de M2. Llama a `buscar_conocimiento_rag` y cita explícitamente cada documento fuente.

---

## 5. Especificación de `/briefing-agente` (Optimizada para Instinct)

* **Propósito:** Lectura en menos de 3 segundos por un agente navegador a las 6:30 AM tras autenticación vía Vault.
* **Reglas técnicas de la vista:**
  * Server Component puro (Server-Side Rendered), sin carga diferida en cliente, sin modales ni animaciones.
  * Estructura de encabezados fijos y texto plano fácil de resumir en WhatsApp en español:
    * `## 1. TOP 3 PRIORIDADES DE LA EMPRESA (M3)`
    * `## 2. PENDIENTES CRITICOS DE HOY Y VENCIDOS (M4)`
    * `## 3. ASUNTOS DELEGADOS EN ALERTA Y CHECK-INS HOY (M5)`
    * `## 4. CUMPLEANOS (HOY Y PROXIMOS 3 DIAS) Y RECORDATORIOS HUMANOS (M6)`
    * `## 5. ALERTAS DE GOBIERNO ESTRATEGICO (REPORTES SIN REVISION >30 DIAS / BRECHAS M3)`
    * `## 6. PREGUNTAS CRITICAS ABIERTAS (M2)`

---

## 6. Criterios de Aceptación (DoD)
* Dictar una frase con 3 intenciones (pregunta + pendiente + dato personal con recordatorio) crea exactamente los 3 registros en sus tablas correspondientes sin duplicar la persona.
* Consultar *"¿qué tengo con [Líder]?"* devuelve tanto los ítems del líder como los de sus reportes directos.
* Acceder a `/briefing-agente` sin sesión redirige a `/login`; con sesión renderiza el resumen completo en HTML limpio en $< 1$ segundo.