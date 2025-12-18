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
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

    if (!lovableApiKey) {
      throw new Error('LOVABLE_API_KEY no configurada');
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get active tournament (activo=true AND finalizado=false)
    const { data: torneo } = await supabase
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

    // Fetch financial data
    const [ingresosRes, gastosRes, pagosRes, cuentasRes, presupuestosRes, inscripcionesRes] = await Promise.all([
      supabase.from('ingresos').select('*').eq('torneo_id', torneo.id),
      supabase.from('gastos').select('*').eq('torneo_id', torneo.id),
      supabase.from('pagos').select('*').eq('torneo_id', torneo.id),
      supabase.from('cuentas_por_cobrar').select('*').eq('torneo_id', torneo.id),
      supabase.from('presupuestos').select('*').eq('torneo_id', torneo.id),
      supabase.from('inscripciones').select('*').eq('torneo_id', torneo.id),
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

    console.log('Contexto financiero:', financialContext);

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
      console.error('Error de Lovable AI:', errorText);
      throw new Error('Error al generar resumen con IA');
    }

    const aiData = await aiResponse.json();
    const resumen = aiData.choices?.[0]?.message?.content || 'No se pudo generar el resumen';

    console.log('Resumen generado exitosamente');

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
    console.error('Error en resumen-financiero-ai:', error);
    const message = error instanceof Error ? error.message : 'Error desconocido';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
