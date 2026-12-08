// Contrato mínimo del proveedor de LLM. La salida va sin validar (`raw`): la valida validarPropuesta.
export interface LlmProvider {
  clasificarCaptura(p: { system: string; user: string }): Promise<{
    raw: unknown;
    modelo: string;
    tokensEntrada: number;
    tokensSalida: number;
  }>;
  // Solo extrae { intencion, persona_texto }: la respuesta al usuario se arma con datos, nunca con texto del LLM.
  resolverConsulta(p: { system: string; user: string }): Promise<{ raw: unknown }>;
}
