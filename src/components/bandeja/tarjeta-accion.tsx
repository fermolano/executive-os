"use client";

import {
  AlertCircle,
  Bell,
  CircleCheck,
  CircleHelp,
  ListTodo,
  MessageSquareReply,
  Pencil,
  StickyNote,
  UserCheck,
  UserCog,
  UserPlus,
} from "lucide-react";
import { useId } from "react";
import { CAMPO, ETIQUETA, FOCO } from "@/components/gestion/estilos";
import type { Accion, PersonaRef } from "@/lib/ai/esquemas";
import type { Registro } from "@/lib/services/bandeja";
import { cn } from "@/lib/utils";
import { DiffCampo, textoValor } from "./diff-campo";

export type PersonaOpcion = { id: string; nombre: string; cargo: string };
export type PersonaNuevaOpcion = { ref: string; nombre: string };

type Props = {
  accion: Accion;
  onCambio: (a: Accion) => void;
  incluida: boolean;
  onIncluir: (v: boolean) => void;
  conflicto: string | null;
  personas: PersonaOpcion[];
  nuevas: PersonaNuevaOpcion[];
  registros: Record<string, Registro>;
};

const ICONOS = {
  persona_nueva: UserPlus,
  nota_persona: StickyNote,
  recordatorio: Bell,
  pregunta: CircleHelp,
  pendiente: ListTodo,
  delegado: UserCheck,
  cerrar_item: CircleCheck,
  responder_pregunta: MessageSquareReply,
  actualizar_persona: UserCog,
  actualizar_item: Pencil,
} as const;

const VERBOS: Record<Accion["tipo"], string> = {
  persona_nueva: "Propone agregar a una persona",
  nota_persona: "Propone anotar sobre una persona",
  recordatorio: "Propone un recordatorio",
  pregunta: "Propone una pregunta por resolver",
  pendiente: "Propone un pendiente tuyo",
  delegado: "Propone delegar",
  cerrar_item: "Propone cerrar",
  responder_pregunta: "Propone responder una pregunta",
  actualizar_persona: "Propone actualizar a una persona",
  actualizar_item: "Propone cambiar un ítem abierto",
};

const AREA = cn(CAMPO, "h-auto min-h-20 py-2");

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className={cn(ETIQUETA, "text-[13px]")}>
      {etiqueta}
      {children}
    </label>
  );
}

function SelectorPersona({
  etiqueta,
  valor,
  onCambio,
  personas,
  nuevas,
  opcional,
}: {
  etiqueta: string;
  valor: PersonaRef | null | undefined;
  onCambio: (v: PersonaRef | null) => void;
  personas: PersonaOpcion[];
  nuevas: PersonaNuevaOpcion[];
  opcional: boolean;
}) {
  const ambigua = valor && "ambigua" in valor ? valor.ambigua : null;
  const actual = !valor ? "" : "id" in valor ? `id:${valor.id}` : "nueva_ref" in valor ? `nueva:${valor.nueva_ref}` : "";
  const opciones = ambigua ? personas.filter((p) => ambigua.includes(p.id)) : personas;
  return (
    <div className="flex flex-col gap-1">
      <Campo etiqueta={etiqueta}>
        <select
          value={actual}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "") onCambio(null);
            else if (v.startsWith("nueva:")) onCambio({ nueva_ref: v.slice(6) });
            else onCambio({ id: v.slice(3) });
          }}
          className={cn(CAMPO, ambigua && "border-status-warn")}
        >
          {ambigua ? (
            <option value="" disabled>
              Elige una persona
            </option>
          ) : (
            <option value="" disabled={!opcional}>
              {opcional ? "Sin persona" : "Elige una persona"}
            </option>
          )}
          {opciones.map((p) => (
            <option key={p.id} value={`id:${p.id}`}>
              {p.nombre}
              {p.cargo ? ` · ${p.cargo}` : ""}
            </option>
          ))}
          {!ambigua &&
            nuevas.map((n) => (
              <option key={n.ref} value={`nueva:${n.ref}`}>
                {n.nombre || "Persona nueva"} (nueva)
              </option>
            ))}
        </select>
      </Campo>
      {ambigua && (
        <p className="text-xs font-medium text-status-warn">
          Hay {ambigua.length} personas que encajan: elige a quién te referías.
        </p>
      )}
    </div>
  );
}

export function TarjetaAccion({ accion, onCambio, incluida, onIncluir, conflicto, personas, nuevas, registros }: Props) {
  const idCheck = useId();
  const Icono = ICONOS[accion.tipo];
  const ref = "ref" in accion && typeof accion.ref === "object" ? accion.ref : null;
  const registro = ref ? registros[`${ref.tabla}:${ref.id}`] : undefined;
  const actual = registro?.actual ?? {};
  const nombrePersona = (id: unknown) =>
    typeof id === "string" ? (personas.find((p) => p.id === id)?.nombre ?? "(desconocida)") : null;
  const set = (patch: Record<string, unknown>) => onCambio({ ...accion, ...patch } as Accion);
  const selector = (
    etiqueta: string,
    valor: PersonaRef | null | undefined,
    cambio: (v: PersonaRef | null) => void,
    opcional: boolean,
  ) => (
    <SelectorPersona etiqueta={etiqueta} valor={valor} onCambio={cambio} personas={personas} nuevas={nuevas} opcional={opcional} />
  );

  let cuerpo: React.ReactNode = null;
  switch (accion.tipo) {
    case "persona_nueva":
      cuerpo = (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Nombre">
            <input value={accion.nombre} onChange={(e) => set({ nombre: e.target.value })} className={CAMPO} />
          </Campo>
          <Campo etiqueta="Categoría">
            <select value={accion.categoria} onChange={(e) => set({ categoria: e.target.value })} className={CAMPO}>
              {["Interno", "Junta Directiva", "Proveedor", "Cliente", "Aliado/Externo"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Cargo">
            <input value={accion.cargo} onChange={(e) => set({ cargo: e.target.value })} className={CAMPO} />
          </Campo>
          <Campo etiqueta="Área">
            <input value={accion.area} onChange={(e) => set({ area: e.target.value })} className={CAMPO} />
          </Campo>
        </div>
      );
      break;
    case "nota_persona":
      cuerpo = (
        <div className="flex flex-col gap-3">
          {selector("Persona", accion.persona, (v) => v && set({ persona: v }), false)}
          <Campo etiqueta="Nota">
            <textarea value={accion.nota} onChange={(e) => set({ nota: e.target.value })} className={AREA} />
          </Campo>
          <Campo etiqueta="Tipo de nota">
            <select value={accion.tipo_nota} onChange={(e) => set({ tipo_nota: e.target.value })} className={CAMPO}>
              <option value="Nota_Rapida">Nota rápida</option>
              <option value="Personal">Personal</option>
              <option value="Reunion_1a1">Reunión 1 a 1</option>
            </select>
          </Campo>
        </div>
      );
      break;
    case "recordatorio":
      cuerpo = (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">{selector("Persona", accion.persona, (v) => v && set({ persona: v }), false)}</div>
          <Campo etiqueta="Motivo">
            <input value={accion.motivo} onChange={(e) => set({ motivo: e.target.value })} className={CAMPO} />
          </Campo>
          <Campo etiqueta="Fecha">
            <input type="date" value={accion.fecha_objetivo} onChange={(e) => set({ fecha_objetivo: e.target.value })} className={CAMPO} />
          </Campo>
          <Campo etiqueta="Avisar con anticipación">
            <select
              value={[0, 1, 3].includes(accion.dias_anticipacion) ? accion.dias_anticipacion : accion.dias_anticipacion >= 3 ? 3 : accion.dias_anticipacion >= 1 ? 1 : 0}
              onChange={(e) => set({ dias_anticipacion: Number(e.target.value) })}
              className={CAMPO}
            >
              <option value={0}>El mismo día</option>
              <option value={1}>1 día antes</option>
              <option value={3}>3 días antes</option>
            </select>
          </Campo>
          <Campo etiqueta="Repetición">
            <select value={accion.recurrencia} onChange={(e) => set({ recurrencia: e.target.value })} className={CAMPO}>
              <option value="Unico">Una vez</option>
              <option value="Anual">Cada año</option>
            </select>
          </Campo>
        </div>
      );
      break;
    case "pregunta":
      cuerpo = (
        <div className="flex flex-col gap-3">
          {selector("Persona a quien preguntar", accion.persona, (v) => set({ persona: v }), true)}
          <Campo etiqueta="Pregunta">
            <textarea value={accion.pregunta} onChange={(e) => set({ pregunta: e.target.value })} className={AREA} />
          </Campo>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Tema">
              <input value={accion.tema} onChange={(e) => set({ tema: e.target.value })} className={CAMPO} />
            </Campo>
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-ink-primary sm:mt-6">
              <input type="checkbox" checked={accion.es_critica} onChange={(e) => set({ es_critica: e.target.checked })} className={cn("size-4", FOCO)} />
              Es crítica (bloquea una decisión)
            </label>
          </div>
        </div>
      );
      break;
    case "pendiente":
      cuerpo = (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Campo etiqueta="Título">
              <input value={accion.titulo} onChange={(e) => set({ titulo: e.target.value })} className={CAMPO} />
            </Campo>
          </div>
          {selector("Persona relacionada", accion.persona, (v) => set({ persona: v }), true)}
          <Campo etiqueta="Prioridad">
            <select value={accion.prioridad} onChange={(e) => set({ prioridad: e.target.value })} className={CAMPO}>
              <option>Alta</option>
              <option>Media</option>
              <option>Baja</option>
            </select>
          </Campo>
          <Campo etiqueta="Fecha límite">
            <input type="date" value={accion.fecha_limite ?? ""} onChange={(e) => set({ fecha_limite: e.target.value || null })} className={CAMPO} />
          </Campo>
        </div>
      );
      break;
    case "delegado":
      cuerpo = (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Campo etiqueta="Tarea">
              <input value={accion.tarea} onChange={(e) => set({ tarea: e.target.value })} className={CAMPO} />
            </Campo>
          </div>
          <div className="sm:col-span-2">{selector("Responsable", accion.persona, (v) => v && set({ persona: v }), false)}</div>
          <Campo etiqueta="Fecha límite">
            <input type="date" value={accion.fecha_limite} onChange={(e) => set({ fecha_limite: e.target.value })} className={CAMPO} />
          </Campo>
          <Campo etiqueta="Check-in (opcional)">
            <input type="date" value={accion.fecha_checkin ?? ""} onChange={(e) => set({ fecha_checkin: e.target.value || null })} className={CAMPO} />
          </Campo>
        </div>
      );
      break;
    case "cerrar_item":
      cuerpo = (
        <div className="flex flex-col gap-3">
          <DiffCampo
            etiqueta="Estado"
            antes={actual.estado ?? "Abierto"}
            despues={accion.ref.tabla === "recordatorios_persona" ? "Hecho" : "Completado"}
          />
          {accion.ref.tabla !== "recordatorios_persona" && (
            <Campo etiqueta="Nota de cierre (opcional)">
              <input value={accion.nota ?? ""} onChange={(e) => set({ nota: e.target.value })} className={CAMPO} />
            </Campo>
          )}
        </div>
      );
      break;
    case "responder_pregunta":
      cuerpo = (
        <DiffCampo
          etiqueta="Respuesta"
          antes={actual.respuesta}
          despues={
            <textarea
              aria-label="Respuesta"
              value={accion.respuesta}
              onChange={(e) => set({ respuesta: e.target.value })}
              className={cn(AREA, "w-full min-w-64")}
            />
          }
        />
      );
      break;
    case "actualizar_persona": {
      const c = accion.cambios;
      const cambia = (k: string, v: unknown) => set({ cambios: { ...c, [k]: v } });
      const texto = (k: "cargo" | "area" | "apodos_descriptores", etiqueta: string) =>
        c[k] !== undefined && (
          <DiffCampo
            etiqueta={etiqueta}
            antes={actual[k]}
            despues={<input aria-label={etiqueta} value={c[k] ?? ""} onChange={(e) => cambia(k, e.target.value)} className={CAMPO} />}
          />
        );
      cuerpo = (
        <div className="flex flex-col gap-3">
          {texto("cargo", "Cargo")}
          {texto("area", "Área")}
          {texto("apodos_descriptores", "Apodos y descriptores")}
          {c.jefe_id !== undefined && (
            <DiffCampo
              etiqueta="Jefe"
              antes={nombrePersona(actual.jefe_id)}
              despues={
                <select
                  aria-label="Jefe"
                  value={c.jefe_id ?? ""}
                  onChange={(e) => cambia("jefe_id", e.target.value || null)}
                  className={CAMPO}
                >
                  <option value="">Sin jefe</option>
                  {personas
                    .filter((p) => p.id !== accion.ref.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                </select>
              }
            />
          )}
          {c.cumpleanos_dia !== undefined && c.cumpleanos_mes !== undefined && (
            <DiffCampo
              etiqueta="Cumpleaños (día / mes)"
              antes={actual.cumpleanos_dia ? `${actual.cumpleanos_dia}/${actual.cumpleanos_mes}` : null}
              despues={
                <span className="flex items-center gap-1">
                  <input
                    aria-label="Día"
                    type="number"
                    min={1}
                    max={31}
                    value={c.cumpleanos_dia ?? ""}
                    onChange={(e) => cambia("cumpleanos_dia", e.target.value ? Number(e.target.value) : null)}
                    className={cn(CAMPO, "w-16")}
                  />
                  /
                  <input
                    aria-label="Mes"
                    type="number"
                    min={1}
                    max={12}
                    value={c.cumpleanos_mes ?? ""}
                    onChange={(e) => cambia("cumpleanos_mes", e.target.value ? Number(e.target.value) : null)}
                    className={cn(CAMPO, "w-16")}
                  />
                </span>
              }
            />
          )}
          {(accion.datos_clave_agregar ?? []).length > 0 && (
            <DiffCampo etiqueta="Datos clave: agregar" antes={null} despues={(accion.datos_clave_agregar ?? []).join(", ")} />
          )}
          {(accion.datos_clave_quitar ?? []).length > 0 && (
            <DiffCampo etiqueta="Datos clave: quitar" antes={(accion.datos_clave_quitar ?? []).join(", ")} despues="(quitado)" />
          )}
        </div>
      );
      break;
    }
    case "actualizar_item": {
      const c = accion.cambios;
      const cambia = (k: string, v: unknown) => set({ cambios: { ...c, [k]: v } });
      const fecha = (k: "fecha_limite" | "fecha_checkin", etiqueta: string) =>
        c[k] !== undefined && (
          <DiffCampo
            etiqueta={etiqueta}
            antes={actual[k]}
            despues={<input aria-label={etiqueta} type="date" value={c[k] ?? ""} onChange={(e) => cambia(k, e.target.value)} className={CAMPO} />}
          />
        );
      cuerpo = (
        <div className="flex flex-col gap-3">
          {fecha("fecha_limite", "Fecha límite")}
          {fecha("fecha_checkin", "Check-in")}
          {c.prioridad !== undefined && (
            <DiffCampo
              etiqueta="Prioridad"
              antes={actual.prioridad}
              despues={
                <select aria-label="Prioridad" value={c.prioridad} onChange={(e) => cambia("prioridad", e.target.value)} className={CAMPO}>
                  <option>Alta</option>
                  <option>Media</option>
                  <option>Baja</option>
                </select>
              }
            />
          )}
          {c.persona_id !== undefined && (
            <DiffCampo
              etiqueta="Persona"
              antes={nombrePersona(actual.persona_id)}
              despues={
                <select
                  aria-label="Persona"
                  value={c.persona_id ?? ""}
                  onChange={(e) => cambia("persona_id", e.target.value || null)}
                  className={CAMPO}
                >
                  {accion.ref.tabla !== "delegados" && <option value="">Sin persona</option>}
                  {personas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              }
            />
          )}
        </div>
      );
      break;
    }
  }

  return (
    <li className={cn("rounded-lg border border-dashed p-3", conflicto ? "border-status-danger" : "border-border-strong", !incluida && "opacity-60")}>
      <div className="mb-3 flex items-start gap-3">
        <input
          id={idCheck}
          type="checkbox"
          checked={incluida && !conflicto}
          disabled={Boolean(conflicto)}
          onChange={(e) => onIncluir(e.target.checked)}
          aria-label={`Incluir: ${VERBOS[accion.tipo]}`}
          className={cn("mt-0.5 size-5 shrink-0", FOCO)}
        />
        <Icono size={18} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0 text-ink-secondary" />
        <div className="min-w-0 flex-1">
          <label htmlFor={idCheck} className="text-sm font-medium text-ink-primary">
            {VERBOS[accion.tipo]}
          </label>
          {ref && (
            <p className="truncate text-[13px] text-ink-secondary">
              {registro ? textoValor(registro.titulo) : "Registro no encontrado"}
            </p>
          )}
        </div>
        {conflicto ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-status-danger-soft px-2 py-0.5 text-xs font-medium text-status-danger">
            <AlertCircle size={14} strokeWidth={1.75} aria-hidden />
            {conflicto === "Cambió desde la propuesta." ? "Cambió desde la propuesta" : conflicto.replace(/\.$/, "")}
          </span>
        ) : (
          <span className="shrink-0 rounded-md bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">Propuesta</span>
        )}
      </div>
      <fieldset disabled={Boolean(conflicto)} className="min-w-0 border-0 p-0">
        {cuerpo}
      </fieldset>
    </li>
  );
}
