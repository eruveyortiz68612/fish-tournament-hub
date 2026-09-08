import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const seedActionSchema = z.object({
  action: z.enum(['seed', 'clear', 'verify'], {
    errorMap: () => ({ message: "Action must be 'seed', 'clear', or 'verify'" })
  }),
  modalidad: z.enum(['MARLIN', 'JUNIOR', 'SABALO']).optional(),
});

const TEST_TORNEO_NAMES: Record<string, string> = {
  MARLIN: '🧪 TORNEO DE PRUEBA — MARLÍN',
  JUNIOR: '🧪 TORNEO DE PRUEBA — JUNIOR',
  SABALO: '🧪 TORNEO DE PRUEBA — SÁBALO',
};

const TEST_ESPECIES: Record<string, string[]> = {
  MARLIN: ['Marlín Azul', 'Pez Vela', 'Dorado', 'Atún Aleta Amarilla', 'Wahoo'],
  JUNIOR: ['Dorado', 'Jurel', 'Pargo', 'Sierra', 'Atún'],
  SABALO: ['Sábalo', 'Sábalo', 'Sábalo', 'Sábalo', 'Sábalo'],
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Require ADMIN role
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const authClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(authHeader.replace('Bearer ', ''));
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', claimsData.claims.sub as string);
    if (!roles?.some((r: { role: string }) => r.role === 'ADMIN')) {
      return new Response(JSON.stringify({ error: 'Forbidden: ADMIN role required' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }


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
        JSON.stringify({ error: "Acción no válida. Use: seed, clear, verify", details: parseResult.error.issues.map(i => i.message) }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { action } = parseResult.data;
    const modalidad = parseResult.data.modalidad ?? 'MARLIN';
    const TEST_TORNEO_NAME = TEST_TORNEO_NAMES[modalidad];
    const results: { step: string; success: boolean; message: string; data?: any }[] = [];

    const addResult = (step: string, success: boolean, message: string, data?: any) => {
      results.push({ step, success, message, data });
      console.log(`[${success ? '✓' : '✗'}] ${step}: ${message}`);
    };

    // Helper: find existing test tournament
    const findTestTorneo = async () => {
      const { data } = await supabase
        .from('torneos')
        .select('*')
        .eq('es_prueba', true)
        .eq('modalidad', modalidad)
        .limit(1);
      return data?.[0] || null;
    };

    if (action === 'clear') {
      const testTorneo = await findTestTorneo();
      if (!testTorneo) {
        addResult('Buscar torneo de prueba', false, 'No existe torneo de prueba para limpiar');
        return new Response(JSON.stringify({ success: false, results }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      addResult('Buscar torneo de prueba', true, `Encontrado: ${testTorneo.nombre}`);
      const torneoId = testTorneo.id;

      // Get equipo_ids linked to this test tournament via inscripciones
      const { data: inscripciones } = await supabase
        .from('inscripciones')
        .select('id, equipo_id')
        .eq('torneo_id', torneoId);

      const equipoIds = inscripciones?.map(i => i.equipo_id) || [];
      const inscripcionIds = inscripciones?.map(i => i.id) || [];

      // Delete in FK order
      // 1. leaderboard_publicado via capturas
      const { data: capturas } = await supabase.from('capturas').select('id').eq('torneo_id', torneoId);
      const capturaIds = capturas?.map(c => c.id) || [];
      if (capturaIds.length > 0) {
        const { error } = await supabase.from('leaderboard_publicado').delete().in('captura_id', capturaIds);
        addResult('Limpiar leaderboard_publicado', !error, error?.message || `${capturaIds.length} registros`);
      }

      // 2. capturas
      const { error: captErr } = await supabase.from('capturas').delete().eq('torneo_id', torneoId);
      addResult('Limpiar capturas', !captErr, captErr?.message || 'Limpiado');

      // 3. inscripcion_pollas
      if (inscripcionIds.length > 0) {
        const { error } = await supabase.from('inscripcion_pollas').delete().in('inscripcion_id', inscripcionIds);
        addResult('Limpiar inscripcion_pollas', !error, error?.message || 'Limpiado');
      }

      // 4. inscripciones
      const { error: inscErr } = await supabase.from('inscripciones').delete().eq('torneo_id', torneoId);
      addResult('Limpiar inscripciones', !inscErr, inscErr?.message || 'Limpiado');

      // 5. participantes
      if (equipoIds.length > 0) {
        const { error } = await supabase.from('participantes').delete().in('equipo_id', equipoIds);
        addResult('Limpiar participantes', !error, error?.message || 'Limpiado');
      }

      // 6. equipos
      if (equipoIds.length > 0) {
        const { error } = await supabase.from('equipos').delete().in('id', equipoIds);
        addResult('Limpiar equipos', !error, error?.message || 'Limpiado');
      }

      // 7. finanzas del torneo de prueba
      for (const table of ['gastos', 'ingresos', 'cuentas_por_cobrar', 'presupuestos', 'conciliaciones'] as const) {
        const { error } = await supabase.from(table).delete().eq('torneo_id', torneoId);
        addResult(`Limpiar ${table}`, !error, error?.message || 'Limpiado');
      }

      // 8. Delete the test tournament itself
      const { error: delTorneoErr } = await supabase.from('torneos').delete().eq('id', torneoId);
      addResult('Eliminar torneo de prueba', !delTorneoErr, delTorneoErr?.message || 'Eliminado');

      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'seed') {
      // Check if test tournament already exists
      let testTorneo = await findTestTorneo();
      if (testTorneo) {
        addResult('Torneo de prueba', true, `Ya existe: ${testTorneo.nombre}`, { torneoId: testTorneo.id });
      } else {
        // Create test tournament
        const { data: newTorneo, error: torneoErr } = await supabase
          .from('torneos')
          .insert({
            nombre: TEST_TORNEO_NAME,
            descripcion: 'Torneo generado automáticamente para pruebas. No afecta datos de producción.',
            fechas: 'Pruebas',
            sede: 'Ambiente de pruebas',
            costo_inscripcion: 2000,
            activo: true,
            finalizado: false,
            es_prueba: true,
            modalidad: 'MARLIN',
          })
          .select()
          .single();

        if (torneoErr || !newTorneo) {
          addResult('Crear torneo de prueba', false, torneoErr?.message || 'Error desconocido');
          return new Response(JSON.stringify({ success: false, results }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        testTorneo = newTorneo;
        addResult('Crear torneo de prueba', true, `Torneo: ${testTorneo.nombre}`, { torneoId: testTorneo.id });
      }

      const torneoId = testTorneo.id;

      // 2. Crear equipos de prueba
      const equiposData = [
        { nombre: '🧪 Los Marlins', capitan: 'Carlos Méndez', contacto: '+521234567890', permiso_num: 'TEST-100', permiso_vigencia: '2026-12-31', estado: 'activo' },
        { nombre: '🧪 Tiburones FC', capitan: 'Ana García', contacto: '+521234567891', permiso_num: 'TEST-101', permiso_vigencia: '2026-12-15', estado: 'activo' },
        { nombre: '🧪 Delfines Azules', capitan: 'Roberto Sánchez', contacto: '+521234567892', permiso_num: 'TEST-102', permiso_vigencia: '2026-06-30', estado: 'activo' },
        { nombre: '🧪 Barracudas', capitan: 'María López', contacto: '+521234567893', permiso_num: 'TEST-103', permiso_vigencia: '2026-03-01', estado: 'activo' },
        { nombre: '🧪 Atunes Dorados', capitan: 'Pedro Ramírez', contacto: '+521234567894', permiso_num: 'TEST-104', permiso_vigencia: '2026-08-15', estado: 'activo' },
      ];

      const { data: equipos, error: equiposError } = await supabase.from('equipos').insert(equiposData).select();
      if (equiposError) {
        addResult('Crear equipos', false, equiposError.message);
      } else {
        addResult('Crear equipos', true, `${equipos.length} equipos creados`);
      }

      // 3. Participantes
      if (equipos) {
        const participantesData = equipos.flatMap((equipo) => [
          { equipo_id: equipo.id, nombre: equipo.capitan, rol_en_equipo: 'capitan', acepta_reglamento: true },
          { equipo_id: equipo.id, nombre: `Pescador ${equipo.nombre} 1`, rol_en_equipo: 'pescador', acepta_reglamento: true },
          { equipo_id: equipo.id, nombre: `Pescador ${equipo.nombre} 2`, rol_en_equipo: 'pescador', acepta_reglamento: true },
        ]);
        const { data: participantes, error: partError } = await supabase.from('participantes').insert(participantesData).select();
        addResult('Crear participantes', !partError, partError?.message || `${participantes?.length} participantes creados`);
      }

      // 4. Inscripciones
      if (equipos) {
        const inscripcionesData = equipos.map((equipo, idx) => ({
          equipo_id: equipo.id,
          torneo_id: torneoId,
          total: testTorneo.costo_inscripcion,
          metodo_pago: idx % 2 === 0 ? 'transferencia' : 'efectivo',
          estado_pago: idx < 3 ? 'PAGADO' : 'EN_REVISION',
        }));
        const { data: inscripciones, error: inscError } = await supabase.from('inscripciones').insert(inscripcionesData).select();
        addResult('Crear inscripciones', !inscError, inscError?.message || `${inscripciones?.length} inscripciones creadas`);
      }

      // 5. Capturas
      if (equipos) {
        const especies = ['Marlín Azul', 'Dorado', 'Atún Aleta Amarilla', 'Wahoo', 'Pez Vela'];
        const estados: ('REPORTADO' | 'EN_BASCULA' | 'PESADO' | 'VALIDADO' | 'PUBLICADO')[] = ['REPORTADO', 'EN_BASCULA', 'PESADO', 'VALIDADO', 'PUBLICADO'];
        const capturasData = equipos.slice(0, 4).flatMap((equipo, eIdx) =>
          Array.from({ length: 3 }, (_, cIdx) => ({
            equipo_id: equipo.id,
            torneo_id: torneoId,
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
        addResult('Crear capturas', !captError, captError?.message || `${capturas?.length} capturas creadas`);
      }

      // 6. Ingresos
      const ingresosData = [
        { torneo_id: torneoId, tipo: 'inscripcion', origen: 'Inscripciones torneo prueba', monto: 10000, referencia: 'TEST-INS-001' },
        { torneo_id: torneoId, tipo: 'patrocinio', origen: 'Patrocinio Prueba A', monto: 25000, referencia: 'TEST-PAT-001' },
        { torneo_id: torneoId, tipo: 'patrocinio', origen: 'Patrocinio Prueba B', monto: 15000, referencia: 'TEST-PAT-002' },
      ];
      const { data: ingresos, error: ingError } = await supabase.from('ingresos').insert(ingresosData).select();
      addResult('Crear ingresos', !ingError, ingError?.message || `${ingresos?.length} ingresos creados`);

      // 7. Gastos
      const gastosData = [
        { torneo_id: torneoId, categoria: 'logistica', proveedor: 'Prueba Transportes', monto: 8000, fecha: new Date().toISOString().split('T')[0] },
        { torneo_id: torneoId, categoria: 'premios', proveedor: 'Prueba Trofeos', monto: 12000, fecha: new Date().toISOString().split('T')[0] },
      ];
      const { data: gastos, error: gastosError } = await supabase.from('gastos').insert(gastosData).select();
      addResult('Crear gastos', !gastosError, gastosError?.message || `${gastos?.length} gastos creados`);

      // 8. Presupuestos
      const presupuestosData = [
        { torneo_id: torneoId, rubro: 'Premios', monto_planeado: 15000 },
        { torneo_id: torneoId, rubro: 'Logística', monto_planeado: 10000 },
      ];
      const { data: presupuestos, error: presError } = await supabase.from('presupuestos').insert(presupuestosData).select();
      addResult('Crear presupuestos', !presError, presError?.message || `${presupuestos?.length} presupuestos creados`);

      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'verify') {
      const testTorneo = await findTestTorneo();

      // Production counts
      const prodTables = ['torneos', 'equipos', 'participantes', 'inscripciones', 'capturas', 'ingresos', 'gastos'];
      for (const table of prodTables) {
        const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
        addResult(`Total ${table}`, !error, error?.message || `${count} registros`);
      }

      if (testTorneo) {
        addResult('─── Torneo de prueba ───', true, testTorneo.nombre);
        const torneoId = testTorneo.id;

        // Count test-specific data
        const { count: eqCount } = await supabase.from('inscripciones').select('equipo_id', { count: 'exact', head: true }).eq('torneo_id', torneoId);
        addResult('Equipos (prueba)', true, `${eqCount || 0} equipos inscritos`);

        const { count: inscCount } = await supabase.from('inscripciones').select('*', { count: 'exact', head: true }).eq('torneo_id', torneoId);
        addResult('Inscripciones (prueba)', true, `${inscCount || 0} registros`);

        const { count: capCount } = await supabase.from('capturas').select('*', { count: 'exact', head: true }).eq('torneo_id', torneoId);
        addResult('Capturas (prueba)', true, `${capCount || 0} registros`);

        const { count: ingCount } = await supabase.from('ingresos').select('*', { count: 'exact', head: true }).eq('torneo_id', torneoId);
        addResult('Ingresos (prueba)', true, `${ingCount || 0} registros`);

        const { count: gasCount } = await supabase.from('gastos').select('*', { count: 'exact', head: true }).eq('torneo_id', torneoId);
        addResult('Gastos (prueba)', true, `${gasCount || 0} registros`);
      } else {
        addResult('Torneo de prueba', false, 'No existe — usa "Poblar" para crearlo');
      }

      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Acción no válida' }), {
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
