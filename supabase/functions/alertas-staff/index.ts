import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface Alerta {
  tipo: 'capturas_pendientes' | 'cuentas_vencidas' | 'permisos_vencer';
  titulo: string;
  descripcion: string;
  prioridad: 'alta' | 'media' | 'baja';
  cantidad: number;
  detalles?: any[];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get active tournament
    const { data: torneo } = await supabase
      .from('torneos')
      .select('*')
      .eq('activo', true)
      .maybeSingle();

    if (!torneo) {
      return new Response(
        JSON.stringify({ alertas: [], mensaje: 'No hay torneo activo' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const alertas: Alerta[] = [];
    const ahora = new Date();
    const hace1Hora = new Date(ahora.getTime() - 60 * 60 * 1000);

    // 1. Capturas pendientes > 1 hora
    const { data: capturasPendientes } = await supabase
      .from('capturas')
      .select(`
        id, especie, created_at, estado,
        equipos(nombre)
      `)
      .eq('torneo_id', torneo.id)
      .eq('estado', 'REPORTADO')
      .lt('created_at', hace1Hora.toISOString());

    if (capturasPendientes && capturasPendientes.length > 0) {
      alertas.push({
        tipo: 'capturas_pendientes',
        titulo: 'Capturas sin validar > 1 hora',
        descripcion: `Hay ${capturasPendientes.length} captura(s) reportada(s) hace más de 1 hora sin validar`,
        prioridad: 'alta',
        cantidad: capturasPendientes.length,
        detalles: capturasPendientes.map(c => ({
          id: c.id,
          especie: c.especie,
          equipo: (c.equipos as any)?.nombre || 'Desconocido',
          hace: Math.round((ahora.getTime() - new Date(c.created_at).getTime()) / (1000 * 60)) + ' min'
        }))
      });
    }

    // 2. Cuentas por cobrar vencidas
    const hoy = ahora.toISOString().split('T')[0];
    const { data: cuentasVencidas } = await supabase
      .from('cuentas_por_cobrar')
      .select('*')
      .eq('torneo_id', torneo.id)
      .eq('estado', 'PENDIENTE')
      .lt('fecha_programada', hoy);

    if (cuentasVencidas && cuentasVencidas.length > 0) {
      const totalVencido = cuentasVencidas.reduce((sum, c) => sum + (c.monto || 0), 0);
      alertas.push({
        tipo: 'cuentas_vencidas',
        titulo: 'Cuentas por cobrar vencidas',
        descripcion: `Hay ${cuentasVencidas.length} cuenta(s) vencida(s) por un total de $${totalVencido.toLocaleString()}`,
        prioridad: 'alta',
        cantidad: cuentasVencidas.length,
        detalles: cuentasVencidas.map(c => ({
          deudor: c.deudor,
          concepto: c.concepto,
          monto: c.monto,
          vencio: c.fecha_programada
        }))
      });
    }

    // 3. Permisos próximos a vencer (próximos 7 días)
    const en7Dias = new Date(ahora.getTime() + 7 * 24 * 60 * 60 * 1000);
    const { data: permisosProximosVencer } = await supabase
      .from('equipos')
      .select('id, nombre, permiso_num, permiso_vigencia')
      .lte('permiso_vigencia', en7Dias.toISOString().split('T')[0])
      .gte('permiso_vigencia', hoy);

    if (permisosProximosVencer && permisosProximosVencer.length > 0) {
      alertas.push({
        tipo: 'permisos_vencer',
        titulo: 'Permisos próximos a vencer',
        descripcion: `Hay ${permisosProximosVencer.length} equipo(s) con permisos que vencen en los próximos 7 días`,
        prioridad: 'media',
        cantidad: permisosProximosVencer.length,
        detalles: permisosProximosVencer.map(e => ({
          equipo: e.nombre,
          permiso: e.permiso_num,
          vence: e.permiso_vigencia,
          diasRestantes: Math.ceil((new Date(e.permiso_vigencia).getTime() - ahora.getTime()) / (1000 * 60 * 60 * 24))
        }))
      });
    }

    // Also check already expired permits
    const { data: permisosVencidos } = await supabase
      .from('equipos')
      .select('id, nombre, permiso_num, permiso_vigencia')
      .lt('permiso_vigencia', hoy);

    if (permisosVencidos && permisosVencidos.length > 0) {
      alertas.push({
        tipo: 'permisos_vencer',
        titulo: 'Permisos VENCIDOS',
        descripcion: `¡Alerta! Hay ${permisosVencidos.length} equipo(s) con permisos ya vencidos`,
        prioridad: 'alta',
        cantidad: permisosVencidos.length,
        detalles: permisosVencidos.map(e => ({
          equipo: e.nombre,
          permiso: e.permiso_num,
          vencio: e.permiso_vigencia
        }))
      });
    }

    console.log(`Generadas ${alertas.length} alertas para torneo ${torneo.nombre}`);

    return new Response(
      JSON.stringify({ 
        alertas,
        torneo: torneo.nombre,
        generadoEn: ahora.toISOString()
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error en alertas-staff:', error);
    const message = error instanceof Error ? error.message : 'Error desconocido';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
