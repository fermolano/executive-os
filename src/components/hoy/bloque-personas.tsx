import { Cake } from "lucide-react";
import Link from "next/link";
import { BotonHecho } from "@/components/persona/ficha-acciones";
import { FOCO } from "@/components/persona/fila-persona";
import type { Briefing } from "@/lib/briefing/tipos";
import { fechaCorta } from "@/lib/fechas";
import { cn } from "@/lib/utils";

function cuando(dias: number) {
  return dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`;
}

export function BloquePersonas({ briefing }: { briefing: Briefing }) {
  const { cumpleanos, recordatorios, fecha: hoy } = briefing;
  const vacio = cumpleanos.length === 0 && recordatorios.length === 0;
  return (
    <section aria-labelledby="titulo-personas-hoy" className="rounded-xl border border-border-subtle p-4">
      <h2 id="titulo-personas-hoy" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
        Personas hoy
      </h2>
      {vacio ? (
        <p className="mt-2 text-sm text-ink-secondary">Sin cumpleaños ni recordatorios por ahora.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border-subtle">
          {cumpleanos.map((c) => (
            <li key={c.persona_id} className="flex min-h-11 items-center gap-2 py-2 text-sm">
              <Cake size={16} strokeWidth={1.75} className="shrink-0 text-brand" aria-hidden />
              <Link href={`/personas/${c.persona_id}`} className={cn("min-w-0 flex-1 truncate text-ink-primary hover:underline", FOCO)}>
                Cumpleaños de {c.nombre}
              </Link>
              <span data-num className="shrink-0 text-[13px] text-ink-secondary">{cuando(c.dias_faltantes)}</span>
            </li>
          ))}
          {recordatorios.map((r) => (
            <li key={r.id} className="flex min-h-11 items-center gap-2 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <Link href={`/personas/${r.persona_id}`} className={cn("block truncate text-ink-primary hover:underline", FOCO)}>
                  {r.persona}
                </Link>
                <span className="flex items-center gap-2 text-[13px] text-ink-secondary">
                  <span className="min-w-0 truncate">{r.motivo}</span>
                  <span className="shrink-0 rounded-md bg-bg-subtle px-2 py-0.5 text-xs font-medium tabular-nums">
                    {fechaCorta(r.fecha_objetivo, hoy)}
                  </span>
                </span>
              </span>
              <BotonHecho id={r.id} personaId={r.persona_id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
