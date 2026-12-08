# Especificación Modular — M1: Base de Conocimiento, RAG y Motor Numérico Excel

**Ruta:** `/conocimiento`  
**Tablas:** `documentos`, `fragmentos_conocimiento`, `tablas_excel`, `capturas_log`.

---

## 1. Propósito
Centralizar la memoria documental de la empresa (organigramas, planes estratégicos, estados financieros en Excel, actas, minutas, audios y respuestas aprendidas de M2) y convertirla en un **Analista Estratégico y Financiero** que:
1. Responda preguntas documentales citando la fuente exacta (RAG).
2. Ejecute **cálculos numéricos exactos** sobre archivos de Excel (sin aproximaciones de LLM).
3. Extraiga compromisos accionables de minutas y grabaciones hacia M2, M4, M5 y M6.
4. Proponga iniciativas estratégicas enviables con 1 clic al Módulo 3.

---

## 2. Estructura de Interfaz (3 Sub-pestañas Enfocadas)

1. **Documentos y Excel:**
   * Botón **Subir archivo** (soporta `.pdf`, `.docx`, `.xlsx`, `.csv`, `.png/.jpg` y `.m4a/.mp3`).
   * Filtros por tipo/categoría y buscador por título o resumen.
   * Tarjetas con badge `Cálculo Exacto` para hojas de Excel y vista previa tabular integrada.
2. **Aprendidas desde M2:**
   * Feed automático de todas las preguntas respondidas en M2 (muestra área, persona fuente, pregunta original, respuesta y fecha).
   * Etiquetadas como conocimiento interno indexado en RAG.
3. **Analista IA y Minutas:**
   * **Chat Documental + Financiero:** Preguntas en lenguaje natural que muestran citas verificables (`[Fuente: Plan_Estrategico.pdf]` o `[Cálculo Exacto: Estados_Financieros_Q3.xlsx · Hoja P&G]`).
   * **Extractor de Minutas / Audios:** Tarjeta de aprobación en 1 clic tras subir una minuta o grabación.
   * **Generador de Iniciativas:** Botón *"Proponer iniciativas estratégicas"* que devuelve 3–5 propuestas con Impacto/Urgencia sugeridos y botón **"Enviar a M3 →"**.

---

## 3. Pipeline de Ingesta (`POST /api/v1/m1/ingest`)

| Tipo de archivo | Proceso en servidor | Destino en BD |
| :--- | :--- | :--- |
| **PDF / DOCX / Texto** | Subir a Storage privado → extraer texto → generar resumen ejecutivo → dividir en chunks (~800 tokens, overlap 120) → generar embeddings. | `documentos` + `fragmentos_conocimiento`. |
| **Excel (`.xlsx` / `.xls`)** | Subir a Storage → leer cada hoja con `xlsx` → normalizar encabezados y tipos numéricos → almacenar JSON estructurado por hoja + resumen textual en RAG. | `documentos` (`es_tabular = true`) + `tablas_excel` + `fragmentos_conocimiento`. |
| **Imagen (foto de notas / organigrama)** | Subir a Storage → extracción estructurada vía LLM multimodal (OCR semántico). Si se marca como **Organigrama**, dispara propuesta hacia M6. | `documentos` + `fragmentos_conocimiento` (+ propuesta M6 si aplica). |
| **Minuta / Grabación de Reunión** | Si es audio, transcribir → guardar transcripción y resumen en M1 → correr extractor de acuerdos → crear borrador en `capturas_log` (`estado = 'pendiente_aprobacion'`). | `documentos` + `fragmentos_conocimiento` + `capturas_log`. |

---

## 4. Motor Numérico Determinístico para Excel (`POST /api/v1/m1/numeric`)

**Problema a evitar:** Enviar texto plano de un Excel a un LLM produce errores aritméticos en sumas, porcentajes y variaciones en puntos básicos (bps).

**Arquitectura obligatoria en 3 pasos:**
1. **Plan de cálculo (LLM):** El LLM recibe únicamente el **esquema de la hoja** (nombres de columnas, nombres de rubros/filas, unidad monetaria y períodos disponibles) y genera una **especificación estructurada de cálculo** (no el resultado final), por ejemplo:
   ```json
   {
     "documento_id": "uuid",
     "nombre_hoja": "P&G",
     "operaciones": [
       { "tipo": "variacion_pct", "fila": "EBITDA", "col_actual": "Q3_2026", "col_base": "Q3_2025" },
       { "tipo": "margen_pct", "fila_num": "EBITDA", "fila_den": "Ingresos Netos", "col": "Q3_2026" },
       { "tipo": "diferencia_bps", "margen_a": "Q3_2026", "margen_b": "Q3_2025" }
     ]
   }
   ```
2. **Ejecución exacta en TypeScript (Servidor):** Una función pura determinística ejecuta las operaciones matemáticas directamente sobre `tablas_excel.filas_json`, produciendo cifras exactas y tabla de respaldo.
3. **Síntesis ejecutiva (LLM):** El LLM redacta la respuesta gerencial usando exclusivamente los números calculados en el paso 2, adjuntando la tabla/KPIs verificados.

---

## 5. Criterios de Aceptación (DoD)
* Subir un archivo `.xlsx` con un P&G y preguntar la variación porcentual YoY y en puntos básicos (bps) del EBITDA devuelve el valor exacto validado contra fórmula de Excel.
* Subir una minuta crea el borrador de aprobación con ítems separados para M2, M4 y M5 sin insertar nada hasta que el usuario haga clic en **"Aprobar y guardar"**.
* Hacer clic en **"Enviar a M3 →"** sobre una iniciativa sugerida crea el registro real en `prioridades_estrategicas` con `origen = 'Propuesta_IA_M1'`.