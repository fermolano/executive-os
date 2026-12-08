"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { crearTokenAgente, revocarToken } from "./actions";

const PERMISOS = [
  { valor: "briefing:read", etiqueta: "Leer briefing" },
  { valor: "capture:write", etiqueta: "Enviar anotaciones" },
] as const;

const CAMPO =
  "h-10 rounded-lg border border-border-strong bg-bg-surface px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function CrearToken() {
  const [nombre, setNombre] = useState("");
  const [permiso, setPermiso] = useState<(typeof PERMISOS)[number]["valor"]>("briefing:read");
  const [creado, setCreado] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();

  function crear(e: React.FormEvent) {
    e.preventDefault();
    empezar(async () => {
      const r = await crearTokenAgente({ nombre, permiso });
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
      <form onSubmit={crear} className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
          Nombre
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={80}
            required
            placeholder="Instinct, briefing"
            className={`${CAMPO} w-56`}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
          Permiso
          <select
            value={permiso}
            onChange={(e) => setPermiso(e.target.value as typeof permiso)}
            className={CAMPO}
          >
            {PERMISOS.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.etiqueta}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={pendiente}
          className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
        >
          {pendiente ? "Creando…" : "Crear token"}
        </button>
      </form>

      {creado && (
        <div role="status" className="mt-4 rounded-lg bg-brand-soft p-4">
          <p className="text-sm font-medium text-ink-primary">
            Copia el token ahora. No se vuelve a mostrar.
          </p>
          <p className="mt-2 break-all text-sm font-medium tracking-wide text-ink-primary">{creado}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={copiar}
              className="h-9 rounded-lg bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover"
            >
              Copiar
            </button>
            <button
              type="button"
              onClick={() => setCreado(null)}
              className="h-9 rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm font-medium text-ink-primary hover:bg-bg-subtle"
            >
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
    <button
      type="button"
      onClick={revocar}
      disabled={pendiente}
      className="h-8 rounded-lg bg-status-danger-soft px-3 text-[13px] font-medium text-status-danger hover:opacity-80 disabled:opacity-60"
    >
      Revocar
    </button>
  );
}
