import { diaSemana, fechaCorta } from "@/lib/fechas";
import { LINEA_FIJA, limpiarTextoLibre, nombrePlano, plano, renderBriefingTexto } from "./texto";
import type { Briefing } from "./tipos";

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

// Texto libre del usuario: misma limpieza que el texto plano (« », sin controles), luego escapado.
const libre = (s: string) => esc(limpiarTextoLibre(s));
const nom = (s: string | null | undefined) => esc(nombrePlano(s));
const est = (s: string | null | undefined) => esc(plano(s));
const fechaTxt = (s: string | null) => (s ? est(s) : "sin fecha");

const INK = "#0F172A";
const INK2 = "#475569";
const WARN = "#B45309";
const DANGER = "#E11D48";
const BORDE = "#E2E8F0";

type Fila = { html: string };

// Separa las piezas de una fila con espacio, no con un carácter: cada pieza es un bloque en línea con margen.
const unir = (partes: string[]) =>
  partes.map((x) => `<span style="display:inline-block;margin:0 16px 2px 0">${x}</span>`).join("");

function seccion(titulo: string, filas: Fila[]): string {
  const cuerpo = filas.length
    ? filas
        .map((f) => `<div style="padding:6px 0;border-top:1px solid ${BORDE};font-size:14px;line-height:20px;color:${INK}">${f.html}</div>`)
        .join("")
    : `<div style="padding:6px 0;border-top:1px solid ${BORDE};font-size:14px;color:${INK2}">Sin novedades.</div>`;
  return `<h2 style="margin:24px 0 6px;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:${INK2}">${esc(titulo)}</h2>${cuerpo}`;
}

const meta = (s: string) => `<span style="color:${INK2}">${s}</span>`;
const alerta = (s: string, color: string) => `<strong style="color:${color}">${s}</strong>`;

function diasCumple(d: number): string {
  if (d === 0) return alerta("HOY", WARN);
  return meta(d === 1 ? "en 1 día" : `en ${d} días`);
}

export function renderBriefingCorreo(
  b: Briefing,
  opts: { incluirDetallePersonal: boolean },
): { asunto: string; html: string; texto: string } {
  const asunto = `Executive OS: Briefing del ${diaSemana(b.fecha)} ${fechaCorta(b.fecha, "1900-01-01")}`;
  const texto = renderBriefingTexto(b, opts);

  const pendientes = b.pendientes_criticos.map((t) => ({
    html: unir([
      libre(t.titulo),
      meta(`prioridad ${est(t.prioridad)}`),
      t.vencido ? alerta(`vence ${fechaTxt(t.fecha_limite)} (VENCIDO)`, DANGER) : meta(`vence ${fechaTxt(t.fecha_limite)}`),
      ...(t.persona ? [meta(`persona: ${nom(t.persona)}`)] : []),
    ]),
  }));

  const delegados = b.delegados_alerta.map((d) => ({
    html: unir([
      libre(d.tarea),
      meta(`responsable: ${nom(d.responsable)}`),
      meta(`estado: ${est(d.semaforo)}`),
      meta(`límite ${fechaTxt(d.fecha_limite)}`),
      ...(d.fecha_checkin ? [meta(`check-in ${est(d.fecha_checkin)}`)] : []),
    ]),
  }));

  const cumples = b.cumpleanos.map((c) => {
    const detalle = [c.cargo, c.area].filter((x) => plano(x)).map(libre);
    const partes = [
      `<strong>${nom(c.nombre)}</strong>${detalle.length ? ` ${meta(`(${detalle.join(", ")})`)}` : ""}`,
      diasCumple(c.dias_faltantes),
    ];
    if (opts.incluirDetallePersonal && c.datos_clave.length) {
      partes.push(meta(`datos clave: ${c.datos_clave.map(libre).join("; ")}`));
    }
    return { html: unir(partes) };
  });

  const recordatorios = b.recordatorios.map((r) => ({
    html: unir([
      `<strong>${nom(r.persona)}</strong>`,
      `motivo: ${libre(r.motivo)}`,
      meta(`fecha ${fechaTxt(r.fecha_objetivo)}`),
      meta(est(r.recurrencia)),
    ]),
  }));

  const preguntas = b.preguntas_criticas.map((q) => ({
    html: unir([libre(q.tema), meta(`área: ${libre(q.area)}`), ...(q.persona ? [meta(`persona: ${nom(q.persona)}`)] : [])]),
  }));

  const n = b.capturas_por_aprobar;
  const capturas: Fila[] =
    n > 0
      ? [{ html: alerta(`${n} ${n === 1 ? "anotación espera" : "anotaciones esperan"} aprobación en la bandeja.`, WARN) }]
      : [];

  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(asunto)}</title></head>
<body style="margin:0;padding:24px;background:#FFFFFF;font-family:'IBM Plex Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:${INK}">
<div style="max-width:640px;margin:0 auto">
<p style="margin:0 0 16px;font-size:12px;color:${INK2}">${esc(LINEA_FIJA)}</p>
<h1 style="margin:0;font-size:20px;font-weight:600;color:${INK}">Briefing del ${esc(diaSemana(b.fecha))} ${esc(fechaCorta(b.fecha, "1900-01-01"))}</h1>
${seccion("1. Pendientes críticos de hoy y vencidos", pendientes)}
${seccion("2. Asuntos delegados en alerta y check-ins hoy", delegados)}
${seccion("3. Cumpleaños (hoy y próximos días)", cumples)}
${seccion("4. Recordatorios de personas", recordatorios)}
${seccion("5. Preguntas críticas abiertas", preguntas)}
${seccion("6. Anotaciones por aprobar", capturas)}
</div></body></html>`;

  return { asunto, html, texto };
}
