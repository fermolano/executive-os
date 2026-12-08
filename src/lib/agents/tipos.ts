export type Permiso =
  | "briefing:read"
  | "capture:write"
  | "consulta:read"
  | "personas:read"
  | "modulos:read"
  | "pendientes:write"
  | "delegados:write"
  | "preguntas:write"
  | "recordatorios:write";

export const ALCANCES: Permiso[] = [
  "briefing:read",
  "capture:write",
  "consulta:read",
  "personas:read",
  "modulos:read",
  "pendientes:write",
  "delegados:write",
  "preguntas:write",
  "recordatorios:write",
];

export const ETIQUETA_ALCANCE: Record<Permiso, string> = {
  "briefing:read": "Leer el briefing",
  "capture:write": "Enviar anotaciones a la Bandeja",
  "consulta:read": "Responder consultas sobre personas",
  "personas:read": "Buscar personas",
  "modulos:read": "Consultar preguntas, pendientes y delegados",
  "pendientes:write": "Crear y completar pendientes sin aprobación",
  "delegados:write": "Delegar y cerrar delegados sin aprobación",
  "preguntas:write": "Crear y responder preguntas sin aprobación",
  "recordatorios:write": "Crear y marcar recordatorios sin aprobación",
};

export const ALCANCES_LECTURA: Permiso[] = ["briefing:read", "consulta:read", "personas:read", "modulos:read"];

export const PREAJUSTES_TOKEN: { id: string; etiqueta: string; alcances: Permiso[] }[] = [
  { id: "lectura", etiqueta: "Solo lectura", alcances: ALCANCES_LECTURA },
  { id: "lectura-anotaciones", etiqueta: "Lectura y anotaciones", alcances: [...ALCANCES_LECTURA, "capture:write"] },
  { id: "amplio", etiqueta: "Acceso amplio (incluye escritura sin aprobación)", alcances: ALCANCES },
];

export type ResultadoAcceso =
  | "ok"
  | "token_invalido"
  | "token_revocado"
  | "permiso_insuficiente"
  | "limite_excedido"
  | "agentes_desactivados"
  | "entrada_invalida"
  | "error";

export type TokenRow = {
  id: string;
  user_id: string;
  alcances: Permiso[];
  revocado_at: string | null;
};

// Solo metadatos: nunca el texto de capturas ni el contenido del briefing.
export type EntradaLog = {
  user_id: string | null;
  token_id: string | null;
  ruta: string;
  metodo: string;
  estado_http: number;
  resultado: ResultadoAcceso;
  ip: string | null;
  user_agent: string | null;
  tamano_cuerpo: number | null;
};

export interface AgentRepo {
  buscarTokenPorHash(hash: string): Promise<TokenRow | null>;
  accesosRecientes(tokenId: string, desde: Date): Promise<number>;
  agentesActivos(userId: string): Promise<boolean>;
  marcarUso(tokenId: string): Promise<void>;
  registrar(entrada: EntradaLog): Promise<void>;
}
