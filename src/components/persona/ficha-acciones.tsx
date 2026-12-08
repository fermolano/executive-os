"use client";

import { Check, Plus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { agregarNota, crearRecordatorio, marcarHecho } from "@/app/(app)/personas/actions";
import { cn } from "@/lib/utils";
import { FOCO } from "./fila-persona";

const CAMPO =
  "h-10 w-full rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm font-normal outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-[--brand]";
const ETIQUETA = "flex flex-col gap-1.5 text-sm font-medium text-ink-primary";
const BOTON_BLANCO = cn(
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm font-medium text-ink-primary hover:bg-bg-subtle disabled:opacity-60",
  FOCO,
);
const BOTON_FONDO = cn(
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-bg-subtle px-3 text-sm font-medium text-ink-primary hover:bg-border-subtle disabled:opacity-60",
  FOCO,
);

export function InterruptorEquipo({ incluir }: { incluir: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={incluir}
      onClick={() => router.replace(`${pathname}?equipo=${incluir ? 0 : 1}`, { scroll: false })}
      className={cn("flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm text-ink-secondary", FOCO)}
    >
      <span
        aria-hidden
        className={cn("relative h-5 w-9 rounded-full transition-colors duration-150", incluir ? "bg-brand" : "bg-border-strong")}
      >
        <span
          className={cn(
            "absolute top-0.5 size-4 rounded-full bg-white transition-all duration-150",
            incluir ? "left-[18px]" : "left-0.5",
          )}
        />
      </span>
      Incluir equipo
    </button>
  );
}

export function BotonHecho({ id, personaId }: { id: string; personaId: string }) {
  const [pendiente, empezar] = useTransition();
  return (
    <button
      type="button"
      disabled={pendiente}
      onClick={() =>
        empezar(async () => {
          const r = await marcarHecho(id, personaId);
          if (!r.ok) toast.error(r.error);
          else toast.success(r.reprogramado ? "Hecho. Se repite el próximo año." : "Recordatorio completado");
        })
      }
      className={cn(BOTON_BLANCO, "h-8 px-2.5 text-xs")}
    >
      <Check size={14} strokeWidth={1.75} aria-hidden /> Hecho
    </button>
  );
}

export function FormNota({ personaId }: { personaId: string }) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState<"Personal" | "Reunion_1a1" | "Nota_Rapida">("Personal");
  const [pendiente, empezar] = useTransition();

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className={BOTON_FONDO}>
        <Plus size={16} strokeWidth={1.75} aria-hidden /> Agregar dato personal
      </button>
    );
  }

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    empezar(async () => {
      const r = await agregarNota({ persona_id: personaId, tipo, nota: texto });
      if (r.ok) {
        toast.success("Dato guardado");
        setTexto("");
        setAbierto(false);
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-3 rounded-lg bg-bg-subtle p-4">
      <p className="text-[13px] text-ink-secondary">
        Solo tú ves estas notas. Evita registrar datos de salud, familia u otros datos sensibles que no necesites.
      </p>
      <label className={ETIQUETA}>
        Tipo
        <select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} className={CAMPO}>
          <option value="Personal">Dato personal</option>
          <option value="Reunion_1a1">Reunión 1 a 1</option>
          <option value="Nota_Rapida">Nota rápida</option>
        </select>
      </label>
      <label className={ETIQUETA}>
        Nota
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          required
          maxLength={2000}
          rows={3}
          className={cn(CAMPO, "h-auto py-2")}
        />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setAbierto(false)} className={BOTON_BLANCO}>
          Cancelar
        </button>
        <button
          type="submit"
          disabled={pendiente}
          className={cn(
            "inline-flex h-9 items-center rounded-lg bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60",
            FOCO,
          )}
        >
          {pendiente ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}

export function FormRecordatorio({ personaId }: { personaId: string }) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, empezar] = useTransition();

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className={BOTON_FONDO}>
        <Plus size={16} strokeWidth={1.75} aria-hidden /> Agregar recordatorio
      </button>
    );
  }

  function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    empezar(async () => {
      const r = await crearRecordatorio({
        persona_id: personaId,
        motivo: String(f.get("motivo") ?? ""),
        fecha_objetivo: String(f.get("fecha") ?? ""),
        dias_anticipacion: Number(f.get("anticipacion")) as 0 | 1 | 3,
        recurrencia: String(f.get("recurrencia")) as "Unico" | "Anual",
      });
      if (r.ok) {
        toast.success("Recordatorio guardado");
        setAbierto(false);
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <form onSubmit={guardar} className="grid gap-3 rounded-lg bg-bg-subtle p-4 sm:grid-cols-2">
      <label className={cn(ETIQUETA, "sm:col-span-2")}>
        Motivo
        <input name="motivo" required maxLength={300} className={CAMPO} />
      </label>
      <label className={ETIQUETA}>
        Fecha
        <input name="fecha" type="date" required className={CAMPO} />
      </label>
      <label className={ETIQUETA}>
        Aviso
        <select name="anticipacion" defaultValue="0" className={CAMPO}>
          <option value="0">El mismo día</option>
          <option value="1">1 día antes</option>
          <option value="3">3 días antes</option>
        </select>
      </label>
      <label className={ETIQUETA}>
        Repetición
        <select name="recurrencia" defaultValue="Unico" className={CAMPO}>
          <option value="Unico">Una vez</option>
          <option value="Anual">Cada año</option>
        </select>
      </label>
      <div className="flex items-end justify-end gap-2 sm:col-span-2">
        <button type="button" onClick={() => setAbierto(false)} className={BOTON_BLANCO}>
          Cancelar
        </button>
        <button
          type="submit"
          disabled={pendiente}
          className={cn(
            "inline-flex h-9 items-center rounded-lg bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60",
            FOCO,
          )}
        >
          {pendiente ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
