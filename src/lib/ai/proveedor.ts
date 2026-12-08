// Contrato mínimo del proveedor de LLM. La salida va sin validar (`raw`): la valida validarPropuesta.
export interface LlmProvider {
  clasificarCaptura(p: { system: string; user: string }): Promise<{
    raw: unknown;
    modelo: string;
    tokensEntrada: number;
    tokensSalida: number;
  }>;
}
