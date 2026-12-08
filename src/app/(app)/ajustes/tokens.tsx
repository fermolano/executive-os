"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ALCANCES, ETIQUETA_ALCANCE, PREAJUSTES_TOKEN, type Permiso } from "@/lib/agents/tipos";
import { crearTokenAgente, revocarToken } from "./actions";

const CAMPO =
  "h-10 rounded-lg border border-border-strong bg-bg-surface px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function CrearToken() {
  const [nombre, setNombre] = useState("");
  const [preajuste, setPreajuste] = useState("lectura-anotaciones");
  const [alcances, setAlcances] = useState<Permiso[]>(PREAJUSTES_TOKEN[1].alcances);
  const [creado, setCreado] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();

  function elegirPreajuste(id: string) {
    setPreajuste(id);
    const p = PREAJUSTES_TOKEN.find((x) => x.id === id);
    if (p) setAlcances(p.alcances);
  }

  function alternar(alcance: Permiso, marcado: boolean) {
    setPreajuste("personalizado");
    setAlcances((prev) => (marcado ? [...prev, alcance] : prev.filter((a) => a !== alcance)));
  }

  function crear(e: React.FormEvent) {
    e.preventDefault();
    if (alcances.length === 0) {
      toast.error("Marca al menos un alcance.");
      return;
    }
    empezar(async () => {
      const r = await crearTokenAgente({ nombre, alcances });
      if (r.ok) {
        setCreado(r.token);
        setNombre("");
        toast.success("Token creado");
      } else {
        toast.error(r.error);
      }
    });
  }

  async function copiar() {
    if (!creado) return;
    try {
      await navigator.clipboard.writeText(creado);
      toast.success("Token copiado");
    } catch {
      toast.error("No se pudo copiar. Selecciónalo y cópialo a mano.");
    }
  }

  return (
    <div className="mt-4">
      <form onSubmit={crear} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
            Nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} required placeholder="Instinct" className={`${CAMPO} w-56`} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
            Preajuste
            <select value={preajuste} onChange={(e) => elegirPreajuste(e.target.value)} className={CAMPO}>
              {PREAJUSTES_TOKEN.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.etiqueta}
                </option>
              ))}
              <option value="personalizado">Personalizado</option>
            </select>
          </label>
          <button type="submit" disabled={pendiente} className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60">
            {pendiente ? "Creando…" : "Crear token"}
          </button>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-ink-primary">Qué puede hacer este token</legend>
          {ALCANCES.map((a) => (
            <label key={a} className="flex min-h-8 cursor-pointer items-center gap-2 text-sm text-ink-primary">
              <input type="checkbox" checked={alcances.includes(a)} onChange={(e) => alternar(a, e.target.checked)} className="size-4 accent-brand" />
              {ETIQUETA_ALCANCE[a]}
            </label>
          ))}
        </fieldset>
      </form>

      {creado && (
        <div role="status" className="mt-4 rounded-lg bg-brand-soft p-4">
          <p className="text-sm font-medium text-ink-primary">Copia el token ahora. No se vuelve a mostrar.</p>
          <p className="mt-2 break-all text-sm font-medium tracking-wide text-ink-primary">{creado}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={copiar} className="h-9 rounded-lg bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover">
              Copiar
            </button>
            <button type="button" onClick={() => setCreado(null)} className="h-9 rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm font-medium text-ink-primary hover:bg-bg-subtle">
              Ya lo guardé
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function BotonRevocar({ id, nombre }: { id: string; nombre: string }) {
  const [pendiente, empezar] = useTransition();

  function revocar() {
    if (!window.confirm(`¿Revocar el token «${nombre}»? Los agentes que lo usan dejarán de funcionar.`)) return;
    empezar(async () => {
      const r = await revocarToken(id);
      if (r.ok) toast.success("Token revocado");
      else toast.error(r.error);
    });
  }

  return (
    <button type="button" onClick={revocar} disabled={pendiente} className="h-8 rounded-lg bg-status-danger-soft px-3 text-[13px] font-medium text-status-danger hover:opacity-80 disabled:opacity-60">
      Revocar
    </button>
  );
}
