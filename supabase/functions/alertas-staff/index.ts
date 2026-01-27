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
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error("[ALERTAS-STAFF] No authorization header");
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user token
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims?.sub) {
      console.error("[ALERTAS-STAFF] Invalid token:", claimsError);
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub;

    // Verify ADMIN or OPERACIONES role using service client
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);
    const { data: roles, error: roleError } = await serviceClient
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .in('role', ['ADMIN', 'OPERACIONES']);

    if (roleError || !roles || roles.length === 0) {
      console.error("[ALERTAS-STAFF] User lacks required role:", userId);
      return new Response(
        JSON.stringify({ error: 'Requires ADMIN or OPERACIONES role' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[ALERTAS-STAFF] Authorized user: ${userId}, roles: ${roles.map(r => r.role).join(', ')}`);

    // Get active tournament using service client
    const { data: torneo } = await serviceClient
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
    const { data: capturasPendientes } = await serviceClient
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
    const { data: cuentasVencidas } = await serviceClient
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
    const { data: permisosProximosVencer } = await serviceClient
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
    const { data: permisosVencidos } = await serviceClient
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

    console.log(`[ALERTAS-STAFF] Generadas ${alertas.length} alertas para torneo ${torneo.nombre}`);

    return new Response(
      JSON.stringify({ 
        alertas,
        torneo: torneo.nombre,
        generadoEn: ahora.toISOString()
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('[ALERTAS-STAFF] Error:', error);
    return new Response(
      JSON.stringify({ error: 'Operation failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
