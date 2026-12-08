"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cambiarAccesoAgentes } from "./actions";

export function InterruptorAgentes({ activo: inicial }: { activo: boolean }) {
  const [activo, setActivo] = useState(inicial);
  const [pendiente, empezar] = useTransition();

  function alternar() {
    const siguiente = !activo;
    empezar(async () => {
      const r = await cambiarAccesoAgentes(siguiente);
      if (r.ok) {
        setActivo(siguiente);
        toast.success(siguiente ? "Acceso de agentes activado" : "Acceso de agentes desactivado");
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <div className="mt-4 flex items-center justify-between gap-4">
      <div>
        <p id="acceso-agentes-etiqueta" className="text-sm font-medium text-ink-primary">
          Acceso de agentes
        </p>
        <p className="text-[13px] text-ink-secondary">
          {activo
            ? "Instinct puede leer el briefing y enviar anotaciones."
            : "Todas las solicitudes de agentes se rechazan con 503."}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        aria-labelledby="acceso-agentes-etiqueta"
        disabled={pendiente}
        onClick={alternar}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
          activo ? "bg-brand" : "bg-border-strong"
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white transition-transform ${
            activo ? "translate-x-5" : ""
          }`}
        />
      </button>
    </div>
  );
}
