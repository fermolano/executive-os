import { PendientesVista } from "@/components/gestion/pendientes-vista";
import { requerirAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { hoyDelUsuario } from "@/lib/services/hoy";
import { listarPendientesAbiertos } from "@/lib/services/pendientes";
import { listarPersonas } from "@/lib/services/personas";

export default async function PaginaPendientes() {
  const usuario = await requerirAal2();
  const db = await crearClienteServidor();
  const [pendientes, personas, hoy] = await Promise.all([
    listarPendientesAbiertos(db),
    listarPersonas(db, { incluirInactivos: true }),
    hoyDelUsuario(usuario.id),
  ]);
  // Solo los activos pueden recibir una delegación; los inactivos solo sirven para mostrar nombres.
  const responsables = personas.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    detalle: [p.cargo, p.area].filter(Boolean).join(" · "),
    activo: p.activo,
  }));
  return (
    <PendientesVista
      pendientes={pendientes}
      responsables={responsables.filter((p) => p.activo)}
      nombresExtra={responsables.filter((p) => !p.activo)}
      hoy={hoy}
    />
  );
}
