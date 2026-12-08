import type { AgentRepo, EntradaLog, TokenRow } from "./tipos";

// Repo en memoria para pruebas (no se usa en producción).
export function crearRepoFalso(opts: {
  token?: TokenRow | null;
  accesosRecientes?: number;
  agentesActivos?: boolean;
} = {}) {
  const log: EntradaLog[] = [];
  const usos: string[] = [];
  const repo: AgentRepo = {
    buscarTokenPorHash: async () => opts.token ?? null,
    accesosRecientes: async () => opts.accesosRecientes ?? 0,
    agentesActivos: async () => opts.agentesActivos ?? true,
    marcarUso: async (id) => {
      usos.push(id);
    },
    registrar: async (e) => {
      log.push(e);
    },
  };
  return { repo, log, usos };
}
