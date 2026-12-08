import "server-only";
import { crearClienteAdmin } from "@/lib/db/admin";
import type { AgentRepo, Permiso, TokenRow } from "./tipos";

// Repo real sobre el cliente admin. Toda consulta por usuario filtra por el user_id resuelto del token.
export function crearRepoAgentes(): AgentRepo {
  const db = crearClienteAdmin();
  return {
    async buscarTokenPorHash(hash) {
      const { data, error } = await db
        .from("agent_tokens")
        .select("id, user_id, permiso, alcances, revocado_at")
        .eq("token_hash", hash)
        .maybeSingle();
      if (error) throw new Error(`agent_tokens: ${error.code}`);
      // Filas previas a la migración de alcances: su permiso único es su lista.
      return data
        ? ({ id: data.id, user_id: data.user_id, alcances: (data.alcances ?? [data.permiso]) as Permiso[], revocado_at: data.revocado_at } satisfies TokenRow)
        : null;
    },
    async accesosRecientes(tokenId, desde) {
      const { count, error } = await db
        .from("agent_access_log")
        .select("id", { count: "exact", head: true })
        .eq("token_id", tokenId)
        .gte("created_at", desde.toISOString());
      if (error) throw new Error(`agent_access_log: ${error.code}`);
      return count ?? 0;
    },
    async agentesActivos(userId) {
      const { data, error } = await db
        .from("ajustes_usuario")
        .select("acceso_agentes_activo")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(`ajustes_usuario: ${error.code}`);
      // Sin fila rige el valor por defecto de la columna (activo).
      return data?.acceso_agentes_activo ?? true;
    },
    async marcarUso(tokenId) {
      const { error } = await db
        .from("agent_tokens")
        .update({ ultimo_uso_at: new Date().toISOString() })
        .eq("id", tokenId);
      if (error) throw new Error(`agent_tokens: ${error.code}`);
    },
    async registrar(entrada) {
      const { error } = await db.from("agent_access_log").insert(entrada);
      // Solo metadatos del error; nunca el contenido de la solicitud.
      if (error) console.error(`agent_access_log: no se pudo registrar (${error.code})`);
    },
  };
}
