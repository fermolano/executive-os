"use client";

import { useActionState } from "react";
import { iniciarSesion, type EstadoForm } from "./actions";

const inicial: EstadoForm = { error: null };

export function FormularioLogin() {
  const [estado, accion, pendiente] = useActionState(iniciarSesion, inicial);
  return (
    <form action={accion} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
        Correo
        <input
          name="correo"
          type="email"
          autoComplete="email"
          required
          className="h-10 rounded-lg border border-border-strong bg-bg-surface px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-brand"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
        Contraseña
        <input
          name="clave"
          type="password"
          autoComplete="current-password"
          required
          className="h-10 rounded-lg border border-border-strong bg-bg-surface px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-brand"
        />
      </label>
      {estado.error && (
        <p role="alert" className="rounded-lg bg-status-danger-soft px-3 py-2 text-sm text-status-danger">
          {estado.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pendiente}
        className="h-10 rounded-lg bg-brand text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
      >
        {pendiente ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
