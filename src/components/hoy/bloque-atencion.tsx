import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { Chip, FOCO } from "@/components/persona/fila-persona";
import type { Briefing } from "@/lib/briefing/tipos";
import { fechaCorta } from "@/lib/fechas";
import { cn } from "@/lib/utils";

function plural(n: number, uno: string, varios: string) {
  return `${n} ${n === 1 ? uno : varios}`;
}

function Fila({ titulo, detalle, chip, href, accion }: { titulo: string; detalle?: React.ReactNode; chip?: React.ReactNode; href: string; accion: string }) {
  return (
    <li className="flex min-h-11 items-center gap-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-ink-primary">{titulo}</span>
        {detalle && <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-ink-secondary">{detalle}</span>}
      </span>
      {chip}
      <Link href={href} className={cn("shrink-0 rounded-md px-2 py-1 text-[13px] font-medium text-brand hover:bg-brand-soft", FOCO)}>
        {accion}
      </Link>
    </li>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section aria-label={titulo}>
      <h3 className="pb-1 text-xs font-medium uppercase tracking-[0.04em] text-ink-secondary">{titulo}</h3>
      <ul className="divide-y divide-border-subtle">{children}</ul>
    </section>
  );
}

// Bloque protagonista: lo que requiere atención hoy, con un dato principal y una acción por fila.
export function BloqueAtencion({ briefing }: { briefing: Briefing }) {
  const { delegados_alerta: delegados, pendientes_criticos: pendientes, preguntas_criticas: preguntas, fecha: hoy } = briefing;
  const vencidos = delegados.filter((d) => d.semaforo === "Vencido").length + pendientes.filter((p) => p.vencido).length;
  const total = delegados.length + pendientes.length + preguntas.length;

  if (total === 0) {
    return (
      <section aria-labelledby="titulo-atencion" className="rounded-xl bg-bg-subtle p-6">
        <h2 id="titulo-atencion" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
          Requiere tu atención hoy
        </h2>
        <p className="mt-3 text-sm text-ink-secondary">Nada vencido ni crítico hoy. Buen momento para tus 1-a-1.</p>
        <Link href="/personas" className={cn("mt-3 inline-flex min-h-11 items-center text-[13px] font-medium text-brand", FOCO)}>
          Ir a Personas →
        </Link>
      </section>
    );
  }

  return (
    <section aria-labelledby="titulo-atencion" className="flex flex-col gap-5">
      <div>
        <h2 id="titulo-atencion" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
          Requiere tu atención hoy
        </h2>
        <p data-num className={cn("mt-1 text-[28px] font-bold leading-tight tracking-[-0.02em]", vencidos > 0 ? "text-status-danger" : "text-ink-primary")}>
          {vencidos > 0 ? plural(vencidos, "asunto vencido", "asuntos vencidos") : plural(total, "asunto por revisar", "asuntos por revisar")}
        </p>
        {vencidos > 0 && total > vencidos && (
          <p data-num className="text-[13px] text-ink-secondary">{plural(total, "asunto en total", "asuntos en total")}</p>
        )}
      </div>
      {delegados.length > 0 && (
        <Grupo titulo="Delegados">
          {delegados.map((d) => (
            <Fila
              key={d.id}
              titulo={d.tarea}
              detalle={
                <>
                  <span>{d.responsable}</span>
                  <span className="tabular-nums">Límite {fechaCorta(d.fecha_limite, hoy)}</span>
                </>
              }
              chip={<Chip tono={d.semaforo === "Vencido" ? "danger" : "warn"}>{d.semaforo}</Chip>}
              href="/delegados"
              accion="Seguir →"
            />
          ))}
        </Grupo>
      )}
      {pendientes.length > 0 && (
        <Grupo titulo="Pendientes críticos">
          {pendientes.map((p) => (
            <Fila
              key={p.id}
              titulo={p.titulo}
              detalle={
                <>
                  {p.persona && <span>{p.persona}</span>}
                  {p.fecha_limite && <span className="tabular-nums">Límite {fechaCorta(p.fecha_limite, hoy)}</span>}
                </>
              }
              chip={p.vencido ? <Chip tono="danger">Vencido</Chip> : <Chip tono="warn">{p.prioridad}</Chip>}
              href="/pendientes"
              accion="Abrir →"
            />
          ))}
        </Grupo>
      )}
      {preguntas.length > 0 && (
        <Grupo titulo="Preguntas críticas">
          {preguntas.map((q) => (
            <Fila
              key={q.id}
              titulo={q.tema}
              detalle={
                <>
                  {q.persona && <span>{q.persona}</span>}
                  {q.area && <Chip>{q.area}</Chip>}
                </>
              }
              chip={<AlertCircle size={16} strokeWidth={1.75} className="text-status-danger" aria-label="Crítica" />}
              href="/preguntas"
              accion="Responder →"
            />
          ))}
        </Grupo>
      )}
    </section>
  );
}
