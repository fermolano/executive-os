import Link from "next/link";
import { FOCO } from "@/components/persona/fila-persona";
import { cn } from "@/lib/utils";

export function BloqueBandeja({ pendientes }: { pendientes: number }) {
  return (
    <section aria-labelledby="titulo-bandeja-hoy" className="rounded-xl border border-border-subtle p-4">
      <h2 id="titulo-bandeja-hoy" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
        Bandeja
      </h2>
      {pendientes > 0 ? (
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-sm text-ink-primary">
            Tienes <span data-num className="font-semibold">{pendientes}</span> {pendientes === 1 ? "anotación por aprobar" : "anotaciones por aprobar"}
          </p>
          <Link href="/bandeja" className={cn("shrink-0 rounded-md px-2 py-1 text-[13px] font-medium text-brand hover:bg-brand-soft", FOCO)}>
            Revisar →
          </Link>
        </div>
      ) : (
        <p className="mt-2 text-sm text-ink-secondary">No hay anotaciones por revisar. Estás al día.</p>
      )}
    </section>
  );
}
