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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      anuncios_inapp: {
        Row: {
          activo: boolean
          clicks: number
          created_at: string
          created_by: string | null
          cta_texto: string | null
          cta_url: string | null
          descripcion: string | null
          fecha_fin: string
          fecha_inicio: string
          id: string
          imagen_url: string | null
          impresiones: number
          nivel_patrocinio: string | null
          prioridad: number
          sponsor_id: string | null
          tipo: string
          titulo: string
          ubicaciones: string[]
          updated_at: string
        }
        Insert: {
          activo?: boolean
          clicks?: number
          created_at?: string
          created_by?: string | null
          cta_texto?: string | null
          cta_url?: string | null
          descripcion?: string | null
          fecha_fin: string
          fecha_inicio?: string
          id?: string
          imagen_url?: string | null
          impresiones?: number
          nivel_patrocinio?: string | null
          prioridad?: number
          sponsor_id?: string | null
          tipo: string
          titulo: string
          ubicaciones?: string[]
          updated_at?: string
        }
        Update: {
          activo?: boolean
          clicks?: number
          created_at?: string
          created_by?: string | null
          cta_texto?: string | null
          cta_url?: string | null
          descripcion?: string | null
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          imagen_url?: string | null
          impresiones?: number
          nivel_patrocinio?: string | null
          prioridad?: number
          sponsor_id?: string | null
          tipo?: string
          titulo?: string
          ubicaciones?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "anuncios_inapp_sponsor_id_fkey"
            columns: ["sponsor_id"]
            isOneToOne: false
            referencedRelation: "sponsors"
            referencedColumns: ["id"]
          },
        ]
      }
      app_eventos: {
        Row: {
          app_version: string | null
          area: string
          conexion: string | null
          created_at: string
          detalle: Json
          duracion_ms: number | null
          equipo_id: string | null
          id: string
          incidente_id: string | null
          mensaje: string | null
          nivel: string
          pantalla: string | null
          plataforma: string | null
          sesion_id: string | null
          tipo: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          app_version?: string | null
          area?: string
          conexion?: string | null
          created_at?: string
          detalle?: Json
          duracion_ms?: number | null
          equipo_id?: string | null
          id?: string
          incidente_id?: string | null
          mensaje?: string | null
          nivel?: string
          pantalla?: string | null
          plataforma?: string | null
          sesion_id?: string | null
          tipo: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          area?: string
          conexion?: string | null
          created_at?: string
          detalle?: Json
          duracion_ms?: number | null
          equipo_id?: string | null
          id?: string
          incidente_id?: string | null
          mensaje?: string | null
          nivel?: string
          pantalla?: string | null
          plataforma?: string | null
          sesion_id?: string | null
          tipo?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      app_incidente_notas: {
        Row: {
          created_at: string
          estado_nuevo: string | null
          id: string
          incidente_id: string
          nota: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          estado_nuevo?: string | null
          id?: string
          incidente_id: string
          nota?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          estado_nuevo?: string | null
          id?: string
          incidente_id?: string
          nota?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "app_incidente_notas_incidente_id_fkey"
            columns: ["incidente_id"]
            isOneToOne: false
            referencedRelation: "app_incidentes"
            referencedColumns: ["id"]
          },
        ]
      }
      app_incidentes: {
        Row: {
          area: string
          created_at: string
          detalle_ejemplo: Json
          estado: string
          huella: string
          id: string
          mensaje: string | null
          nivel: string
          ocurrencias: number
          pantalla: string | null
          primera_vez: string
          reaparecido: boolean
          resuelto_en: string | null
          resuelto_por: string | null
          tipo: string
          titulo: string
          ultima_vez: string
          updated_at: string
          usuarios_afectados: number
        }
        Insert: {
          area?: string
          created_at?: string
          detalle_ejemplo?: Json
          estado?: string
          huella: string
          id?: string
          mensaje?: string | null
          nivel?: string
          ocurrencias?: number
          pantalla?: string | null
          primera_vez?: string
          reaparecido?: boolean
          resuelto_en?: string | null
          resuelto_por?: string | null
          tipo: string
          titulo: string
          ultima_vez?: string
          updated_at?: string
          usuarios_afectados?: number
        }
        Update: {
          area?: string
          created_at?: string
          detalle_ejemplo?: Json
          estado?: string
          huella?: string
          id?: string
          mensaje?: string | null
          nivel?: string
          ocurrencias?: number
          pantalla?: string | null
          primera_vez?: string
          reaparecido?: boolean
          resuelto_en?: string | null
          resuelto_por?: string | null
          tipo?: string
          titulo?: string
          ultima_vez?: string
          updated_at?: string
          usuarios_afectados?: number
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          accion: string
          actor_id: string | null
          detalles_json: Json | null
          entidad: string
          entidad_id: string
          id: string
          timestamp: string
        }
        Insert: {
          accion: string
          actor_id?: string | null
          detalles_json?: Json | null
          entidad: string
          entidad_id: string
          id?: string
          timestamp?: string
        }
        Update: {
          accion?: string
          actor_id?: string | null
          detalles_json?: Json | null
          entidad?: string
          entidad_id?: string
          id?: string
          timestamp?: string
        }
        Relationships: []
      }
      avisos: {
        Row: {
          audiencia: Database["public"]["Enums"]["aviso_audiencia"]
          audiencia_valor: string | null
          autor_id: string | null
          created_at: string
          cta_texto: string | null
          cta_url: string | null
          cuerpo: string
          estado: Database["public"]["Enums"]["aviso_estado"]
          expira_en: string | null
          id: string
          imagen_url: string | null
          prioridad: Database["public"]["Enums"]["aviso_prioridad"]
          publicar_en: string
          push_enviado: boolean
          push_enviado_en: string | null
          titulo: string
          torneo_id: string | null
          updated_at: string
        }
        Insert: {
          audiencia?: Database["public"]["Enums"]["aviso_audiencia"]
          audiencia_valor?: string | null
          autor_id?: string | null
          created_at?: string
          cta_texto?: string | null
          cta_url?: string | null
          cuerpo: string
          estado?: Database["public"]["Enums"]["aviso_estado"]
          expira_en?: string | null
          id?: string
          imagen_url?: string | null
          prioridad?: Database["public"]["Enums"]["aviso_prioridad"]
          publicar_en?: string
          push_enviado?: boolean
          push_enviado_en?: string | null
          titulo: string
          torneo_id?: string | null
          updated_at?: string
        }
        Update: {
          audiencia?: Database["public"]["Enums"]["aviso_audiencia"]
          audiencia_valor?: string | null
          autor_id?: string | null
          created_at?: string
          cta_texto?: string | null
          cta_url?: string | null
          cuerpo?: string
          estado?: Database["public"]["Enums"]["aviso_estado"]
          expira_en?: string | null
          id?: string
          imagen_url?: string | null
          prioridad?: Database["public"]["Enums"]["aviso_prioridad"]
          publicar_en?: string
          push_enviado?: boolean
          push_enviado_en?: string | null
          titulo?: string
          torneo_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_lecturas: {
        Row: {
          aviso_id: string
          id: string
          leido_en: string
          user_id: string
        }
        Insert: {
          aviso_id: string
          id?: string
          leido_en?: string
          user_id: string
        }
        Update: {
          aviso_id?: string
          id?: string
          leido_en?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_lecturas_aviso_id_fkey"
            columns: ["aviso_id"]
            isOneToOne: false
            referencedRelation: "avisos"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_reacciones: {
        Row: {
          aviso_id: string
          created_at: string
          emoji: string
          id: string
          user_id: string
        }
        Insert: {
          aviso_id: string
          created_at?: string
          emoji: string
          id?: string
          user_id: string
        }
        Update: {
          aviso_id?: string
          created_at?: string
          emoji?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_reacciones_aviso_id_fkey"
            columns: ["aviso_id"]
            isOneToOne: false
            referencedRelation: "avisos"
            referencedColumns: ["id"]
          },
        ]
      }
      beneficiarios: {
        Row: {
          activo: boolean | null
          alias: string
          banco: string
          clabe: string
          created_at: string
          created_by: string
          email: string | null
          id: string
          nombre_completo: string
          rfc: string | null
          telefono: string | null
          updated_at: string
        }
        Insert: {
          activo?: boolean | null
          alias: string
          banco: string
          clabe: string
          created_at?: string
          created_by: string
          email?: string | null
          id?: string
          nombre_completo: string
          rfc?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean | null
          alias?: string
          banco?: string
          clabe?: string
          created_at?: string
          created_by?: string
          email?: string | null
          id?: string
          nombre_completo?: string
          rfc?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      captura_media: {
        Row: {
          captura_id: string
          created_at: string
          file_size_bytes: number | null
          id: string
          media_type: string
          media_url: string
          original_date: string | null
          original_filename: string | null
        }
        Insert: {
          captura_id: string
          created_at?: string
          file_size_bytes?: number | null
          id?: string
          media_type: string
          media_url: string
          original_date?: string | null
          original_filename?: string | null
        }
        Update: {
          captura_id?: string
          created_at?: string
          file_size_bytes?: number | null
          id?: string
          media_type?: string
          media_url?: string
          original_date?: string | null
          original_filename?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "captura_media_captura_id_fkey"
            columns: ["captura_id"]
            isOneToOne: false
            referencedRelation: "capturas"
            referencedColumns: ["id"]
          },
        ]
      }
      capturas: {
        Row: {
          comentario_juez: string | null
          contorno_cm: number | null
          created_at: string
          equipo_id: string
          especie: string
          estado: Database["public"]["Enums"]["estado_captura"]
          hora_captura: string | null
          id: string
          juez_id: string | null
          largo_cm: number | null
          liberado: boolean
          longitud_in: number | null
          media_url: string | null
          motivo_rechazo: string | null
          participante_id: string | null
          peso_kg: number | null
          peso_lb: number | null
          puntos: number | null
          tag: boolean | null
          tipo: Database["public"]["Enums"]["captura_tipo"]
          torneo_id: string
          updated_at: string
        }
        Insert: {
          comentario_juez?: string | null
          contorno_cm?: number | null
          created_at?: string
          equipo_id: string
          especie: string
          estado?: Database["public"]["Enums"]["estado_captura"]
          hora_captura?: string | null
          id?: string
          juez_id?: string | null
          largo_cm?: number | null
          liberado?: boolean
          longitud_in?: number | null
          media_url?: string | null
          motivo_rechazo?: string | null
          participante_id?: string | null
          peso_kg?: number | null
          peso_lb?: number | null
          puntos?: number | null
          tag?: boolean | null
          tipo: Database["public"]["Enums"]["captura_tipo"]
          torneo_id: string
          updated_at?: string
        }
        Update: {
          comentario_juez?: string | null
          contorno_cm?: number | null
          created_at?: string
          equipo_id?: string
          especie?: string
          estado?: Database["public"]["Enums"]["estado_captura"]
          hora_captura?: string | null
          id?: string
          juez_id?: string | null
          largo_cm?: number | null
          liberado?: boolean
          longitud_in?: number | null
          media_url?: string | null
          motivo_rechazo?: string | null
          participante_id?: string | null
          peso_kg?: number | null
          peso_lb?: number | null
          puntos?: number | null
          tag?: boolean | null
          tipo?: Database["public"]["Enums"]["captura_tipo"]
          torneo_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "capturas_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capturas_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capturas_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos_publicos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capturas_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      comite_aprobacion: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      conciliaciones: {
        Row: {
          created_at: string
          diferencia: number
          egresos: number
          fecha: string
          id: string
          ingresos: number
          notas: string | null
          torneo_id: string
        }
        Insert: {
          created_at?: string
          diferencia: number
          egresos: number
          fecha: string
          id?: string
          ingresos: number
          notas?: string | null
          torneo_id: string
        }
        Update: {
          created_at?: string
          diferencia?: number
          egresos?: number
          fecha?: string
          id?: string
          ingresos?: number
          notas?: string | null
          torneo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conciliaciones_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      cuentas_bancarias: {
        Row: {
          activa: boolean | null
          banco: string
          belvo_link_id: string | null
          clabe: string
          created_at: string
          id: string
          nombre: string
          saldo_actual: number | null
          tipo: string
          ultima_sincronizacion: string | null
          updated_at: string
        }
        Insert: {
          activa?: boolean | null
          banco: string
          belvo_link_id?: string | null
          clabe: string
          created_at?: string
          id?: string
          nombre: string
          saldo_actual?: number | null
          tipo?: string
          ultima_sincronizacion?: string | null
          updated_at?: string
        }
        Update: {
          activa?: boolean | null
          banco?: string
          belvo_link_id?: string | null
          clabe?: string
          created_at?: string
          id?: string
          nombre?: string
          saldo_actual?: number | null
          tipo?: string
          ultima_sincronizacion?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cuentas_por_cobrar: {
        Row: {
          comprobante_url: string | null
          concepto: string
          created_at: string
          created_by: string
          deudor: string
          estado: string
          fecha_cobrado: string | null
          fecha_programada: string
          id: string
          monto: number
          notas: string | null
          referencia: string | null
          torneo_id: string
        }
        Insert: {
          comprobante_url?: string | null
          concepto: string
          created_at?: string
          created_by: string
          deudor: string
          estado?: string
          fecha_cobrado?: string | null
          fecha_programada: string
          id?: string
          monto: number
          notas?: string | null
          referencia?: string | null
          torneo_id: string
        }
        Update: {
          comprobante_url?: string | null
          concepto?: string
          created_at?: string
          created_by?: string
          deudor?: string
          estado?: string
          fecha_cobrado?: string | null
          fecha_programada?: string
          id?: string
          monto?: number
          notas?: string | null
          referencia?: string | null
          torneo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuentas_por_cobrar_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      equipos: {
        Row: {
          capitan: string
          contacto: string
          created_at: string
          email: string
          embarcacion: string | null
          estado: string
          id: string
          logo_url: string | null
          nombre: string
          permiso_extraccion_status: string | null
          permiso_foto_url: string | null
          permiso_num: string
          permiso_num_extraido: string | null
          permiso_vigencia: string
          updated_at: string
        }
        Insert: {
          capitan: string
          contacto: string
          created_at?: string
          email?: string
          embarcacion?: string | null
          estado?: string
          id?: string
          logo_url?: string | null
          nombre: string
          permiso_extraccion_status?: string | null
          permiso_foto_url?: string | null
          permiso_num: string
          permiso_num_extraido?: string | null
          permiso_vigencia: string
          updated_at?: string
        }
        Update: {
          capitan?: string
          contacto?: string
          created_at?: string
          email?: string
          embarcacion?: string | null
          estado?: string
          id?: string
          logo_url?: string | null
          nombre?: string
          permiso_extraccion_status?: string | null
          permiso_foto_url?: string | null
          permiso_num?: string
          permiso_num_extraido?: string | null
          permiso_vigencia?: string
          updated_at?: string
        }
        Relationships: []
      }
      gastos: {
        Row: {
          categoria: string
          comprobante_url: string | null
          created_at: string
          fecha: string
          id: string
          monto: number
          proveedor: string
          torneo_id: string
        }
        Insert: {
          categoria: string
          comprobante_url?: string | null
          created_at?: string
          fecha: string
          id?: string
          monto: number
          proveedor: string
          torneo_id: string
        }
        Update: {
          categoria?: string
          comprobante_url?: string | null
          created_at?: string
          fecha?: string
          id?: string
          monto?: number
          proveedor?: string
          torneo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gastos_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      ingresos: {
        Row: {
          comprobante_url: string | null
          confirmado_at: string | null
          confirmado_por: string | null
          created_at: string
          fecha: string
          id: string
          monto: number
          monto_bruto: number | null
          monto_neto: number | null
          origen: string
          pendiente_confirmacion: boolean
          reembolsado_at: string | null
          referencia: string | null
          stripe_balance_transaction_id: string | null
          stripe_charge_id: string | null
          stripe_fee: number | null
          stripe_last_synced_at: string | null
          stripe_payment_intent_id: string | null
          stripe_payout_arrival_date: string | null
          stripe_payout_id: string | null
          stripe_payout_status: string | null
          stripe_verified: boolean
          stripe_verified_at: string | null
          tipo: string
          torneo_id: string
        }
        Insert: {
          comprobante_url?: string | null
          confirmado_at?: string | null
          confirmado_por?: string | null
          created_at?: string
          fecha?: string
          id?: string
          monto: number
          monto_bruto?: number | null
          monto_neto?: number | null
          origen: string
          pendiente_confirmacion?: boolean
          reembolsado_at?: string | null
          referencia?: string | null
          stripe_balance_transaction_id?: string | null
          stripe_charge_id?: string | null
          stripe_fee?: number | null
          stripe_last_synced_at?: string | null
          stripe_payment_intent_id?: string | null
          stripe_payout_arrival_date?: string | null
          stripe_payout_id?: string | null
          stripe_payout_status?: string | null
          stripe_verified?: boolean
          stripe_verified_at?: string | null
          tipo: string
          torneo_id: string
        }
        Update: {
          comprobante_url?: string | null
          confirmado_at?: string | null
          confirmado_por?: string | null
          created_at?: string
          fecha?: string
          id?: string
          monto?: number
          monto_bruto?: number | null
          monto_neto?: number | null
          origen?: string
          pendiente_confirmacion?: boolean
          reembolsado_at?: string | null
          referencia?: string | null
          stripe_balance_transaction_id?: string | null
          stripe_charge_id?: string | null
          stripe_fee?: number | null
          stripe_last_synced_at?: string | null
          stripe_payment_intent_id?: string | null
          stripe_payout_arrival_date?: string | null
          stripe_payout_id?: string | null
          stripe_payout_status?: string | null
          stripe_verified?: boolean
          stripe_verified_at?: string | null
          tipo?: string
          torneo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ingresos_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      inscripcion_pollas: {
        Row: {
          aporte: number
          comprobante_url: string | null
          created_at: string
          estado: string
          id: string
          inscripcion_id: string
          motivo_rechazo: string | null
          polla_id: string
        }
        Insert: {
          aporte: number
          comprobante_url?: string | null
          created_at?: string
          estado?: string
          id?: string
          inscripcion_id: string
          motivo_rechazo?: string | null
          polla_id: string
        }
        Update: {
          aporte?: number
          comprobante_url?: string | null
          created_at?: string
          estado?: string
          id?: string
          inscripcion_id?: string
          motivo_rechazo?: string | null
          polla_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inscripcion_pollas_inscripcion_id_fkey"
            columns: ["inscripcion_id"]
            isOneToOne: false
            referencedRelation: "inscripciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripcion_pollas_polla_id_fkey"
            columns: ["polla_id"]
            isOneToOne: false
            referencedRelation: "pollas"
            referencedColumns: ["id"]
          },
        ]
      }
      inscripciones: {
        Row: {
          agregado_post_inscripcion: boolean
          created_at: string
          equipo_id: string
          estado_pago: Database["public"]["Enums"]["estado_pago"]
          ficha_url: string | null
          id: string
          metodo_pago: string
          modalidad_participacion: string | null
          motivo_rechazo: string | null
          referencia: string | null
          torneo_id: string
          total: number
          updated_at: string
        }
        Insert: {
          agregado_post_inscripcion?: boolean
          created_at?: string
          equipo_id: string
          estado_pago?: Database["public"]["Enums"]["estado_pago"]
          ficha_url?: string | null
          id?: string
          metodo_pago: string
          modalidad_participacion?: string | null
          motivo_rechazo?: string | null
          referencia?: string | null
          torneo_id: string
          total: number
          updated_at?: string
        }
        Update: {
          agregado_post_inscripcion?: boolean
          created_at?: string
          equipo_id?: string
          estado_pago?: Database["public"]["Enums"]["estado_pago"]
          ficha_url?: string | null
          id?: string
          metodo_pago?: string
          modalidad_participacion?: string | null
          motivo_rechazo?: string | null
          referencia?: string | null
          torneo_id?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inscripciones_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos_publicos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard_publicado: {
        Row: {
          captura_id: string
          id: string
          publicado_at: string
        }
        Insert: {
          captura_id: string
          id?: string
          publicado_at?: string
        }
        Update: {
          captura_id?: string
          id?: string
          publicado_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leaderboard_publicado_captura_id_fkey"
            columns: ["captura_id"]
            isOneToOne: true
            referencedRelation: "capturas"
            referencedColumns: ["id"]
          },
        ]
      }
      movimientos_bancarios: {
        Row: {
          belvo_transaction_id: string | null
          concepto: string
          conciliado: boolean | null
          created_at: string
          cuenta_bancaria_id: string
          fecha: string
          id: string
          monto: number
          referencia: string | null
          registro_conciliado_id: string | null
          registro_conciliado_tipo: string | null
          saldo: number | null
          stp_id: string | null
          tipo_movimiento: string | null
        }
        Insert: {
          belvo_transaction_id?: string | null
          concepto: string
          conciliado?: boolean | null
          created_at?: string
          cuenta_bancaria_id: string
          fecha: string
          id?: string
          monto: number
          referencia?: string | null
          registro_conciliado_id?: string | null
          registro_conciliado_tipo?: string | null
          saldo?: number | null
          stp_id?: string | null
          tipo_movimiento?: string | null
        }
        Update: {
          belvo_transaction_id?: string | null
          concepto?: string
          conciliado?: boolean | null
          created_at?: string
          cuenta_bancaria_id?: string
          fecha?: string
          id?: string
          monto?: number
          referencia?: string | null
          registro_conciliado_id?: string | null
          registro_conciliado_tipo?: string | null
          saldo?: number | null
          stp_id?: string | null
          tipo_movimiento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_bancarios_cuenta_bancaria_id_fkey"
            columns: ["cuenta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "cuentas_bancarias"
            referencedColumns: ["id"]
          },
        ]
      }
      notificaciones: {
        Row: {
          created_at: string | null
          equipo_id: string | null
          id: string
          leida: boolean | null
          mensaje: string
          tipo: string
          titulo: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          equipo_id?: string | null
          id?: string
          leida?: boolean | null
          mensaje: string
          tipo: string
          titulo: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          equipo_id?: string | null
          id?: string
          leida?: boolean | null
          mensaje?: string
          tipo?: string
          titulo?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notificaciones_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificaciones_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificaciones_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos_publicos"
            referencedColumns: ["id"]
          },
        ]
      }
      pagos: {
        Row: {
          beneficiario: string
          comprobante_url: string | null
          concepto: string
          created_at: string
          created_by: string
          cuenta_destino: string | null
          estado: string
          fecha_ejecutado: string | null
          fecha_programada: string
          id: string
          monto: number
          notas: string | null
          referencia: string | null
          torneo_id: string | null
        }
        Insert: {
          beneficiario: string
          comprobante_url?: string | null
          concepto: string
          created_at?: string
          created_by: string
          cuenta_destino?: string | null
          estado?: string
          fecha_ejecutado?: string | null
          fecha_programada: string
          id?: string
          monto: number
          notas?: string | null
          referencia?: string | null
          torneo_id?: string | null
        }
        Update: {
          beneficiario?: string
          comprobante_url?: string | null
          concepto?: string
          created_at?: string
          created_by?: string
          cuenta_destino?: string | null
          estado?: string
          fecha_ejecutado?: string | null
          fecha_programada?: string
          id?: string
          monto?: number
          notas?: string | null
          referencia?: string | null
          torneo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pagos_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      participantes: {
        Row: {
          acepta_reglamento: boolean
          agregado_post_inscripcion: boolean
          created_at: string
          email: string | null
          equipo_id: string
          es_responsable: boolean
          estado_pago: string
          fecha_nacimiento: string | null
          id: string
          inscripcion_id: string | null
          nombre: string
          rol_en_equipo: string
          telefono: string | null
          user_id: string | null
        }
        Insert: {
          acepta_reglamento?: boolean
          agregado_post_inscripcion?: boolean
          created_at?: string
          email?: string | null
          equipo_id: string
          es_responsable?: boolean
          estado_pago?: string
          fecha_nacimiento?: string | null
          id?: string
          inscripcion_id?: string | null
          nombre: string
          rol_en_equipo: string
          telefono?: string | null
          user_id?: string | null
        }
        Update: {
          acepta_reglamento?: boolean
          agregado_post_inscripcion?: boolean
          created_at?: string
          email?: string | null
          equipo_id?: string
          es_responsable?: boolean
          estado_pago?: string
          fecha_nacimiento?: string | null
          id?: string
          inscripcion_id?: string | null
          nombre?: string
          rol_en_equipo?: string
          telefono?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "participantes_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participantes_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participantes_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "equipos_publicos"
            referencedColumns: ["id"]
          },
        ]
      }
      pollas: {
        Row: {
          activa: boolean | null
          created_at: string
          descripcion: string | null
          id: string
          modalidad: string
          monto: number
          nombre: string
          requiere_id: string | null
          stripe_price_id: string | null
        }
        Insert: {
          activa?: boolean | null
          created_at?: string
          descripcion?: string | null
          id?: string
          modalidad?: string
          monto: number
          nombre: string
          requiere_id?: string | null
          stripe_price_id?: string | null
        }
        Update: {
          activa?: boolean | null
          created_at?: string
          descripcion?: string | null
          id?: string
          modalidad?: string
          monto?: number
          nombre?: string
          requiere_id?: string | null
          stripe_price_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pollas_requiere_id_fkey"
            columns: ["requiere_id"]
            isOneToOne: false
            referencedRelation: "pollas"
            referencedColumns: ["id"]
          },
        ]
      }
      post_approvals: {
        Row: {
          approved: boolean
          comentario: string | null
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          approved: boolean
          comentario?: string | null
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          approved?: boolean
          comentario?: string | null
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_approvals_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          created_at: string
          estatus: string
          fecha_comprometida: string
          id: string
          media_url: string | null
          plataformas: Database["public"]["Enums"]["social_platform"][] | null
          publicado_url: string | null
          sponsor_id: string
          texto: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          estatus?: string
          fecha_comprometida: string
          id?: string
          media_url?: string | null
          plataformas?: Database["public"]["Enums"]["social_platform"][] | null
          publicado_url?: string | null
          sponsor_id: string
          texto: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          estatus?: string
          fecha_comprometida?: string
          id?: string
          media_url?: string | null
          plataformas?: Database["public"]["Enums"]["social_platform"][] | null
          publicado_url?: string | null
          sponsor_id?: string
          texto?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_sponsor_id_fkey"
            columns: ["sponsor_id"]
            isOneToOne: false
            referencedRelation: "sponsors"
            referencedColumns: ["id"]
          },
        ]
      }
      precios_inscripcion: {
        Row: {
          activo: boolean | null
          created_at: string
          fecha_fin: string
          fecha_inicio: string
          id: string
          monto: number
          nombre: string
          stripe_price_id: string | null
          torneo_id: string
        }
        Insert: {
          activo?: boolean | null
          created_at?: string
          fecha_fin: string
          fecha_inicio: string
          id?: string
          monto: number
          nombre: string
          stripe_price_id?: string | null
          torneo_id: string
        }
        Update: {
          activo?: boolean | null
          created_at?: string
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          monto?: number
          nombre?: string
          stripe_price_id?: string | null
          torneo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "precios_inscripcion_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      premios_config: {
        Row: {
          activo: boolean
          created_at: string
          descripcion: string | null
          id: string
          imagen_url: string | null
          titulo: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          activo?: boolean
          created_at?: string
          descripcion?: string | null
          id?: string
          imagen_url?: string | null
          titulo?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          activo?: boolean
          created_at?: string
          descripcion?: string | null
          id?: string
          imagen_url?: string | null
          titulo?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      presupuestos: {
        Row: {
          created_at: string
          id: string
          monto_planeado: number
          rubro: string
          torneo_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          monto_planeado: number
          rubro: string
          torneo_id: string
        }
        Update: {
          created_at?: string
          id?: string
          monto_planeado?: number
          rubro?: string
          torneo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presupuestos_torneo_id_fkey"
            columns: ["torneo_id"]
            isOneToOne: false
            referencedRelation: "torneos"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          nombre: string
          telefono: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          nombre: string
          telefono?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          nombre?: string
          telefono?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reembolsos_log: {
        Row: {
          created_at: string
          equipo_nombre: string | null
          id: string
          inscripcion_id: string | null
          monto: number
          motivo: string
          payment_intent: string
          procesado_por: string | null
          reason_stripe: string
          refund_id: string
          status: string
        }
        Insert: {
          created_at?: string
          equipo_nombre?: string | null
          id?: string
          inscripcion_id?: string | null
          monto: number
          motivo: string
          payment_intent: string
          procesado_por?: string | null
          reason_stripe: string
          refund_id: string
          status?: string
        }
        Update: {
          created_at?: string
          equipo_nombre?: string | null
          id?: string
          inscripcion_id?: string | null
          monto?: number
          motivo?: string
          payment_intent?: string
          procesado_por?: string | null
          reason_stripe?: string
          refund_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reembolsos_log_inscripcion_id_fkey"
            columns: ["inscripcion_id"]
            isOneToOne: false
            referencedRelation: "inscripciones"
            referencedColumns: ["id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          access_token: string | null
          account_name: string
          created_at: string
          id: string
          is_active: boolean | null
          platform: Database["public"]["Enums"]["social_platform"]
          refresh_token: string | null
          token_expires_at: string | null
          updated_at: string
        }
        Insert: {
          access_token?: string | null
          account_name: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          platform: Database["public"]["Enums"]["social_platform"]
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string | null
          account_name?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          platform?: Database["public"]["Enums"]["social_platform"]
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sponsors: {
        Row: {
          cobrado: number | null
          created_at: string
          entregables_json: Json | null
          id: string
          monto_comprometido: number
          nombre: string
          paquete: string
          updated_at: string
        }
        Insert: {
          cobrado?: number | null
          created_at?: string
          entregables_json?: Json | null
          id?: string
          monto_comprometido: number
          nombre: string
          paquete: string
          updated_at?: string
        }
        Update: {
          cobrado?: number | null
          created_at?: string
          entregables_json?: Json | null
          id?: string
          monto_comprometido?: number
          nombre?: string
          paquete?: string
          updated_at?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      torneos: {
        Row: {
          activo: boolean | null
          cerrado_capturas: boolean | null
          cierre_inscripciones: string | null
          costo_inscripcion: number
          created_at: string
          descripcion: string | null
          es_prueba: boolean
          fecha_fin: string | null
          fecha_inicio: string | null
          fechas: string
          finalizado: boolean | null
          id: string
          modalidad: Database["public"]["Enums"]["modalidad_torneo"]
          nombre: string
          sede: string
          stripe_price_id: string | null
          updated_at: string
        }
        Insert: {
          activo?: boolean | null
          cerrado_capturas?: boolean | null
          cierre_inscripciones?: string | null
          costo_inscripcion?: number
          created_at?: string
          descripcion?: string | null
          es_prueba?: boolean
          fecha_fin?: string | null
          fecha_inicio?: string | null
          fechas: string
          finalizado?: boolean | null
          id?: string
          modalidad?: Database["public"]["Enums"]["modalidad_torneo"]
          nombre: string
          sede: string
          stripe_price_id?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean | null
          cerrado_capturas?: boolean | null
          cierre_inscripciones?: string | null
          costo_inscripcion?: number
          created_at?: string
          descripcion?: string | null
          es_prueba?: boolean
          fecha_fin?: string | null
          fecha_inicio?: string | null
          fechas?: string
          finalizado?: boolean | null
          id?: string
          modalidad?: Database["public"]["Enums"]["modalidad_torneo"]
          nombre?: string
          sede?: string
          stripe_price_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      transferencias_spei: {
        Row: {
          belvo_payment_id: string | null
          beneficiario_clabe: string
          beneficiario_nombre: string
          concepto: string
          created_at: string
          created_by: string
          cuenta_origen_id: string
          error_mensaje: string | null
          estado: string
          executed_at: string | null
          id: string
          monto: number
          referencia_numerica: string | null
          stp_clave_rastreo: string | null
        }
        Insert: {
          belvo_payment_id?: string | null
          beneficiario_clabe: string
          beneficiario_nombre: string
          concepto: string
          created_at?: string
          created_by: string
          cuenta_origen_id: string
          error_mensaje?: string | null
          estado?: string
          executed_at?: string | null
          id?: string
          monto: number
          referencia_numerica?: string | null
          stp_clave_rastreo?: string | null
        }
        Update: {
          belvo_payment_id?: string | null
          beneficiario_clabe?: string
          beneficiario_nombre?: string
          concepto?: string
          created_at?: string
          created_by?: string
          cuenta_origen_id?: string
          error_mensaje?: string | null
          estado?: string
          executed_at?: string | null
          id?: string
          monto?: number
          referencia_numerica?: string | null
          stp_clave_rastreo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transferencias_spei_cuenta_origen_id_fkey"
            columns: ["cuenta_origen_id"]
            isOneToOne: false
            referencedRelation: "cuentas_bancarias"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      equipos_leaderboard: {
        Row: {
          capitan: string | null
          contacto: string | null
          created_at: string | null
          estado: string | null
          id: string | null
          nombre: string | null
        }
        Insert: {
          capitan?: string | null
          contacto?: never
          created_at?: string | null
          estado?: string | null
          id?: string | null
          nombre?: string | null
        }
        Update: {
          capitan?: string | null
          contacto?: never
          created_at?: string | null
          estado?: string | null
          id?: string | null
          nombre?: string | null
        }
        Relationships: []
      }
      equipos_publicos: {
        Row: {
          id: string | null
          logo_url: string | null
          nombre: string | null
        }
        Insert: {
          id?: string | null
          logo_url?: string | null
          nombre?: string | null
        }
        Update: {
          id?: string | null
          logo_url?: string | null
          nombre?: string | null
        }
        Relationships: []
      }
      social_accounts_safe: {
        Row: {
          account_name: string | null
          created_at: string | null
          id: string | null
          is_active: boolean | null
          platform: Database["public"]["Enums"]["social_platform"] | null
          token_expires_at: string | null
          updated_at: string | null
        }
        Insert: {
          account_name?: string | null
          created_at?: string | null
          id?: string | null
          is_active?: boolean | null
          platform?: Database["public"]["Enums"]["social_platform"] | null
          token_expires_at?: string | null
          updated_at?: string | null
        }
        Update: {
          account_name?: string | null
          created_at?: string | null
          id?: string | null
          is_active?: boolean | null
          platform?: Database["public"]["Enums"]["social_platform"] | null
          token_expires_at?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      can_manage_avisos: { Args: { _user_id: string }; Returns: boolean }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      detectar_incidentes_datos: { Args: never; Returns: Json }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      equipo_editable: { Args: { _equipo_id: string }; Returns: boolean }
      get_app_kpis: {
        Args: { _desde?: string; _torneo_id?: string }
        Returns: Json
      }
      get_app_kpis_pick_torneo: { Args: never; Returns: string }
      get_inscripcion_estado_pago: {
        Args: { _id: string }
        Returns: Database["public"]["Enums"]["estado_pago"]
      }
      get_leaderboard_equipos: {
        Args: { p_torneo_id: string }
        Returns: {
          capitan: string
          id: string
          logo_url: string
          nombre: string
        }[]
      }
      get_pollas_inscritos: {
        Args: { p_torneo_id: string }
        Returns: {
          aporte: number
          equipo_capitan: string
          equipo_id: string
          equipo_logo_url: string
          equipo_nombre: string
          polla_id: string
        }[]
      }
      get_pollas_participantes: {
        Args: { p_torneo_id: string }
        Returns: {
          equipo_id: string
          id: string
          nombre: string
        }[]
      }
      get_reporte_torneo: { Args: { _torneo_id?: string }; Returns: Json }
      get_torneo_equipos_inscritos: {
        Args: { p_torneo_id: string }
        Returns: {
          capitan: string
          id: string
          logo_url: string
          nombre: string
        }[]
      }
      get_torneo_stats: {
        Args: { _torneo_id: string }
        Returns: {
          atunes: number
          capturas_pendientes: number
          capturas_totales: number
          capturas_validadas: number
          dorados: number
          equipos_inscritos: number
          marlins_bascula: number
          marlins_liberados: number
          marlins_liberados_tag: number
          participantes_inscritos: number
          pez_vela_liberados: number
          pez_vela_liberados_tag: number
          wahoos: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_anuncio_click: { Args: { _id: string }; Returns: undefined }
      increment_anuncio_impresion: { Args: { _id: string }; Returns: undefined }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      is_team_member: {
        Args: { _equipo_id: string; _user_id: string }
        Returns: boolean
      }
      is_torneo_prueba: { Args: { _torneo_id: string }; Returns: boolean }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      participa_en_torneo: {
        Args: { _torneo_id: string; _user_id: string }
        Returns: boolean
      }
      purgar_app_eventos: { Args: never; Returns: number }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      registrar_evento_app:
        | {
            Args: {
              _app_version?: string
              _conexion?: string
              _detalle?: Json
              _duracion_ms?: number
              _equipo_id?: string
              _mensaje?: string
              _nivel?: string
              _ocurrido_en?: string
              _pantalla?: string
              _plataforma?: string
              _sesion_id?: string
              _tipo: string
              _user_agent?: string
            }
            Returns: string
          }
        | {
            Args: {
              _app_version?: string
              _area?: string
              _conexion?: string
              _detalle?: Json
              _duracion_ms?: number
              _equipo_id?: string
              _mensaje?: string
              _nivel?: string
              _ocurrido_en?: string
              _pantalla?: string
              _plataforma?: string
              _sesion_id?: string
              _tipo: string
              _user_agent?: string
            }
            Returns: string
          }
      torneo_acepta_capturas: { Args: { _torneo_id: string }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "ADMIN"
        | "FINANZAS"
        | "JUEZ"
        | "MARKETING"
        | "OPERACIONES"
        | "PUBLICO"
      aviso_audiencia: "global" | "modalidad" | "equipo" | "rol"
      aviso_estado: "borrador" | "publicado" | "archivado"
      aviso_prioridad: "normal" | "alta" | "urgente"
      captura_tipo: "LIBERACION" | "PESAJE"
      estado_captura:
        | "REPORTADO"
        | "EN_BASCULA"
        | "PESADO"
        | "VALIDADO"
        | "PUBLICADO"
        | "RECHAZADO"
        | "PENDIENTE_PUBLICACION"
      estado_pago: "EN_REVISION" | "PAGADO" | "RECHAZADO" | "PENDIENTE_PAGO"
      modalidad_torneo: "MARLIN" | "JUNIOR" | "SABALO"
      social_platform: "TWITTER" | "INSTAGRAM" | "FACEBOOK" | "TIKTOK"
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
  public: {
    Enums: {
      app_role: [
        "ADMIN",
        "FINANZAS",
        "JUEZ",
        "MARKETING",
        "OPERACIONES",
        "PUBLICO",
      ],
      aviso_audiencia: ["global", "modalidad", "equipo", "rol"],
      aviso_estado: ["borrador", "publicado", "archivado"],
      aviso_prioridad: ["normal", "alta", "urgente"],
      captura_tipo: ["LIBERACION", "PESAJE"],
      estado_captura: [
        "REPORTADO",
        "EN_BASCULA",
        "PESADO",
        "VALIDADO",
        "PUBLICADO",
        "RECHAZADO",
        "PENDIENTE_PUBLICACION",
      ],
      estado_pago: ["EN_REVISION", "PAGADO", "RECHAZADO", "PENDIENTE_PAGO"],
      modalidad_torneo: ["MARLIN", "JUNIOR", "SABALO"],
      social_platform: ["TWITTER", "INSTAGRAM", "FACEBOOK", "TIKTOK"],
    },
  },
} as const
