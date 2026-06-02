import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')!;

const PROMPT = `Eres OCR de permisos de pesca CONAPESCA (México). Extrae el número de permiso/oficio oficial (formato típico "DGOPA/12345/120524", "DGOPA.123.456.789", o "PERMISO No: XXX-123"). Responde SOLO JSON: {"permiso":"<valor exacto>"} o {"permiso":null}. Sin texto adicional.`;

function extractPath(url: string): string | null {
  const m = url.match(/\/permisos\/(.+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  // Require ADMIN or OPERACIONES role
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
  const authClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(authHeader.replace('Bearer ', ''));
  if (claimsError || !claimsData?.claims) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
  const userId = claimsData.claims.sub as string;
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const { data: roles } = await admin.from('user_roles').select('role').eq('user_id', userId);
  const allowed = roles?.some((r: { role: string }) => r.role === 'ADMIN' || r.role === 'OPERACIONES');
  if (!allowed) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabase = admin;
  const { data: equipos, error } = await supabase
    .from('equipos')
    .select('id, nombre, permiso_foto_url, permiso_extraccion_status')
    .not('permiso_foto_url', 'is', null);

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  const results: any[] = [];

  for (const eq of equipos ?? []) {
    const path = extractPath(eq.permiso_foto_url);
    if (!path) { results.push({ id: eq.id, status: 'fallo', reason: 'bad-url' }); continue; }

    const { data: blob, error: dlErr } = await supabase.storage.from('permisos').download(path);
    if (dlErr || !blob) { results.push({ id: eq.id, status: 'fallo', reason: 'download' }); 
      await supabase.from('equipos').update({ permiso_extraccion_status: 'fallo' }).eq('id', eq.id);
      continue;
    }

    const ab = await blob.arrayBuffer();
    const bytes = new Uint8Array(ab);
    let bin = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
    }
    const b64 = btoa(bin);
    const mime = blob.type || (path.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

    // Gemini Vision via Lovable AI
    const ai = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: PROMPT },
            { type: 'image_url', image_url: { url: `data:${mime};base64,${b64}` } },
          ],
        }],
      }),
    });
    const aiData = await ai.json();
    const raw = aiData?.choices?.[0]?.message?.content ?? '';
    const clean = String(raw).replace(/```json|```/g, '').trim();
    let permiso: string | null = null;
    try { permiso = JSON.parse(clean)?.permiso ?? null; }
    catch {
      const m = clean.match(/DGOPA[\s./-]+\d+[\s./-]+\d+[\s./-]+\d+/i);
      permiso = m ? m[0] : null;
    }

    const update = permiso
      ? { permiso_num_extraido: permiso, permiso_extraccion_status: 'ok' }
      : { permiso_extraccion_status: 'fallo' };
    await supabase.from('equipos').update(update).eq('id', eq.id);

    results.push({ id: eq.id, nombre: eq.nombre, permiso, raw_preview: String(raw).slice(0, 200) });
  }

  return new Response(JSON.stringify({ count: results.length, results }, null, 2), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
