import { BloqueAtencion } from "@/components/hoy/bloque-atencion";
import { BloqueBandeja } from "@/components/hoy/bloque-bandeja";
import { BloquePersonas } from "@/components/hoy/bloque-personas";
import { CajaDual } from "@/components/hoy/caja-dual";
import { requerirAal2 } from "@/lib/auth/sesion";
import type { Briefing } from "@/lib/briefing/tipos";
import { crearClienteServidor } from "@/lib/db/server";

function saludoFecha(fechaIso: string): string {
  const [a, m, d] = fechaIso.split("-").map(Number);
  const f = new Intl.DateTimeFormat("es", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(
    new Date(Date.UTC(a, m - 1, d, 12)),
  );
  return f.charAt(0).toUpperCase() + f.slice(1);
}

export default async function Hoy() {
  const usuario = await requerirAal2();
  const db = await crearClienteServidor();
  // La fecha de "hoy" la calcula SQL con la zona de ajustes_usuario (hoy_local); no se usa la fecha UTC del servidor.
  const { data, error } = await db.rpc("obtener_briefing", { p_user_id: usuario.id });
  const briefing = data as Briefing | null;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink-primary">Hoy</h1>
        {briefing && <p className="text-sm text-ink-secondary">{saludoFecha(briefing.fecha)}</p>}
      </header>
      <CajaDual />
      {error || !briefing ? (
        <p role="alert" className="rounded-lg bg-status-danger-soft p-4 text-sm text-status-danger">
          No pude cargar el resumen de hoy. Recarga la página; si sigue igual, revisa tu conexión.
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
          <BloqueAtencion briefing={briefing} />
          <div className="flex flex-col gap-4">
            <BloquePersonas briefing={briefing} />
            <BloqueBandeja pendientes={briefing.capturas_por_aprobar} />
          </div>
        </div>
      )}
    </div>
  );
}
