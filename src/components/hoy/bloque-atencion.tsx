import { AlertCircle, ArrowRight, CircleCheck, ListChecks, MessageCircleQuestion, UserCheck, type LucideIcon } from "lucide-react";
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
    <li className="py-2.5">
      <span className="block text-sm text-ink-primary">{titulo}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-secondary">
        {chip}
        {detalle}
        <Link href={href} className={cn("-my-1 inline-flex min-h-11 items-center gap-1 rounded-md px-1 font-medium text-brand hover:underline lg:min-h-8", FOCO)}>
          {accion}
          <ArrowRight size={14} strokeWidth={1.75} aria-hidden />
        </Link>
      </span>
    </li>
  );
}

function Grupo({ titulo, icono: Icono, children }: { titulo: string; icono: LucideIcon; children: React.ReactNode }) {
  return (
    <section aria-label={titulo}>
      <h3 className="flex items-center gap-1.5 pb-1 text-sm font-semibold text-ink-primary">
        <Icono size={16} strokeWidth={1.75} aria-hidden className="text-ink-secondary" />
        {titulo}
      </h3>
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
      <section aria-labelledby="titulo-atencion" className="flex items-center gap-2 py-2">
        <CircleCheck size={18} strokeWidth={1.75} aria-hidden className="text-ink-secondary" />
        <h2 id="titulo-atencion" className="text-sm text-ink-secondary">
          Nada vencido ni crítico hoy.
        </h2>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="titulo-atencion"
      className={cn(
        "flex flex-col gap-5 rounded-lg border-l-4 bg-bg-subtle p-5",
        vencidos > 0 ? "border-status-danger" : "border-border-strong",
      )}
    >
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
        <Grupo titulo="Delegados" icono={UserCheck}>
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
              accion="Seguir"
            />
          ))}
        </Grupo>
      )}
      {pendientes.length > 0 && (
        <Grupo titulo="Pendientes críticos" icono={ListChecks}>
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
              accion="Abrir"
            />
          ))}
        </Grupo>
      )}
      {preguntas.length > 0 && (
        <Grupo titulo="Preguntas críticas" icono={MessageCircleQuestion}>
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
              chip={<Chip tono="danger"><AlertCircle size={12} strokeWidth={1.75} aria-hidden />Crítica</Chip>}
              href="/preguntas"
              accion="Responder"
            />
          ))}
        </Grupo>
      )}
    </section>
  );
}
