"use client";

import { Menu } from "@base-ui/react/menu";
import { MoreHorizontal, Pencil, Plus, UserCheck, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Drawer } from "vaul";
import {
  actualizarPersona,
  cambiarActivo,
  crearPersona,
  type EntradaPersona,
} from "@/app/(app)/personas/actions";
import { CATEGORIAS } from "@/lib/services/personas";
import { cn } from "@/lib/utils";
import { FOCO } from "./fila-persona";

export type OpcionJefe = { id: string; nombre: string; esYo: boolean };

export type PersonaEditable = {
  id: string;
  nombre: string;
  apodos_descriptores: string;
  categoria: string;
  cargo: string;
  area: string;
  empresa_externa: string;
  jefe_id: string | null;
  email: string | null;
  telefono: string | null;
  cumpleanos_dia: number | null;
  cumpleanos_mes: number | null;
  cumpleanos_ano: number | null;
  resumen_personal: string;
  datos_clave: string[];
  activo: boolean;
};

const CAMPO =
  "h-10 w-full rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm font-normal outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-[--brand]";
const ETIQUETA = "flex flex-col gap-1.5 text-sm font-medium text-ink-primary";
const BOTON_BLANCO = cn(
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm font-medium text-ink-primary hover:bg-bg-subtle disabled:opacity-60",
  FOCO,
);
const BOTON_MARCA = cn(
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60",
  FOCO,
);

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function FormPersona({
  persona,
  jefes,
  jefePorDefecto,
  alTerminar,
}: {
  persona?: PersonaEditable;
  jefes: OpcionJefe[];
  jefePorDefecto?: string | null;
  alTerminar: (id?: string) => void;
}) {
  const [pendiente, empezar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const opciones = jefes.filter((j) => j.id !== persona?.id);

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const t = (k: string) => String(f.get(k) ?? "");
    const entrada: EntradaPersona = {
      nombre: t("nombre"),
      apodos_descriptores: t("apodos"),
      categoria: t("categoria") as EntradaPersona["categoria"],
      cargo: t("cargo"),
      area: t("area"),
      empresa_externa: t("empresa"),
      jefe_id: t("jefe") || null,
      email: t("email").trim(),
      telefono: t("telefono"),
      cumpleanos_dia: t("dia"),
      cumpleanos_mes: t("mes"),
      cumpleanos_ano: t("ano"),
      resumen_personal: t("resumen"),
      datos_clave: t("datos")
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean),
    } as EntradaPersona;
    setError(null);
    empezar(async () => {
      let resultado: { ok: true; id?: string } | { ok: false; error: string };
      if (persona) {
        resultado = await actualizarPersona(persona.id, entrada);
      } else {
        resultado = await crearPersona(entrada);
      }
      if (resultado.ok) {
        toast.success(persona ? "Persona actualizada" : "Persona creada");
        alTerminar(resultado.id ?? persona?.id);
      } else {
        setError(resultado.error);
        toast.error(resultado.error);
      }
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <label className={ETIQUETA}>
        Nombre
        <input name="nombre" required maxLength={120} defaultValue={persona?.nombre} className={CAMPO} />
      </label>
      <label className={ETIQUETA}>
        Apodos y descriptores
        <input name="apodos" maxLength={300} defaultValue={persona?.apodos_descriptores} placeholder="La señora del café" className={CAMPO} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={ETIQUETA}>
          Cargo
          <input name="cargo" maxLength={120} defaultValue={persona?.cargo} className={CAMPO} />
        </label>
        <label className={ETIQUETA}>
          Área
          <input name="area" maxLength={120} defaultValue={persona?.area} className={CAMPO} />
        </label>
        <label className={ETIQUETA}>
          Categoría
          <select name="categoria" defaultValue={persona?.categoria ?? "Interno"} className={CAMPO}>
            {CATEGORIAS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className={ETIQUETA}>
          Empresa externa
          <input name="empresa" maxLength={120} defaultValue={persona?.empresa_externa} className={CAMPO} />
        </label>
      </div>
      <label className={ETIQUETA}>
        Jefe
        <select name="jefe" defaultValue={persona ? (persona.jefe_id ?? "") : (jefePorDefecto ?? "")} className={CAMPO}>
          <option value="">Sin jefe</option>
          {opciones.map((j) => (
            <option key={j.id} value={j.id}>
              {j.esYo ? `${j.nombre} (yo, reporte directo)` : j.nombre}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={ETIQUETA}>
          Correo
          <input name="email" type="email" defaultValue={persona?.email ?? ""} className={CAMPO} />
        </label>
        <label className={ETIQUETA}>
          Teléfono
          <input name="telefono" type="tel" maxLength={40} defaultValue={persona?.telefono ?? ""} className={CAMPO} />
        </label>
      </div>
      <fieldset className="grid grid-cols-3 gap-3">
        <legend className="mb-1.5 text-sm font-medium text-ink-primary">Cumpleaños</legend>
        <label className="flex flex-col gap-1.5 text-xs text-ink-secondary">
          Día
          <input name="dia" type="number" min={1} max={31} defaultValue={persona?.cumpleanos_dia ?? ""} className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs text-ink-secondary">
          Mes
          <select name="mes" defaultValue={persona?.cumpleanos_mes ?? ""} className={CAMPO}>
            <option value="">—</option>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-xs text-ink-secondary">
          Año (opcional)
          <input name="ano" type="number" min={1900} max={2100} defaultValue={persona?.cumpleanos_ano ?? ""} className={CAMPO} />
        </label>
      </fieldset>
      <label className={ETIQUETA}>
        Resumen
        <textarea name="resumen" maxLength={2000} rows={3} defaultValue={persona?.resumen_personal} className={cn(CAMPO, "h-auto py-2")} />
      </label>
      <label className={ETIQUETA}>
        Datos clave
        <input name="datos" defaultValue={persona?.datos_clave.join(", ")} placeholder="Separados por comas" className={CAMPO} />
      </label>

      {error && (
        <p role="alert" className="rounded-lg bg-status-danger-soft px-3 py-2 text-sm text-status-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => alTerminar()} className={BOTON_BLANCO}>
          Cancelar
        </button>
        <button type="submit" disabled={pendiente} className={BOTON_MARCA}>
          {pendiente ? "Guardando…" : persona ? "Guardar cambios" : "Crear persona"}
        </button>
      </div>
    </form>
  );
}

function Hoja({
  abierto,
  alCambiar,
  titulo,
  children,
}: {
  abierto: boolean;
  alCambiar: (a: boolean) => void;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <Drawer.Root open={abierto} onOpenChange={alCambiar}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-ink-primary/30" />
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92vh] w-full max-w-xl flex-col rounded-t-[10px] bg-bg-surface shadow-[0_4px_12px_rgba(15,23,42,0.08)] outline-none"
        >
          <div className="overflow-y-auto p-6">
            <Drawer.Title className="mb-4 text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">{titulo}</Drawer.Title>
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export function BotonNuevaPersona({ jefes }: { jefes: OpcionJefe[] }) {
  const [abierto, setAbierto] = useState(false);
  const router = useRouter();
  const yo = jefes.find((j) => j.esYo)?.id ?? null;
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className={BOTON_MARCA}>
        <Plus size={16} strokeWidth={1.75} aria-hidden /> Nueva persona
      </button>
      <Hoja abierto={abierto} alCambiar={setAbierto} titulo="Nueva persona">
        <FormPersona
          jefes={jefes}
          jefePorDefecto={yo}
          alTerminar={(id) => {
            setAbierto(false);
            if (id) router.push(`/personas/${id}`);
          }}
        />
      </Hoja>
    </>
  );
}

export function AccionesPersona({ persona, jefes }: { persona: PersonaEditable; jefes: OpcionJefe[] }) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, empezar] = useTransition();

  function alternar() {
    if (persona.activo && !window.confirm(`¿Desactivar a ${persona.nombre}? No se borra: deja de aparecer en el directorio.`)) return;
    empezar(async () => {
      const r = await cambiarActivo(persona.id, !persona.activo);
      if (r.ok) toast.success(persona.activo ? "Persona desactivada" : "Persona reactivada");
      else toast.error(r.error);
    });
  }

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => setAbierto(true)} className={cn(BOTON_BLANCO, "min-h-11 sm:min-h-9")}>
        <Pencil size={16} strokeWidth={1.75} aria-hidden /> Editar
      </button>
      <Menu.Root>
        <Menu.Trigger
          disabled={pendiente}
          aria-label="Más acciones"
          className={cn(
            "inline-flex size-11 items-center justify-center rounded-lg text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary disabled:opacity-60 sm:size-9",
            FOCO,
          )}
        >
          <MoreHorizontal size={18} strokeWidth={1.75} aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner align="end" sideOffset={4} className="z-50">
            <Menu.Popup className="min-w-44 rounded-lg border border-border-subtle bg-bg-surface p-1 shadow-[0_4px_12px_rgba(15,23,42,0.08)] outline-none">
              <Menu.Item
                onClick={alternar}
                className={cn(
                  "flex min-h-11 cursor-default items-center gap-2 rounded-md px-3 text-sm outline-none data-[highlighted]:bg-bg-subtle sm:min-h-9",
                  persona.activo ? "text-status-danger" : "text-ink-primary",
                )}
              >
                {persona.activo ? (
                  <UserX size={16} strokeWidth={1.75} aria-hidden />
                ) : (
                  <UserCheck size={16} strokeWidth={1.75} aria-hidden />
                )}
                {persona.activo ? "Desactivar" : "Reactivar"}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <Hoja abierto={abierto} alCambiar={setAbierto} titulo="Editar persona">
        <FormPersona persona={persona} jefes={jefes} alTerminar={() => setAbierto(false)} />
      </Hoja>
    </div>
  );
}
