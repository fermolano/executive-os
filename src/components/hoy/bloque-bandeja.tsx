import { ArrowRight, Inbox } from "lucide-react";
import Link from "next/link";
import { FOCO } from "@/components/persona/fila-persona";
import { cn } from "@/lib/utils";

// Lo que la IA propone y espera aprobación es marca (índigo); al día es neutro.
export function BloqueBandeja({ pendientes }: { pendientes: number }) {
  return (
    <section
      aria-labelledby="titulo-bandeja-hoy"
      className={cn("rounded-lg p-4", pendientes > 0 ? "border-l-4 border-brand bg-brand-soft" : "bg-bg-subtle")}
    >
      <h2 id="titulo-bandeja-hoy" className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
        <Inbox size={16} strokeWidth={1.75} aria-hidden />
        Bandeja
      </h2>
      {pendientes > 0 ? (
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-sm text-ink-primary">
            <span data-num className="font-semibold">{pendientes}</span> {pendientes === 1 ? "anotación por aprobar" : "anotaciones por aprobar"}
          </p>
          <Link href="/bandeja" className={cn("inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-[13px] font-medium text-brand hover:underline lg:min-h-8", FOCO)}>
            Revisar
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      ) : (
        <p className="mt-1 text-sm text-ink-secondary">Al día.</p>
      )}
    </section>
  );
}
