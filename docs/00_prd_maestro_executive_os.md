# PRD Maestro — Executive OS (Segundo Cerebro Gerencial)

**Versión:** 1.0 (MVP Construible)  
**Naturaleza:** Aplicación Web Privada (PWA) · Agnóstica a la empresa / industria  
**Propietario:** Uso ejecutivo individual (arquitectura preparada para integración futura con Microsoft Copilot)

---

## 1. Visión y Propósito

**Executive OS** es un sistema operativo gerencial privado diseñado para acelerar la curva de aterrizaje en una posición ejecutiva, mantener foco estratégico propio y del equipo de reportes directos, controlar la ejecución delegada y preservar memoria relacional detallada de cada persona clave.

El sistema resuelve cuatro dolores ejecutivos concretos:
1. **Fragmentación de insumos:** Ideas en movimiento (voz con Wispr Flow), documentos corporativos, estados financieros en Excel, minutas de reuniones y notas humanas terminan dispersos en chats y carpetas.
2. **Desconexión entre estrategia y día a día:** Las reuniones 1-a-1 suelen ser absorbidas por urgencias tácticas, perdiendo visibilidad sobre las prioridades estratégicas de cada reporte directo.
3. **Ceguera jerárquica antes de una reunión:** Al revisar pendientes con un director o gerente, falta visibilidad automática de alertas en su equipo (cascada) y del contexto humano de esas personas.
4. **Memoria relacional frágil:** Recordar nombres, cargos, detalles personales, cumpleaños y seguimientos humanos con decenas de interlocutores (junta, reportes, clientes, proveedores, equipo).

---

## 2. Principios de Diseño y Arquitectura

### 2.1 Diseño 100 % Agnóstico a la Empresa
* Ningún nombre de empresa, área, cargo o estructura organizacional está quemado en código.
* La entidad `organizaciones` permite operar una organización activa (y soportar múltiples entidades o cambios de rol en el futuro sin mezclar datos).
* El organigrama se construye dinámicamente en `personas` mediante relación jerárquica (`jefe_id`, `cargo`, `area`, `nivel_jerarquico`).

### 2.2 Arquitectura de 3 Capas Desacopladas
1. **Capa de Captura y Acceso (Entradas):**
   * Barra dual en `/hoy` optimizada para dictado continuo con **Wispr Flow** (PC y móvil).
   * Carga directa de archivos (PDF, DOCX, Excel `.xlsx`, imágenes de notas, audio de reuniones).
   * Integración con **Instinct** mediante inicio de sesión seguro en Vault (lectura de `/briefing-agente` y uso de la barra dual en `/hoy`).
2. **Capa de Memoria Dual (Supabase):**
   * **Relacional (PostgreSQL):** Tablas estructuradas de los 6 módulos + organigrama recursivo + RLS estricto.
   * **Semántica (`pgvector`):** Embeddings de documentos (M1), respuestas aprendidas (M2→M1) y perfiles/historiales de personas (M6) para búsquedas por descriptores (*"la señora del café"*).
   * **Tabular Determinística (`tablas_excel`):** Hojas de Excel parseadas a filas/columnas exactas para cálculo matemático determinístico (cero alucinaciones numéricas).
   * **Bóveda Documental (Supabase Storage):** Bucket privado cifrado para archivos originales.
3. **Capa de Interfaces y APIs (Humano + Agente + Futuro Copilot):**
   * **Escritorio (PC):** Navegación lateral fija, vistas enfocadas por módulo, tablas, filtros y edición profunda.
   * **Móvil (PWA instalable):** Captura rápida por voz, consultas 360° y briefing diario sobre la misma base de datos.
   * **Agente (`/briefing-agente`):** Ruta HTML semántica limpia para lectura automática diaria de Instinct a las 6:30 AM.
   * **API REST interna (`/api/v1/*`):** Toda la lógica de negocio vive en servicios desacoplados del frontend, dejando listo el puente hacia **Microsoft Copilot Studio / Microsoft Graph** en Fase 2.

---

## 3. Stack Tecnológico

| Capa | Tecnología | Justificación |
| :--- | :--- | :--- |
| **Framework Full-Stack** | **Next.js 15 (App Router) + TypeScript** | Un solo repositorio para UI (PC/Móvil PWA), Server Actions y API REST interna. |
| **Estilos y UI** | **Tailwind CSS + Lucide Icons** | Interfaz limpia, minimalista, responsiva y rápida de iterar. |
| **Despliegue** | **Vercel** | SSL automático, despliegue continuo desde GitHub y funciones serverless. |
| **Base de Datos + Auth + Storage** | **Supabase** (PostgreSQL + `pgvector` + `pg_trgm` + Auth + Storage) | Plataforma unificada con Row Level Security (RLS) nativa. |
| **LLM y Embeddings** | **API comercial con política Zero-Data-Retention** (OpenAI / Anthropic / Gemini API) | Garantiza confidencialidad corporativa (datos nunca usados para entrenamiento). |
| **Procesamiento de Archivos** | `xlsx` / `exceljs` (Excel), `pdf-parse` (PDF), `mammoth` (DOCX), Whisper/API de transcripción (Audio) | Ingesta fiel de documentos ejecutivos y hojas financieras. |

---

## 4. Mapa de los 6 Módulos y Conexiones Cruzadas

```text
                    ┌──────────────────────────────────────────┐
                    │   M0: HOY (Barra Dual + Briefing 6:30)   │
                    │   Wispr Flow (Voz) ◄──► Instinct (Web)   │
                    └────────────────────┬─────────────────────┘
                                         │ Router IA + Consulta 360°
         ┌──────────────┬────────────────┼────────────────┬──────────────┐
         ▼              ▼                ▼                ▼              ▼
  ┌─────────────┐ ┌───────────┐   ┌─────────────┐  ┌────────────┐ ┌─────────────┐
  │ M1: Base de │◄┤ M2: Dudas │   │ M3: Norte   │  │ M4: Mis    │ │ M5: Asuntos │
  │ Conocimiento│ │ (Área/Per)│   │ Estratégico │  │ Pendientes │ │ Delegados   │
  │ RAG + Excel │ └─────┬─────┘   │ Empresa +   │  └─────┬──────┘ └──────┬──────┘
  └──────┬──────┘       │         │ Rep.Directos│        │ "Delegar →"   │
         │              │         └──────┬──────┘        └───────────────┘
         │ Minutas      │                │                       │
         │ (Aprobación) │                │                       │
         └──────────────┴────────────────┼───────────────────────┘
                                         ▼
                    ┌──────────────────────────────────────────┐
                    │     M6: QUIÉN ES QUIÉN + ORGANIGRAMA     │
                    │   Árbol jerárquico · Ficha 360° Cascada  │
                    │   Cumpleaños CSV · Recordatorios Humanos │
                    └──────────────────────────────────────────┘
```

### Reglas de Conexión Obligatorias (Invariantes del Sistema)
1. **M2 → M1:** Al guardar la respuesta de una pregunta en M2, el sistema crea/actualiza automáticamente un registro en `documentos` (`tipo = 'Respuesta_M2'`) y su embedding en `fragmentos_conocimiento`.
2. **M1 → M2 / M4 / M5 / M6:** Al cargar una minuta o grabación en M1, la IA propone ítems estructurados en `capturas_log` (`estado = 'pendiente_aprobacion'`). El usuario aprueba con un clic para insertarlos en sus módulos.
3. **M1 → M3:** Las iniciativas estratégicas generadas por el Analista IA en M1 tienen botón de envío directo a M3 (`alcance = 'empresa'` o `'reporte_directo'`).
4. **M4 → M5:** Cualquier pendiente en M4 tiene botón **"Delegar →"** que lo transfiere a M5 solicitando solo `persona_id`, `fecha_limite` y `fecha_checkin`.
5. **M3 ↔ M6 (Gobierno de Reportes Directos):** Cada reporte directo posee sus propias prioridades estratégicas (3–5 metas vinculadas a prioridades corporativas), separadas de sus tareas operativas delegadas (M5).
6. **M6 Cascada (Organigrama):** Consultar a un líder cruza automáticamente sus temas directos + el equipo bajo su línea de reporte (`jefe_id` recursivo):
   * **Nivel N+1 (Reportes directos):** Todos los ítems abiertos en M2, M4, M5 + cumpleaños/recordatorios + notas personales recientes.
   * **Nivel N+2 en adelante (Indirectos):** Solo alertas críticas (M5 vencidos, M4 prioridad Alta, M2 abiertas críticas, cumpleaños $\le 7$ días o recordatorios activos).

---

## 5. Seguridad, Privacidad y Gobernanza

1. **Acceso estrictamente privado (Single-Tenant):**
   * Registro público deshabilitado en Supabase Auth (`Disable Signup`). Solo existe tu cuenta ejecutiva.
   * Todas las tablas implementan **Row Level Security (RLS)** validando `auth.uid() = user_id`.
   * Todas las funciones SQL operan con `SECURITY INVOKER` para heredar RLS.
2. **Protección de credenciales con Instinct:**
   * Las credenciales se guardan exclusivamente en la **Vault de Instinct** (nunca en texto plano por chat).
   * La sesión web usa cookies `HttpOnly`, `Secure` y `SameSite=Lax`.
3. **Confidencialidad documental:**
   * Bucket de Storage privado; los archivos solo se acceden mediante URLs firmadas temporales (`createSignedUrl`) desde el servidor.
   * Las llamadas a LLMs usan endpoints API comerciales con política de **no entrenamiento**.
   * Política recomendada: al pasar a entorno corporativo formal, migrar las llaves de IA hacia Azure OpenAI / Microsoft Copilot manteniendo intacto el esquema de datos.

---

## 6. Contratos de API Interna (`/api/v1/*`)

| Endpoint | Método | Función principal |
| :--- | :--- | :--- |
| `/api/v1/router/capture` | `POST` | Recibe texto (Wispr Flow/Instinct) o audio; clasifica en 1 o varios módulos (guardado directo si confianza $\ge 0.80$, o bandeja de aprobación si $< 0.80$). |
| `/api/v1/router/query` | `POST` | Consulta 360° en lenguaje natural (detecta modo persona/cascada, reunión estratégica vs. operativa, búsqueda por descriptores, Excel numérico o RAG). |
| `/api/v1/briefing` | `GET` | Devuelve JSON estructurado del briefing matutino (alimenta `/hoy` y `/briefing-agente`). |
| `/api/v1/m1/ingest` | `POST` | Sube archivo a Storage, indexa RAG (`fragmentos_conocimiento`), parsea Excel (`tablas_excel`) y si es minuta/audio crea propuesta de extracción. |
| `/api/v1/m1/numeric` | `POST` | Ejecuta cálculos determinísticos sobre `tablas_excel` (variaciones YoY/QoQ, márgenes, totales, filtros) y devuelve cifra exacta + explicación. |
| `/api/v1/m1/propose` | `POST` | Analiza documentos + Excel + respuestas M2 y propone 3–5 iniciativas estratégicas listas para enviar a M3. |
| `/api/v1/m2/answer` | `POST` | Guarda respuesta de una pregunta en M2 y dispara indexación automática en M1. |
| `/api/v1/m3/reorder` | `PATCH` | Actualiza `orden_posicion` de prioridades (`empresa` o `reporte_directo`). |
| `/api/v1/m3/gaps` | `GET` | Ejecuta detector de brechas: prioridades huérfanas, deriva táctica y reportes sin revisión estratégica $>30$ días. |
| `/api/v1/m4/delegate` | `POST` | Transacción atómica que mueve un pendiente de M4 a M5. |
| `/api/v1/m6/cascade/:personaId` | `GET` | Ejecuta la consulta recursiva de organigrama y retorna la Ficha 360° (Estratégica + Operativa + Cascada + Personal). |
| `/api/v1/m6/import` | `POST` | Importa masivamente organigrama y/o cumpleaños desde CSV/Excel o desde extracción IA de PDF/foto. |

---

## 7. Roadmap de Construcción (MVP en 4 Bloques)

| Bloque | Alcance | Criterio de Terminado (DoD) |
| :--- | :--- | :--- |
| **Bloque 1** | Setup Next.js + Supabase + ejecución de `00_schema.sql` + Login privado + Layout PC/Móvil. | Puedes iniciar sesión en localhost, ver la barra lateral vacía y confirmar que rutas sin sesión redirigen a `/login`. |
| **Bloque 2** | M0 (`Hoy` + Barra Dual Router IA), M6 (`Quién es Quién` + Organigrama + Recordatorios + CSV), M2, M3 (Empresa + Reportes Directos), M4 y M5. | Dictas con Wispr Flow una frase compuesta y los ítems caen en M2, M4, M5 y M6; puedes consultar *"¿qué tengo con José?"* con cascada de equipo. |
| **Bloque 3** | M1 (`Base de Conocimiento` + RAG + Motor Numérico Excel + Extractor de Minutas con aprobación + Propuestas a M3). | Subes un Excel financiero real y responde variaciones exactas; respondes una pregunta en M2 y aparece en M1. |
| **Bloque 4** | Ruta `/briefing-agente` + Despliegue en Vercel + Prueba en vivo con Instinct (Vault + WhatsApp 6:30 AM). | Instinct inicia sesión, lee `/briefing-agente` y te envía tu primer resumen matutino por WhatsApp. |

### Fase 2 (Post-MVP — Semana 2+)
* Bandeja de correo dedicada (webhook inbound de correo para convertir emails reenviados en ítems de M1/M4/M5).
* Conector Microsoft Graph (Outlook Calendar para agendar bloques de foco y Microsoft Copilot Studio vía `/api/v1/*`).
* Exportación de paquete de reunión 1-a-1 en PDF/Markdown.

---

## 8. Índice de Especificaciones Modulares (`/docs`)
* `docs/00_schema.sql` — Esquema completo de PostgreSQL + `pgvector` + RLS + funciones recursivas.
* `docs/01_M0_Hoy_y_Router.md` — Pantalla inicial, Router IA, Consulta 360° y `/briefing-agente`.
* `docs/02_M1_Base_Conocimiento.md` — Bóveda documental, RAG, motor numérico Excel y extractor de minutas.
* `docs/03_M2_Preguntas.md` — Gestión de dudas de aterrizaje e indexación automática hacia M1.
* `docs/04_M3_Prioridades.md` — Prioridades corporativas, tablero de reportes directos y detector de brechas.
* `docs/05_M4_M5_Ejecucion.md` — Mis pendientes, asuntos delegados, traspaso en 1 clic y seguimientos.
* `docs/06_M6_Quien_es_Quien.md` — Organigrama agnóstico, ficha 360° en cascada, cumpleaños y recordatorios humanos.
* `docs/07_GUIA_CONSTRUCCION_Y_ENV.md` — Guía operativa paso a paso, `.env.local`, estructura de carpetas, plantillas CSV y prompt para Instinct.