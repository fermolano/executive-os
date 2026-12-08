# Guía de Arranque Operativo — Executive OS

Este documento reúne todo lo práctico para pasar de la especificación al despliegue real en **1 jornada de trabajo (4 bloques)**, incluyendo estructura del proyecto, variables de entorno, plantillas CSV y configuración de **Instinct**.

---

## 1. Estructura Recomendada del Repositorio Next.js

```text
executive-os/
├── docs/                              # Copia aquí todos los archivos .md y .sql generados
│   ├── 00_PRD_MAESTRO.md
│   ├── 00_schema.sql
│   ├── 01_M0_Hoy_y_Router.md
│   ├── 02_M1_Base_Conocimiento.md
│   ├── 03_M2_Preguntas.md
│   ├── 04_M3_Prioridades.md
│   ├── 05_M4_M5_Ejecucion.md
│   ├── 06_M6_Quien_es_Quien.md
│   └── 07_GUIA_CONSTRUCCION_Y_ENV.md
├── src/
│   ├── app/
│   │   ├── login/page.tsx             # Login privado único (sin registro público)
│   │   ├── (protected)/
│   │   │   ├── layout.tsx             # Sidebar PC + Nav Móvil + Barra Dual Persistente
│   │   │   ├── hoy/page.tsx           # M0: Centro de Mando
│   │   │   ├── conocimiento/page.tsx  # M1: Documentos, RAG, Excel y Minutas
│   │   │   ├── preguntas/page.tsx     # M2: Preguntas por Resolver
│   │   │   ├── prioridades/page.tsx   # M3: Empresa + Tablero Reportes Directos
│   │   │   ├── pendientes/page.tsx    # M4: Mis Pendientes
│   │   │   ├── delegados/page.tsx     # M5: Asuntos Delegados
│   │   │   └── personas/page.tsx      # M6: Quién es Quién + Organigrama
│   │   ├── briefing-agente/page.tsx   # Vista HTML semántica pura para Instinct 6:30 AM
│   │   └── api/v1/                    # Endpoints REST desacoplados (futuro MS Copilot)
│   │       ├── router/capture/route.ts
│   │       ├── router/query/route.ts
│   │       ├── briefing/route.ts
│   │       ├── m1/{ingest,numeric,propose}/route.ts
│   │       ├── m2/answer/route.ts
│   │       ├── m3/{reorder,gaps}/route.ts
│   │       ├── m4/delegate/route.ts
│   │       └── m6/{cascade,import}/route.ts
│   ├── lib/
│   │   ├── supabase/{client,server}.ts
│   │   ├── ai/{llm,embeddings,router,excel-calc}.ts
│   │   └── parsers/{pdf,docx,xlsx,csv}.ts
│   └── components/                    # Componentes UI reutilizables por módulo
├── .env.local                         # NUNCA subir a Git
└── package.json
```

---

## 2. Plantilla de Variables de Entorno (`.env.local`)

```env
# --- Supabase ---
NEXT_PUBLIC_SUPABASE_URL="https://TU_PROYECTO.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="tu_clave_publicable"
SUPABASE_SECRET_KEY="tu_clave_secreta_solo_servidor"

# --- Proveedor de IA (API comercial de pago, con política Zero-Retention) ---
LLM_PROVIDER="gemini" # o "anthropic"
GEMINI_API_KEY="AIza..."
GEMINI_MODEL="..."
ANTHROPIC_API_KEY="sk-ant-..."
ANTHROPIC_MODEL="..."

# --- Configuración General ---
NEXT_PUBLIC_APP_NAME="Executive OS"
APP_TIMEZONE="America/Bogota"
DEFAULT_STRATEGIC_REVIEW_DAYS="30"
DEFAULT_BIRTHDAY_ALERT_DAYS="3"
```

---

## 3. Lista de Verificación Inicial (Bloque 1 — 30 minutos)

1. **Crear proyecto en Supabase:**
   * Ve a **SQL Editor** → pega y ejecuta completo `docs/00_schema.sql`.
   * Ve a **Authentication → Providers → Email** → desactiva **"Allow new users to sign up"** (bloqueo privado).
   * Ve a **Authentication → Users → Add user** → crea tu único usuario con correo y contraseña robusta.
2. **Inicializar Next.js localmente:**
   ```bash
   npx create-next-app@latest executive-os --typescript --tailwind --eslint --app --src-dir
   cd executive-os
   npm install @supabase/supabase-js @supabase/ssr lucide-react xlsx pdf-parse mammoth zod
   ```
3. **Flujo recomendado con tu asistente de programación (Claude Code / Cursor):**
   * **Paso 1:** Pásale `docs/00_PRD_MAESTRO.md` + `docs/00_schema.sql` y pídele construir el Bloque 1 (auth, middleware de protección y layout PC/Móvil).
   * **Paso 2:** Pásale `00_PRD_MAESTRO.md` + `06_M6_Quien_es_Quien.md` (construir M6 primero facilita que M2, M3, M4 y M5 ya tengan personas y organigrama).
   * **Paso 3:** Pásale `00_PRD_MAESTRO.md` + `04_M3_Prioridades.md` y `05_M4_M5_Ejecucion.md`.
   * **Paso 4:** Pásale `00_PRD_MAESTRO.md` + `03_M2_Preguntas.md` y `02_M1_Base_Conocimiento.md`.
   * **Paso 5:** Pásale `00_PRD_MAESTRO.md` + `01_M0_Hoy_y_Router.md` y despliega en Vercel.

---

## 4. Plantillas CSV Listas para Importar en M6

### A. Plantilla Unificada de Organigrama + Cumpleaños (`organigrama_equipo.csv`)
```csv
nombre,cargo,area,categoria,nivel_jerarquico,reporta_a,es_reporte_directo,cumpleanos_dd_mm,apodos_descriptores,datos_clave
José Ramírez,Director Financiero,Finanzas,Reporte directo,2,,true,09/12,"CFO, finanzas, presupuesto","Ciclismo de ruta; hija estudia ingeniería"
Ana Torres,Directora de Operaciones,Operaciones,Reporte directo,2,,true,07/12,"Supply Chain, logística, bodega","Orientada a OTIF; juega tenis"
Sofía Mendoza,Gerente de Tesorería,Finanzas,Equipo/Soporte,3,José Ramírez,false,15/04,"tesorería, bancos, caja","Maneja relación bancaria"
Carlos Mendoza,Presidente Comité Auditoría,Junta Directiva,Junta Directiva,0,,false,22/08,"board, auditoría","Enfocado en flujo de caja libre"
María Gómez,Asistente de Cafetería,Servicios Generales,Equipo/Soporte,5,Ana Torres,false,18/05,"la señora del café, cafetería","Tiene 3 hijos; vive lejos"
```

### B. Plantilla Rápida Solo de Cumpleaños (`cumpleanos.csv`)
```csv
nombre,categoria,area,cumpleanos_dd_mm,nota
Laura Vélez,Proveedor,Logística Externa,14/03,Contacto principal renegociación tarifas
Diego Herrera,Junta Directiva,Comité Estratégico,10/12,Especialista en expansión regional
```

---

## 5. Instrucciones Exactas para Configurar a Instinct (Bloque 4)

Una vez desplegada tu app en Vercel (ej. `https://mi-executive-os.vercel.app`):

1. Guarda tu URL, correo y contraseña en la **Vault de Instinct** (nunca por chat).
2. Envíale a Instinct este mensaje de configuración por WhatsApp:

> *"Ya tengo lista mi app privada en `[TU_URL]` con las credenciales guardadas en la Vault. Necesito configurar dos cosas:*
> *1. **Briefing diario automático a las 6:30 AM (hora Colombia):** Entra a `[TU_URL]/briefing-agente` usando el login de la Vault, lee las 6 secciones y envíame aquí por WhatsApp un resumen ejecutivo en español con: Top 3 prioridades, pendientes críticos de hoy, delegados vencidos o próximos, cumpleaños/recordatorios humanos de personas y alertas de reportes directos sin revisión estratégica.*
> *2. **Uso bajo demanda por chat:** Cuando yo te escriba una consulta (ej. '¿qué temas tengo con José?' o 'prepárame la reunión estratégica con Ana'), entra a `[TU_URL]/hoy`, selecciona el botón `#eos-mode-preguntar`, escribe mi pregunta en `#eos-dual-input`, pulsa `#eos-dual-submit` y envíame el contenido de `#eos-query-result`. Cuando te pida guardar una nota o recordatorio, haz lo mismo usando `#eos-mode-capturar`.*
> *Hagamos ahora una primera prueba del briefing antes de dejarlo programado diario."*