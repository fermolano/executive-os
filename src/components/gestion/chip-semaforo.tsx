import { Chip } from "@/components/persona/fila-persona";
import type { DelegadoConSemaforo } from "@/lib/services/delegados";

// A tiempo es neutro; el color solo aparece en Próximo y Vencido. Siempre lleva texto.
export function ChipSemaforo({ semaforo }: { semaforo: DelegadoConSemaforo["semaforo"] }) {
  const tono = semaforo === "Vencido" ? "danger" : semaforo === "Próximo" ? "warn" : "neutro";
  return <Chip tono={tono}>{semaforo}</Chip>;
}
