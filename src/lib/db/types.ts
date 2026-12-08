export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      agent_access_log: {
        Row: {
          created_at: string
          estado_http: number
          id: number
          ip: string | null
          metodo: string
          resultado: string
          ruta: string
          tamano_cuerpo: number | null
          token_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado_http: number
          id?: never
          ip?: string | null
          metodo: string
          resultado: string
          ruta: string
          tamano_cuerpo?: number | null
          token_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          estado_http?: number
          id?: never
          ip?: string | null
          metodo?: string
          resultado?: string
          ruta?: string
          tamano_cuerpo?: number | null
          token_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_access_log_token_id_fkey"
            columns: ["token_id"]
            isOneToOne: false
            referencedRelation: "agent_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_tokens: {
        Row: {
          alcances: string[]
          created_at: string
          id: string
          nombre: string
          permiso: string
          prefijo: string
          revocado_at: string | null
          token_hash: string
          ultimo_uso_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alcances?: string[]
          created_at?: string
          id?: string
          nombre: string
          permiso: string
          prefijo: string
          revocado_at?: string | null
          token_hash: string
          ultimo_uso_at?: string | null
          user_id: string
        }
        Update: {
          alcances?: string[]
          created_at?: string
          id?: string
          nombre?: string
          permiso?: string
          prefijo?: string
          revocado_at?: string | null
          token_hash?: string
          ultimo_uso_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ajustes_usuario: {
        Row: {
          acceso_agentes_activo: boolean
          briefing_incluye_detalle_personal: boolean
          correo_briefing: string | null
          created_at: string
          dias_alerta_cumpleanos: number
          hora_briefing: string
          updated_at: string
          user_id: string
          zona_horaria: string
        }
        ComputedFields: never
        Insert: {
          acceso_agentes_activo?: boolean
          briefing_incluye_detalle_personal?: boolean
          correo_briefing?: string | null
          created_at?: string
          dias_alerta_cumpleanos?: number
          hora_briefing?: string
          updated_at?: string
          user_id: string
          zona_horaria?: string
        }
        Update: {
          acceso_agentes_activo?: boolean
          briefing_incluye_detalle_personal?: boolean
          correo_briefing?: string | null
          created_at?: string
          dias_alerta_cumpleanos?: number
          hora_briefing?: string
          updated_at?: string
          user_id?: string
          zona_horaria?: string
        }
        Relationships: []
      }
      capturas: {
        Row: {
          aplicados_json: NonNullable<Json>
          canal: string
          created_at: string
          error_detalle: string | null
          estado: string
          id: string
          modelo: string | null
          propuesta_json: Json | null
          texto_original: string
          tokens_entrada: number | null
          tokens_salida: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aplicados_json?: NonNullable<Json>
          canal?: string
          created_at?: string
          error_detalle?: string | null
          estado?: string
          id?: string
          modelo?: string | null
          propuesta_json?: Json | null
          texto_original: string
          tokens_entrada?: number | null
          tokens_salida?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          aplicados_json?: NonNullable<Json>
          canal?: string
          created_at?: string
          error_detalle?: string | null
          estado?: string
          id?: string
          modelo?: string | null
          propuesta_json?: Json | null
          texto_original?: string
          tokens_entrada?: number | null
          tokens_salida?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      delegados: {
        Row: {
          captura_id: string | null
          completado_at: string | null
          created_at: string
          estado: string
          fecha_checkin: string | null
          fecha_limite: string
          id: string
          notas_seguimiento: string
          pendiente_origen_id: string | null
          persona_id: string
          tarea: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captura_id?: string | null
          completado_at?: string | null
          created_at?: string
          estado?: string
          fecha_checkin?: string | null
          fecha_limite: string
          id?: string
          notas_seguimiento?: string
          pendiente_origen_id?: string | null
          persona_id: string
          tarea: string
          updated_at?: string
          user_id: string
        }
        Update: {
          captura_id?: string | null
          completado_at?: string | null
          created_at?: string
          estado?: string
          fecha_checkin?: string | null
          fecha_limite?: string
          id?: string
          notas_seguimiento?: string
          pendiente_origen_id?: string | null
          persona_id?: string
          tarea?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delegados_captura_id_fkey"
            columns: ["captura_id"]
            isOneToOne: false
            referencedRelation: "capturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delegados_pendiente_origen_id_fkey"
            columns: ["pendiente_origen_id"]
            isOneToOne: false
            referencedRelation: "pendientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delegados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      notas_persona: {
        Row: {
          captura_id: string | null
          created_at: string
          fecha: string
          id: string
          nota: string
          persona_id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captura_id?: string | null
          created_at?: string
          fecha?: string
          id?: string
          nota: string
          persona_id: string
          tipo?: string
          user_id: string
        }
        Update: {
          captura_id?: string | null
          created_at?: string
          fecha?: string
          id?: string
          nota?: string
          persona_id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notas_persona_captura_id_fkey"
            columns: ["captura_id"]
            isOneToOne: false
            referencedRelation: "capturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_persona_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      pendientes: {
        Row: {
          captura_id: string | null
          completado_at: string | null
          created_at: string
          estado: string
          fecha_limite: string | null
          id: string
          notas: string
          persona_id: string | null
          prioridad: string
          titulo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captura_id?: string | null
          completado_at?: string | null
          created_at?: string
          estado?: string
          fecha_limite?: string | null
          id?: string
          notas?: string
          persona_id?: string | null
          prioridad?: string
          titulo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          captura_id?: string | null
          completado_at?: string | null
          created_at?: string
          estado?: string
          fecha_limite?: string | null
          id?: string
          notas?: string
          persona_id?: string | null
          prioridad?: string
          titulo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pendientes_captura_id_fkey"
            columns: ["captura_id"]
            isOneToOne: false
            referencedRelation: "capturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pendientes_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      personas: {
        Row: {
          activo: boolean
          apodos_descriptores: string
          area: string
          busqueda: string
          cargo: string
          categoria: string
          created_at: string
          cumpleanos_ano: number | null
          cumpleanos_dia: number | null
          cumpleanos_mes: number | null
          datos_clave: string[]
          email: string | null
          empresa_externa: string
          es_yo: boolean
          id: string
          jefe_id: string | null
          nombre: string
          resumen_personal: string
          telefono: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          apodos_descriptores?: string
          area?: string
          busqueda?: string
          cargo?: string
          categoria?: string
          created_at?: string
          cumpleanos_ano?: number | null
          cumpleanos_dia?: number | null
          cumpleanos_mes?: number | null
          datos_clave?: string[]
          email?: string | null
          empresa_externa?: string
          es_yo?: boolean
          id?: string
          jefe_id?: string | null
          nombre: string
          resumen_personal?: string
          telefono?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activo?: boolean
          apodos_descriptores?: string
          area?: string
          busqueda?: string
          cargo?: string
          categoria?: string
          created_at?: string
          cumpleanos_ano?: number | null
          cumpleanos_dia?: number | null
          cumpleanos_mes?: number | null
          datos_clave?: string[]
          email?: string | null
          empresa_externa?: string
          es_yo?: boolean
          id?: string
          jefe_id?: string | null
          nombre?: string
          resumen_personal?: string
          telefono?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "personas_jefe_id_fkey"
            columns: ["jefe_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      preguntas: {
        Row: {
          area: string
          captura_id: string | null
          created_at: string
          es_critica: boolean
          estado: string
          id: string
          persona_id: string | null
          pregunta: string
          respondida_at: string | null
          respuesta: string
          tema: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area?: string
          captura_id?: string | null
          created_at?: string
          es_critica?: boolean
          estado?: string
          id?: string
          persona_id?: string | null
          pregunta?: string
          respondida_at?: string | null
          respuesta?: string
          tema: string
          updated_at?: string
          user_id: string
        }
        Update: {
          area?: string
          captura_id?: string | null
          created_at?: string
          es_critica?: boolean
          estado?: string
          id?: string
          persona_id?: string | null
          pregunta?: string
          respondida_at?: string | null
          respuesta?: string
          tema?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preguntas_captura_id_fkey"
            columns: ["captura_id"]
            isOneToOne: false
            referencedRelation: "capturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preguntas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      recordatorios_persona: {
        Row: {
          captura_id: string | null
          completado_at: string | null
          created_at: string
          dias_anticipacion: number
          estado: string
          fecha_objetivo: string
          id: string
          motivo: string
          persona_id: string
          recurrencia: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captura_id?: string | null
          completado_at?: string | null
          created_at?: string
          dias_anticipacion?: number
          estado?: string
          fecha_objetivo: string
          id?: string
          motivo: string
          persona_id: string
          recurrencia?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          captura_id?: string | null
          completado_at?: string | null
          created_at?: string
          dias_anticipacion?: number
          estado?: string
          fecha_objetivo?: string
          id?: string
          motivo?: string
          persona_id?: string
          recurrencia?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recordatorios_persona_captura_id_fkey"
            columns: ["captura_id"]
            isOneToOne: false
            referencedRelation: "capturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recordatorios_persona_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      delegados_con_semaforo: {
        Row: {
          captura_id: string | null
          completado_at: string | null
          created_at: string | null
          estado: string | null
          fecha_checkin: string | null
          fecha_limite: string | null
          id: string | null
          notas_seguimiento: string | null
          pendiente_origen_id: string | null
          persona_id: string | null
          semaforo: string | null
          tarea: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          captura_id?: string | null
          completado_at?: string | null
          created_at?: string | null
          estado?: string | null
          fecha_checkin?: string | null
          fecha_limite?: string | null
          id?: string | null
          notas_seguimiento?: string | null
          pendiente_origen_id?: string | null
          persona_id?: string | null
          semaforo?: never
          tarea?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          captura_id?: string | null
          completado_at?: string | null
          created_at?: string | null
          estado?: string | null
          fecha_checkin?: string | null
          fecha_limite?: string | null
          id?: string | null
          notas_seguimiento?: string | null
          pendiente_origen_id?: string | null
          persona_id?: string | null
          semaforo?: never
          tarea?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delegados_captura_id_fkey"
            columns: ["captura_id"]
            isOneToOne: false
            referencedRelation: "capturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delegados_pendiente_origen_id_fkey"
            columns: ["pendiente_origen_id"]
            isOneToOne: false
            referencedRelation: "pendientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delegados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      aplicar_captura: {
        Args: { p_acciones: Json; p_captura_id: string }
        Returns: Json
      }
      asegurar_inicializacion: { Args: { p_nombre?: string }; Returns: string }
      buscar_personas: {
        Args: { p_limite?: number; p_texto: string; p_user_id?: string }
        Returns: {
          apodos_descriptores: string
          area: string
          cargo: string
          datos_clave: string[]
          nombre: string
          persona_id: string
          relevancia: number
        }[]
      }
      delegar_pendiente: {
        Args: {
          p_fecha_checkin?: string
          p_fecha_limite: string
          p_pendiente_id: string
          p_persona_id: string
        }
        Returns: string
      }
      dias_hasta_cumpleanos: {
        Args: { p_dia: number; p_hoy: string; p_mes: number }
        Returns: number
      }
      hoy_local: { Args: { p_user_id?: string }; Returns: string }
      importar_personas: { Args: { p_plan: Json }; Returns: Json }
      normalizar: { Args: { p_texto: string }; Returns: string }
      obtener_briefing: { Args: { p_user_id?: string }; Returns: Json }
      obtener_briefing_cascada: {
        Args: { p_incluir_equipo?: boolean; p_persona_id: string }
        Returns: Json
      }
      obtener_organigrama_equipo: {
        Args: { p_persona_id: string }
        Returns: {
          area: string
          cargo: string
          jefe_id: string
          nombre: string
          persona_id: string
          profundidad: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
