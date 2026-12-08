// Refleja el JSON que devuelve la función SQL obtener_briefing (migración 0006).
export type Briefing = {
  fecha: string;
  pendientes_criticos: {
    id: string;
    titulo: string;
    fecha_limite: string | null;
    prioridad: string;
    persona: string | null;
    vencido: boolean | null;
  }[];
  delegados_alerta: {
    id: string;
    tarea: string;
    responsable: string;
    fecha_limite: string;
    fecha_checkin: string | null;
    semaforo: string;
  }[];
  cumpleanos: {
    persona_id: string;
    nombre: string;
    cargo: string;
    area: string;
    dias_faltantes: number;
    datos_clave: string[];
  }[];
  recordatorios: {
    id: string;
    persona_id: string;
    persona: string;
    motivo: string;
    fecha_objetivo: string;
    recurrencia: string;
  }[];
  preguntas_criticas: {
    id: string;
    tema: string;
    area: string;
    persona: string | null;
  }[];
  capturas_por_aprobar: number;
};
