import { DelegadosVista } from "@/components/gestion/delegados-vista";
import { requerirAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { listarDelegadosAbiertos } from "@/lib/services/delegados";
import { hoyDelUsuario } from "@/lib/services/hoy";
import { listarPersonas, obtenerYo } from "@/lib/services/personas";

export default async function PaginaDelegados() {
  const usuario = await requerirAal2();
  const db = await crearClienteServidor();
  const [delegados, personas, yo, hoy] = await Promise.all([
    listarDelegadosAbiertos(db),
    listarPersonas(db, { incluirInactivos: true }),
    obtenerYo(db),
    hoyDelUsuario(usuario.id),
  ]);
  return (
    <DelegadosVista
      delegados={delegados}
      personas={personas.map((p) => ({ id: p.id, nombre: p.nombre, cargo: p.cargo }))}
      yoId={yo?.id ?? ""}
      jefes={Object.fromEntries(personas.map((p) => [p.id, p.jefe_id]))}
      hoy={hoy}
    />
  );
}
