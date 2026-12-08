import Link from "next/link";
import { requerirAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { InterruptorAgentes } from "./acceso-agentes";
import { FormularioPreferencias } from "./preferencias";
import { BotonRevocar, CrearToken } from "./tokens";

import { ETIQUETA_ALCANCE, type Permiso } from "@/lib/agents/tipos";

function crearFormato(zona: string): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: zona });
  } catch {
    return new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });
  }
}

const TH = "px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-secondary";
const TD = "px-3 py-2.5 text-sm";

export default async function PaginaAjustes() {
  await requerirAal2();
  const supabase = await crearClienteServidor();
  const [ajustes, tokens, log] = await Promise.all([
    supabase.from("ajustes_usuario").select("*").maybeSingle(),
    supabase
      .from("agent_tokens")
      .select("id, nombre, permiso, alcances, prefijo, ultimo_uso_at, revocado_at, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("agent_access_log")
      .select("id, created_at, ruta, metodo, estado_http, resultado")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const a = ajustes.data;
  const formato = crearFormato(a?.zona_horaria ?? "America/Bogota");
  const hora = (iso: string | null) => (iso ? formato.format(new Date(iso)) : "Nunca");

  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink-primary">Ajustes</h1>

      <section aria-labelledby="h-prefs" className="border-t border-border-subtle pt-8">
        <h2 id="h-prefs" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
          Preferencias
        </h2>
        <FormularioPreferencias
          zona_horaria={a?.zona_horaria ?? "America/Bogota"}
          correo_briefing={a?.correo_briefing ?? ""}
          briefing_incluye_detalle_personal={a?.briefing_incluye_detalle_personal ?? false}
          dias_alerta_cumpleanos={a?.dias_alerta_cumpleanos ?? 3}
        />
      </section>

      <section aria-labelledby="h-agentes" className="border-t border-border-subtle pt-8">
        <h2 id="h-agentes" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
          Agentes
        </h2>
        <InterruptorAgentes activo={a?.acceso_agentes_activo ?? true} />

        <h3 className="mt-8 text-sm font-semibold text-ink-primary">Tokens</h3>
        <p className="mt-1 text-[13px] text-ink-secondary">
          Un token puede tener varios alcances. Se muestra una sola vez al crearlo.
        </p>
        <CrearToken />

        {tokens.error ? (
          <p role="alert" className="mt-4 text-sm text-status-danger">No se pudieron cargar los tokens.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-bg-subtle">
                <tr>
                  <th className={TH}>Nombre</th>
                  <th className={TH}>Alcances</th>
                  <th className={TH}>Prefijo</th>
                  <th className={TH}>Último uso</th>
                  <th className={TH}><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {(tokens.data ?? []).length === 0 && (
                  <tr><td colSpan={5} className={`${TD} text-ink-secondary`}>Sin tokens.</td></tr>
                )}
                {(tokens.data ?? []).map((t) => (
                  <tr key={t.id} className="border-t border-border-subtle">
                    <td className={`${TD} font-medium text-ink-primary`}>{t.nombre}</td>
                    <td className={`${TD} text-ink-secondary`}>{(t.alcances ?? [t.permiso]).map((a) => ETIQUETA_ALCANCE[a as Permiso] ?? a).join(", ")}</td>
                    <td className={`${TD} font-medium tracking-wide text-ink-secondary`}>{t.prefijo}</td>
                    <td className={`${TD} tabular-nums text-ink-secondary`}>{hora(t.ultimo_uso_at)}</td>
                    <td className={`${TD} text-right`}>
                      {t.revocado_at ? (
                        <span className="rounded bg-bg-subtle px-2 py-1 text-[13px] text-ink-muted">Revocado</span>
                      ) : (
                        <BotonRevocar id={t.id} nombre={t.nombre} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="h-importar" className="border-t border-border-subtle pt-8">
        <h2 id="h-importar" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
          Importar organigrama
        </h2>
        <p className="mt-1 text-[13px] text-ink-secondary">Carga personas y jefes desde un CSV, con vista previa.</p>
        <Link href="/ajustes/importar" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
          Importar CSV
        </Link>
      </section>

      <section aria-labelledby="h-log" className="border-t border-border-subtle pt-8">
        <h2 id="h-log" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
          Registro de accesos
        </h2>
        <p className="mt-1 text-[13px] text-ink-secondary">
          Últimos 100. Solo metadatos: nunca el contenido de anotaciones ni del briefing.
        </p>
        {log.error ? (
          <p role="alert" className="mt-4 text-sm text-status-danger">No se pudo cargar el registro.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="bg-bg-subtle">
                <tr>
                  <th className={TH}>Hora</th>
                  <th className={TH}>Ruta</th>
                  <th className={TH}>Estado</th>
                  <th className={TH}>Resultado</th>
                </tr>
              </thead>
              <tbody>
                {(log.data ?? []).length === 0 && (
                  <tr><td colSpan={4} className={`${TD} text-ink-secondary`}>Sin accesos todavía.</td></tr>
                )}
                {(log.data ?? []).map((l) => (
                  <tr key={l.id} className="border-t border-border-subtle">
                    <td className={`${TD} tabular-nums text-ink-secondary`}>{hora(l.created_at)}</td>
                    <td className={`${TD} text-ink-primary`}>{l.metodo} {l.ruta}</td>
                    <td className={`${TD} tabular-nums ${l.estado_http >= 400 ? "text-status-danger" : "text-ink-secondary"}`}>
                      {l.estado_http}
                    </td>
                    <td className={`${TD} text-ink-secondary`}>{l.resultado}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
