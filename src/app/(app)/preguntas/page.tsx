import { PreguntasVista } from "@/components/gestion/preguntas-vista";
import { requerirAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { hoyDelUsuario } from "@/lib/services/hoy";
import { listarPersonas } from "@/lib/services/personas";
import { listarPreguntas } from "@/lib/services/preguntas";

export default async function PaginaPreguntas() {
  const usuario = await requerirAal2();
  const db = await crearClienteServidor();
  const [preguntas, personas, hoy] = await Promise.all([
    listarPreguntas(db),
    listarPersonas(db, { incluirInactivos: true }),
    hoyDelUsuario(usuario.id),
  ]);
  return (
    <PreguntasVista
      preguntas={preguntas}
      personas={personas.map((p) => ({ id: p.id, nombre: p.nombre, area: p.area }))}
      hoy={hoy}
    />
  );
}
