import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schema
const seedActionSchema = z.object({
  action: z.enum(['seed', 'clear', 'verify'], {
    errorMap: () => ({ message: "Action must be 'seed', 'clear', or 'verify'" })
  })
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Parse and validate input
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Invalid JSON body" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const parseResult = seedActionSchema.safeParse(body);
    if (!parseResult.success) {
      return new Response(
        JSON.stringify({ 
          error: "Acción no válida. Use: seed, clear, verify",
          details: parseResult.error.issues.map(i => i.message)
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { action } = parseResult.data;
    const results: { step: string; success: boolean; message: string; data?: any }[] = [];

    // Helper para agregar resultados
    const addResult = (step: string, success: boolean, message: string, data?: any) => {
      results.push({ step, success, message, data });
      console.log(`[${success ? '✓' : '✗'}] ${step}: ${message}`);
    };

    if (action === 'clear') {
      // Limpiar datos en orden correcto por foreign keys
      const tables = [
        'leaderboard_publicado',
        'capturas',
        'inscripcion_pollas',
        'inscripciones',
        'participantes',
        'equipos',
        'gastos',
        'ingresos',
        'cuentas_por_cobrar',
        'pagos',
        'presupuestos',
        'conciliaciones',
        'posts',
        'sponsors',
      ];

      for (const table of tables) {
        const { error } = await supabase.from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000');
        if (error) {
          addResult(`Limpiar ${table}`, false, error.message);
        } else {
          addResult(`Limpiar ${table}`, true, 'Tabla limpiada');
        }
      }

      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'seed') {
      // 1. Obtener torneo activo
      const { data: torneo, error: torneoError } = await supabase
        .from('torneos')
        .select('*')
        .eq('activo', true)
        .eq('finalizado', false)
        .single();

      if (torneoError || !torneo) {
        addResult('Buscar torneo activo', false, 'No hay torneo activo no finalizado');
        return new Response(JSON.stringify({ success: false, results }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      addResult('Buscar torneo activo', true, `Torneo: ${torneo.nombre}`, { torneoId: torneo.id });

      // 2. Crear equipos de prueba
      const equiposData = [
        { nombre: 'Los Marlins', capitan: 'Carlos Méndez', contacto: '+521234567890', permiso_num: 'PERM-2025-100', permiso_vigencia: '2025-12-31', estado: 'activo' },
        { nombre: 'Tiburones FC', capitan: 'Ana García', contacto: '+521234567891', permiso_num: 'PERM-2025-101', permiso_vigencia: '2025-12-15', estado: 'activo' },
        { nombre: 'Delfines Azules', capitan: 'Roberto Sánchez', contacto: '+521234567892', permiso_num: 'PERM-2025-102', permiso_vigencia: '2025-06-30', estado: 'activo' },
        { nombre: 'Barracudas', capitan: 'María López', contacto: '+521234567893', permiso_num: 'PERM-2025-103', permiso_vigencia: '2026-03-01', estado: 'activo' },
        { nombre: 'Atunes Dorados', capitan: 'Pedro Ramírez', contacto: '+521234567894', permiso_num: 'PERM-2025-104', permiso_vigencia: '2025-08-15', estado: 'activo' },
      ];

      const { data: equipos, error: equiposError } = await supabase.from('equipos').insert(equiposData).select();
      if (equiposError) {
        addResult('Crear equipos', false, equiposError.message);
      } else {
        addResult('Crear equipos', true, `${equipos.length} equipos creados`);
      }

      // 3. Crear participantes para cada equipo
      if (equipos) {
        const participantesData = equipos.flatMap((equipo) => [
          { equipo_id: equipo.id, nombre: equipo.capitan, rol_en_equipo: 'capitan', acepta_reglamento: true },
          { equipo_id: equipo.id, nombre: `Pescador ${equipo.nombre} 1`, rol_en_equipo: 'pescador', acepta_reglamento: true },
          { equipo_id: equipo.id, nombre: `Pescador ${equipo.nombre} 2`, rol_en_equipo: 'pescador', acepta_reglamento: true },
        ]);

        const { data: participantes, error: partError } = await supabase.from('participantes').insert(participantesData).select();
        if (partError) {
          addResult('Crear participantes', false, partError.message);
        } else {
          addResult('Crear participantes', true, `${participantes.length} participantes creados`);
        }
      }

      // 4. Crear inscripciones
      if (equipos) {
        const inscripcionesData = equipos.map((equipo, idx) => ({
          equipo_id: equipo.id,
          torneo_id: torneo.id,
          total: torneo.costo_inscripcion,
          metodo_pago: idx % 2 === 0 ? 'transferencia' : 'efectivo',
          estado_pago: idx < 3 ? 'PAGADO' : 'EN_REVISION',
        }));

        const { data: inscripciones, error: inscError } = await supabase.from('inscripciones').insert(inscripcionesData).select();
        if (inscError) {
          addResult('Crear inscripciones', false, inscError.message);
        } else {
          addResult('Crear inscripciones', true, `${inscripciones.length} inscripciones creadas`);
        }
      }

      // 5. Crear capturas
      if (equipos) {
        const especies = ['Marlín Azul', 'Dorado', 'Atún Aleta Amarilla', 'Wahoo', 'Pez Vela'];
        const estados: ('REPORTADO' | 'EN_BASCULA' | 'PESADO' | 'VALIDADO' | 'PUBLICADO')[] = ['REPORTADO', 'EN_BASCULA', 'PESADO', 'VALIDADO', 'PUBLICADO'];
        
        const capturasData = equipos.slice(0, 4).flatMap((equipo, eIdx) => 
          Array.from({ length: 3 }, (_, cIdx) => ({
            equipo_id: equipo.id,
            torneo_id: torneo.id,
            especie: especies[(eIdx + cIdx) % especies.length],
            tipo: cIdx === 0 ? 'LIBERACION' : 'PESAJE',
            peso_lb: cIdx === 0 ? null : Math.floor(Math.random() * 200) + 50,
            longitud_in: Math.floor(Math.random() * 60) + 40,
            estado: estados[(eIdx + cIdx) % estados.length],
            puntos: cIdx === 0 ? 100 : Math.floor(Math.random() * 500) + 100,
            tag: cIdx === 0,
          }))
        );

        const { data: capturas, error: captError } = await supabase.from('capturas').insert(capturasData).select();
        if (captError) {
          addResult('Crear capturas', false, captError.message);
        } else {
          addResult('Crear capturas', true, `${capturas.length} capturas creadas`);
        }
      }

      // 6. Crear ingresos
      const ingresosData = [
        { torneo_id: torneo.id, tipo: 'inscripcion', origen: 'Inscripciones torneo', monto: 10000, referencia: 'INS-001' },
        { torneo_id: torneo.id, tipo: 'patrocinio', origen: 'Patrocinio Empresa A', monto: 25000, referencia: 'PAT-001' },
        { torneo_id: torneo.id, tipo: 'patrocinio', origen: 'Patrocinio Empresa B', monto: 15000, referencia: 'PAT-002' },
        { torneo_id: torneo.id, tipo: 'venta', origen: 'Venta de merchandise', monto: 5000, referencia: 'VTA-001' },
      ];

      const { data: ingresos, error: ingError } = await supabase.from('ingresos').insert(ingresosData).select();
      if (ingError) {
        addResult('Crear ingresos', false, ingError.message);
      } else {
        addResult('Crear ingresos', true, `${ingresos.length} ingresos creados`);
      }

      // 7. Crear gastos
      const gastosData = [
        { torneo_id: torneo.id, categoria: 'logistica', proveedor: 'Transportes MX', monto: 8000, fecha: new Date().toISOString().split('T')[0] },
        { torneo_id: torneo.id, categoria: 'premios', proveedor: 'Trofeos del Norte', monto: 12000, fecha: new Date().toISOString().split('T')[0] },
        { torneo_id: torneo.id, categoria: 'alimentos', proveedor: 'Catering Express', monto: 6000, fecha: new Date().toISOString().split('T')[0] },
        { torneo_id: torneo.id, categoria: 'operacion', proveedor: 'Renta de Carpas', monto: 4500, fecha: new Date().toISOString().split('T')[0] },
      ];

      const { data: gastos, error: gastosError } = await supabase.from('gastos').insert(gastosData).select();
      if (gastosError) {
        addResult('Crear gastos', false, gastosError.message);
      } else {
        addResult('Crear gastos', true, `${gastos.length} gastos creados`);
      }

      // 8. Crear cuentas por cobrar
      const cuentasData = [
        { torneo_id: torneo.id, deudor: 'Patrocinador C', concepto: 'Patrocinio pendiente', monto: 10000, fecha_programada: '2025-01-15', estado: 'pendiente', created_by: '00000000-0000-0000-0000-000000000001' },
        { torneo_id: torneo.id, deudor: 'Equipo Rezagado', concepto: 'Inscripción adeudada', monto: 2000, fecha_programada: '2024-12-01', estado: 'vencido', created_by: '00000000-0000-0000-0000-000000000001' },
      ];

      const { data: cuentas, error: cuentasError } = await supabase.from('cuentas_por_cobrar').insert(cuentasData).select();
      if (cuentasError) {
        addResult('Crear cuentas por cobrar', false, cuentasError.message);
      } else {
        addResult('Crear cuentas por cobrar', true, `${cuentas.length} cuentas creadas`);
      }

      // 9. Crear presupuestos
      const presupuestosData = [
        { torneo_id: torneo.id, rubro: 'Premios', monto_planeado: 15000 },
        { torneo_id: torneo.id, rubro: 'Logística', monto_planeado: 10000 },
        { torneo_id: torneo.id, rubro: 'Alimentos', monto_planeado: 8000 },
        { torneo_id: torneo.id, rubro: 'Marketing', monto_planeado: 5000 },
      ];

      const { data: presupuestos, error: presError } = await supabase.from('presupuestos').insert(presupuestosData).select();
      if (presError) {
        addResult('Crear presupuestos', false, presError.message);
      } else {
        addResult('Crear presupuestos', true, `${presupuestos.length} presupuestos creados`);
      }

      // 10. Crear sponsors
      const sponsorsData = [
        { nombre: 'Cervecería Nacional', paquete: 'Oro', monto_comprometido: 50000, cobrado: 25000 },
        { nombre: 'Equipo Marino Pro', paquete: 'Plata', monto_comprometido: 25000, cobrado: 25000 },
        { nombre: 'Cañas Premium', paquete: 'Bronce', monto_comprometido: 10000, cobrado: 0 },
      ];

      const { data: sponsors, error: sponsorsError } = await supabase.from('sponsors').insert(sponsorsData).select();
      if (sponsorsError) {
        addResult('Crear sponsors', false, sponsorsError.message);
      } else {
        addResult('Crear sponsors', true, `${sponsors.length} sponsors creados`);
      }

      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'verify') {
      // Verificar conteos de todas las tablas
      const tables = ['torneos', 'equipos', 'participantes', 'inscripciones', 'capturas', 'ingresos', 'gastos', 'cuentas_por_cobrar', 'presupuestos', 'sponsors'];
      
      for (const table of tables) {
        const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
        if (error) {
          addResult(`Contar ${table}`, false, error.message);
        } else {
          addResult(`Contar ${table}`, true, `${count} registros`);
        }
      }

      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // This should never be reached due to zod validation, but keeping for safety
    return new Response(JSON.stringify({ error: 'Acción no válida. Use: seed, clear, verify' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Error en seed-test-data:', error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
