import { describe, expect, it } from "vitest";
import { renderBriefingCorreo } from "./correo";
import { LINEA_FIJA } from "./texto";
import type { Briefing } from "./tipos";

function base(over: Partial<Briefing> = {}): Briefing {
  return {
    fecha: "2026-12-08",
    pendientes_criticos: [],
    delegados_alerta: [],
    cumpleanos: [],
    recordatorios: [],
    preguntas_criticas: [],
    capturas_por_aprobar: 0,
    ...over,
  };
}

const cumple = {
  persona_id: "p1",
  nombre: "Ana Ruiz",
  cargo: "Directora",
  area: "Finanzas",
  dias_faltantes: 0,
  datos_clave: ["DATO-PERSONAL-X"],
};

describe("renderBriefingCorreo", () => {
  it("el texto empieza con la línea fija", () => {
    const { texto } = renderBriefingCorreo(base(), { incluirDetallePersonal: true });
    expect(texto.split("\n")[0]).toBe(LINEA_FIJA);
  });

  it("asunto con día de la semana y fecha corta de la fecha del briefing", () => {
    const { asunto } = renderBriefingCorreo(base(), { incluirDetallePersonal: true });
    expect(asunto).toBe("Executive OS · Briefing del martes 8 dic");
  });

  it("el HTML escapa <script> en un título", () => {
    const b = base({
      pendientes_criticos: [
        { id: "1", titulo: "<script>alert(1)</script>", fecha_limite: null, prioridad: "alta", persona: "A&B", vencido: true },
      ],
    });
    const { html } = renderBriefingCorreo(b, { incluirDetallePersonal: true });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("A&amp;B");
  });

  it("sin detalle personal no aparecen datos_clave (HTML ni texto)", () => {
    const r = renderBriefingCorreo(base({ cumpleanos: [cumple] }), { incluirDetallePersonal: false });
    expect(r.html).not.toContain("DATO-PERSONAL-X");
    expect(r.texto).not.toContain("DATO-PERSONAL-X");
    const con = renderBriefingCorreo(base({ cumpleanos: [cumple] }), { incluirDetallePersonal: true });
    expect(con.html).toContain("DATO-PERSONAL-X");
  });

  it("secciones vacías dicen Sin novedades y el HTML no carga recursos externos", () => {
    const { html } = renderBriefingCorreo(base(), { incluirDetallePersonal: true });
    expect(html).toContain("Sin novedades.");
    expect(html).not.toMatch(/<img|<link|src=/i);
  });
});

describe("nombres en el correo", () => {
  it("topa los nombres a 160 caracteres con … y quita bidi", () => {
    const largo = "M".repeat(300);
    const { html } = renderBriefingCorreo(
      base({ cumpleanos: [{ ...cumple, nombre: `\u202E${largo}` }] }),
      { incluirDetallePersonal: false },
    );
    expect(html).not.toContain(largo);
    expect(html).toContain(`<strong>${"M".repeat(160)}…</strong>`);
    expect(html).not.toMatch(/\u202E/);
  });
});
