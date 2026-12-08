"use client";

import { useEffect, useState } from "react";
import { iniciarEnrolamiento } from "../actions";
import type { Enrolamiento } from "../enrolamiento";
import { FormularioCodigo } from "./formulario-codigo";

export function Enrolar() {
  const [datos, setDatos] = useState<Enrolamiento | null>(null);

  useEffect(() => {
    let activo = true;
    iniciarEnrolamiento().then((r) => {
      if (activo) setDatos(r);
    });
    return () => {
      activo = false;
    };
  }, []);

  if (!datos) return <p className="mt-4 text-sm text-ink-secondary">Preparando el código QR…</p>;
  if ("error" in datos) {
    return (
      <p role="alert" className="mt-4 rounded-lg bg-status-danger-soft px-3 py-2 text-sm text-status-danger">
        {datos.error}
      </p>
    );
  }
  return (
    <div>
      <p className="mt-2 text-sm text-ink-secondary">
        Escanea el código con tu app de autenticación y escribe el código que te muestra.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={datos.qr} alt="Código QR para tu app de autenticación" width={176} height={176} className="mx-auto mt-4" />
      <p className="mt-3 text-center text-xs text-ink-muted">
        ¿No puedes escanear? Usa esta clave: <span className="font-mono text-ink-secondary">{datos.secreto}</span>
      </p>
      <FormularioCodigo factorId={datos.factorId} />
    </div>
  );
}
