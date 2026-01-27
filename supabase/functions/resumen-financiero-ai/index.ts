import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

    if (!lovableApiKey) {
      throw new Error('LOVABLE_API_KEY no configurada');
    }

    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error("[RESUMEN-FINANCIERO-AI] No authorization header");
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
      console.error("[RESUMEN-FINANCIERO-AI] Invalid token:", claimsError);
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub;

    // Verify FINANZAS or ADMIN role using service client
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);
    const { data: roles, error: roleError } = await serviceClient
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .in('role', ['ADMIN', 'FINANZAS']);

    if (roleError || !roles || roles.length === 0) {
      console.error("[RESUMEN-FINANCIERO-AI] User lacks required role:", userId);
      return new Response(
        JSON.stringify({ error: 'Requires FINANZAS or ADMIN role' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[RESUMEN-FINANCIERO-AI] Authorized user: ${userId}, roles: ${roles.map(r => r.role).join(', ')}`);

    // Get active tournament (activo=true AND finalizado=false)
    const { data: torneo } = await serviceClient
      .from('torneos')
      .select('*')
      .eq('activo', true)
      .eq('finalizado', false)
      .maybeSingle();

    if (!torneo) {
      return new Response(
        JSON.stringify({ 
          resumen: "No hay torneo activo actualmente. Crea un torneo para comenzar a generar resúmenes financieros.",
          datos: {
            torneo: "Sin torneo",
            totalIngresos: 0,
            totalGastos: 0,
            balance: 0,
            inscripcionesPagadas: 0,
            inscripcionesPendientes: 0,
            cuentasPorCobrar: 0,
            pagosPendientes: 0
          }
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch financial data using service client (already authorized)
    const [ingresosRes, gastosRes, pagosRes, cuentasRes, presupuestosRes, inscripcionesRes] = await Promise.all([
      serviceClient.from('ingresos').select('*').eq('torneo_id', torneo.id),
      serviceClient.from('gastos').select('*').eq('torneo_id', torneo.id),
      serviceClient.from('pagos').select('*').eq('torneo_id', torneo.id),
      serviceClient.from('cuentas_por_cobrar').select('*').eq('torneo_id', torneo.id),
      serviceClient.from('presupuestos').select('*').eq('torneo_id', torneo.id),
      serviceClient.from('inscripciones').select('*').eq('torneo_id', torneo.id),
    ]);

    const ingresos = ingresosRes.data || [];
    const gastos = gastosRes.data || [];
    const pagos = pagosRes.data || [];
    const cuentasPorCobrar = cuentasRes.data || [];
    const presupuestos = presupuestosRes.data || [];
    const inscripciones = inscripcionesRes.data || [];

    // Calculate totals
    const totalIngresos = ingresos.reduce((sum, i) => sum + (i.monto || 0), 0);
    const totalGastos = gastos.reduce((sum, g) => sum + (g.monto || 0), 0);
    const totalPagosEjecutados = pagos.filter(p => p.estado === 'EJECUTADO').reduce((sum, p) => sum + (p.monto || 0), 0);
    const totalPagosPendientes = pagos.filter(p => p.estado === 'PENDIENTE').reduce((sum, p) => sum + (p.monto || 0), 0);
    const totalCuentasPendientes = cuentasPorCobrar.filter(c => c.estado === 'PENDIENTE').reduce((sum, c) => sum + (c.monto || 0), 0);
    const totalPresupuesto = presupuestos.reduce((sum, p) => sum + (p.monto_planeado || 0), 0);
    const inscripcionesPagadas = inscripciones.filter(i => i.estado_pago === 'PAGADO').length;
    const inscripcionesPendientes = inscripciones.filter(i => i.estado_pago !== 'PAGADO').length;

    // Group expenses by category
    const gastosPorCategoria: Record<string, number> = {};
    gastos.forEach(g => {
      gastosPorCategoria[g.categoria] = (gastosPorCategoria[g.categoria] || 0) + g.monto;
    });

    // Group income by type
    const ingresosPorTipo: Record<string, number> = {};
    ingresos.forEach(i => {
      ingresosPorTipo[i.tipo] = (ingresosPorTipo[i.tipo] || 0) + i.monto;
    });

    const financialContext = `
DATOS FINANCIEROS DEL TORNEO "${torneo.nombre}":

RESUMEN GENERAL:
- Total Ingresos: $${totalIngresos.toLocaleString()}
- Total Gastos: $${totalGastos.toLocaleString()}
- Balance: $${(totalIngresos - totalGastos).toLocaleString()}
- Presupuesto Total: $${totalPresupuesto.toLocaleString()}
- Ejecución vs Presupuesto: ${totalPresupuesto > 0 ? ((totalGastos / totalPresupuesto) * 100).toFixed(1) : 0}%

INSCRIPCIONES:
- Pagadas: ${inscripcionesPagadas}
- Pendientes: ${inscripcionesPendientes}

INGRESOS POR TIPO:
${Object.entries(ingresosPorTipo).map(([tipo, monto]) => `- ${tipo}: $${monto.toLocaleString()}`).join('\n')}

GASTOS POR CATEGORÍA:
${Object.entries(gastosPorCategoria).map(([cat, monto]) => `- ${cat}: $${monto.toLocaleString()}`).join('\n')}

PAGOS:
- Ejecutados: $${totalPagosEjecutados.toLocaleString()}
- Pendientes: $${totalPagosPendientes.toLocaleString()}

CUENTAS POR COBRAR PENDIENTES: $${totalCuentasPendientes.toLocaleString()}
`;

    console.log('[RESUMEN-FINANCIERO-AI] Generating AI summary for authorized user');

    // Call Lovable AI
    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: `Eres un analista financiero experto para torneos de pesca. Genera resúmenes ejecutivos concisos y accionables en español. 
Usa formato estructurado con:
1. Estado general (1-2 oraciones)
2. Puntos clave (máximo 4 bullets)
3. Alertas/Recomendaciones (si aplica)
Sé directo y práctico. No uses jerga técnica innecesaria.`
          },
          {
            role: 'user',
            content: `Genera un resumen ejecutivo financiero basado en estos datos:\n\n${financialContext}`
          }
        ],
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('[RESUMEN-FINANCIERO-AI] Error de Lovable AI:', errorText);
      throw new Error('Error al generar resumen con IA');
    }

    const aiData = await aiResponse.json();
    const resumen = aiData.choices?.[0]?.message?.content || 'No se pudo generar el resumen';

    console.log('[RESUMEN-FINANCIERO-AI] Resumen generado exitosamente');

    return new Response(
      JSON.stringify({ 
        resumen,
        datos: {
          torneo: torneo.nombre,
          totalIngresos,
          totalGastos,
          balance: totalIngresos - totalGastos,
          inscripcionesPagadas,
          inscripcionesPendientes,
          cuentasPorCobrar: totalCuentasPendientes,
          pagosPendientes: totalPagosPendientes
        }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('[RESUMEN-FINANCIERO-AI] Error:', error);
    return new Response(
      JSON.stringify({ error: 'Operation failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
