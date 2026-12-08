"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { guardarPreferencias } from "./actions";

type Props = {
  zona_horaria: string;
  correo_briefing: string;
  briefing_incluye_detalle_personal: boolean;
  dias_alerta_cumpleanos: number;
};

const CAMPO =
  "h-10 rounded-lg border border-border-strong bg-bg-surface px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function FormularioPreferencias(inicial: Props) {
  const [zona, setZona] = useState(inicial.zona_horaria);
  const [correo, setCorreo] = useState(inicial.correo_briefing);
  const [detalle, setDetalle] = useState(inicial.briefing_incluye_detalle_personal);
  const [dias, setDias] = useState(String(inicial.dias_alerta_cumpleanos));
  const [pendiente, empezar] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    empezar(async () => {
      const r = await guardarPreferencias({
        zona_horaria: zona,
        correo_briefing: correo.trim(),
        briefing_incluye_detalle_personal: detalle,
        dias_alerta_cumpleanos: Number(dias),
      });
      if (r.ok) toast.success("Preferencias guardadas");
      else toast.error(r.error);
    });
  }

  return (
    <form onSubmit={enviar} className="mt-4 grid max-w-xl gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
        Zona horaria
        <input value={zona} onChange={(e) => setZona(e.target.value)} className={CAMPO} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
        Correo del briefing
        <input
          type="email"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          placeholder="Vacío: no se envía correo"
          className={CAMPO}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
        Días de alerta de cumpleaños
        <input
          type="number"
          min={0}
          max={30}
          value={dias}
          onChange={(e) => setDias(e.target.value)}
          className={`${CAMPO} w-28 tabular-nums`}
        />
      </label>
      <label className="flex items-start gap-3 text-sm text-ink-primary">
        <input
          type="checkbox"
          checked={detalle}
          onChange={(e) => setDetalle(e.target.checked)}
          className="mt-0.5 size-4 accent-[var(--brand)]"
        />
        <span>
          Incluir detalle personal en el briefing de agentes y correo
          <span className="block text-[13px] text-ink-secondary">
            Datos clave de las personas. Por defecto, apagado.
          </span>
        </span>
      </label>
      <div>
        <button
          type="submit"
          disabled={pendiente}
          className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
        >
          {pendiente ? "Guardando…" : "Guardar preferencias"}
        </button>
      </div>
    </form>
  );
}
