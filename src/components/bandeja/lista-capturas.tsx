"use client";

import { AlertCircle, Inbox, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Hoja } from "@/components/gestion/hoja";
import { FOCO } from "@/components/gestion/estilos";
import type { CapturaVista, Registro } from "@/lib/services/bandeja";
import { cn } from "@/lib/utils";
import { DetalleCaptura } from "./detalle-captura";
import type { PersonaOpcion } from "./tarjeta-accion";

export const INTERVALO_REFRESCO_MS = 3000;

const CONSULTA_ESCRITORIO = "(min-width: 1024px)";
function useEsEscritorio(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(CONSULTA_ESCRITORIO);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(CONSULTA_ESCRITORIO).matches,
    () => false,
  );
}

function cuando(iso: string, zona: string): string {
  return new Intl.DateTimeFormat("es", { timeZone: zona, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
}

export function ListaCapturas({
  capturas,
  personas,
  registros,
  zona,
}: {
  capturas: CapturaVista[];
  personas: PersonaOpcion[];
  registros: Record<string, Registro>;
  zona: string;
}) {
  const router = useRouter();
  const escritorio = useEsEscritorio();
  const [seleccion, setSeleccion] = useState<string | null>(null);

  // Refresca cada 3 s solo mientras alguna captura está 'procesando'; al no haber, se detiene.
  const hayProcesando = capturas.some((c) => c.estado === "procesando");
  useEffect(() => {
    if (!hayProcesando) return;
    const t = setInterval(() => router.refresh(), INTERVALO_REFRESCO_MS);
    return () => clearInterval(t);
  }, [hayProcesando, router]);

  if (capturas.length === 0) {
    return (
      <div className="flex flex-col items-start gap-2 py-8 text-ink-secondary">
        <Inbox size={20} strokeWidth={1.75} aria-hidden />
        <p className="text-sm">No hay anotaciones por revisar. Estás al día.</p>
        <p className="text-[13px]">Pulsa C para anotar lo siguiente.</p>
      </div>
    );
  }

  const actual = capturas.find((c) => c.id === seleccion) ?? (escritorio ? capturas[0] : null);
  const detalle = actual && (
    <DetalleCaptura
      key={`${actual.id}:${actual.estado}:${actual.acciones.length}:${actual.yaAplicadas}`}
      captura={actual}
      personas={personas}
      registros={registros}
      onTerminar={() => setSeleccion(null)}
    />
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <ul aria-label="Anotaciones por revisar" className="flex flex-col divide-y divide-border-subtle">
        {capturas.map((c) => {
          const activa = actual?.id === c.id && escritorio;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setSeleccion(c.id)}
                aria-current={activa ? "true" : undefined}
                className={cn(
                  "flex min-h-14 w-full flex-col gap-1 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-bg-subtle",
                  activa && "bg-brand-soft",
                  FOCO,
                )}
              >
                <span className="flex items-center gap-2 text-xs text-ink-secondary">
                  <span className="rounded-md bg-bg-subtle px-1.5 py-0.5 font-medium">{c.canal}</span>
                  <span data-num>{cuando(c.creada, zona)}</span>
                  <span className="ml-auto">
                    {c.estado === "procesando" && (
                      <span className="inline-flex items-center gap-1">
                        <Loader2 size={12} strokeWidth={1.75} aria-hidden className="motion-safe:animate-spin" /> Analizando…
                      </span>
                    )}
                    {c.estado === "error" && (
                      <span className="inline-flex items-center gap-1 font-medium text-status-danger">
                        <AlertCircle size={12} strokeWidth={1.75} aria-hidden /> Error
                      </span>
                    )}
                    {c.estado === "pendiente_aprobacion" && (
                      <span data-num className="font-medium text-brand">
                        {c.acciones.length} {c.acciones.length === 1 ? "acción" : "acciones"}
                      </span>
                    )}
                  </span>
                </span>
                <span className="line-clamp-2 text-sm text-ink-primary">{c.texto}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {escritorio ? (
        <section aria-label="Revisión de la anotación" className="min-w-0">
          {detalle}
        </section>
      ) : (
        <Hoja
          abierto={seleccion !== null && actual !== null}
          onCambio={(a) => !a && setSeleccion(null)}
          titulo="Revisar anotación"
          descripcion={
            actual ? (
              <span className="flex items-center gap-2">
                <span className="rounded-md bg-bg-subtle px-1.5 py-0.5 font-medium">{actual.canal}</span>
                <span>{cuando(actual.creada, zona)}</span>
              </span>
            ) : (
              ""
            )
          }
        >
          {detalle}
        </Hoja>
      )}
    </div>
  );
}
