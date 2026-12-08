"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { delegarPendienteAccion } from "@/app/(app)/pendientes/actions";
import { BOTON_BLANCO, BOTON_MARCA, CAMPO, ETIQUETA } from "./estilos";
import { Hoja } from "./hoja";

export type OpcionResponsable = { id: string; nombre: string; detalle: string };

export function ModalDelegar({
  pendiente,
  responsables,
  onCerrar,
}: {
  pendiente: { id: string; titulo: string; fecha_limite: string | null } | null;
  responsables: OpcionResponsable[];
  onCerrar: () => void;
}) {
  return (
    <Hoja
      abierto={pendiente !== null}
      onCambio={(a) => !a && onCerrar()}
      titulo="Delegar pendiente"
      descripcion={pendiente?.titulo ?? ""}
    >
      {pendiente && <FormularioDelegar key={pendiente.id} pendiente={pendiente} responsables={responsables} onCerrar={onCerrar} />}
    </Hoja>
  );
}

function FormularioDelegar({
  pendiente,
  responsables,
  onCerrar,
}: {
  pendiente: { id: string; titulo: string; fecha_limite: string | null };
  responsables: OpcionResponsable[];
  onCerrar: () => void;
}) {
  const [pendienteAccion, empezar] = useTransition();
  const [error, setError] = useState("");

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const fechaLimite = String(f.get("limite") ?? "");
    const checkin = String(f.get("checkin") ?? "");
    if (checkin && checkin > fechaLimite) {
      setError("El check-in no puede ser posterior a la fecha límite.");
      return;
    }
    setError("");
    empezar(async () => {
      const r = await delegarPendienteAccion({
        pendienteId: pendiente.id,
        personaId: String(f.get("responsable") ?? ""),
        fechaLimite,
        fechaCheckin: checkin || null,
      });
      if (r.ok) {
        toast.success("Pendiente delegado. Ya está en Delegados.");
        onCerrar();
      } else {
        setError(r.error);
        toast.error(r.error);
      }
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <label className={ETIQUETA}>
        Responsable
        <select name="responsable" required defaultValue="" className={CAMPO}>
          <option value="" disabled>
            Elige una persona
          </option>
          {responsables.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nombre}
              {r.detalle ? ` · ${r.detalle}` : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={ETIQUETA}>
          Fecha límite
          <input name="limite" type="date" required defaultValue={pendiente.fecha_limite ?? ""} className={CAMPO} />
        </label>
        <label className={ETIQUETA}>
          Check-in (opcional)
          <input name="checkin" type="date" className={CAMPO} />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-status-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCerrar} className={BOTON_BLANCO}>
          Cancelar
        </button>
        <button type="submit" disabled={pendienteAccion} className={BOTON_MARCA}>
          {pendienteAccion ? "Delegando…" : "Delegar"}
        </button>
      </div>
    </form>
  );
}
