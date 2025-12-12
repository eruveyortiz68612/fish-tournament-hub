import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const inscripcionId = url.searchParams.get("id");

    if (!inscripcionId) {
      return new Response("ID de inscripción requerido", { status: 400, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch inscription data
    const { data: inscripcion, error: inscError } = await supabase
      .from("inscripciones")
      .select(`
        *,
        equipos (*),
        torneos (*),
        inscripcion_pollas (*, pollas (*))
      `)
      .eq("id", inscripcionId)
      .single();

    if (inscError || !inscripcion) {
      return new Response("Inscripción no encontrada", { status: 404, headers: corsHeaders });
    }

    // Fetch participants
    const { data: participantes } = await supabase
      .from("participantes")
      .select("*")
      .eq("equipo_id", inscripcion.equipo_id);

    const equipo = inscripcion.equipos;
    const torneo = inscripcion.torneos;
    const pollas = inscripcion.inscripcion_pollas || [];

    // Generate HTML for PDF
    const estadoPagoColor = inscripcion.estado_pago === "PAGADO" ? "#22c55e" : 
                            inscripcion.estado_pago === "RECHAZADO" ? "#ef4444" : "#f59e0b";
    const estadoPagoText = inscripcion.estado_pago === "PAGADO" ? "✓ PAGADO" :
                           inscripcion.estado_pago === "RECHAZADO" ? "✗ RECHAZADO" : "⏳ EN REVISIÓN";

    const participantesHTML = (participantes || []).map((p: any) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${p.nombre}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${p.rol_en_equipo}</td>
      </tr>
    `).join("");

    const pollasHTML = pollas.map((ip: any) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${ip.pollas?.nombre || "Polla"}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${ip.aporte.toLocaleString()}</td>
      </tr>
    `).join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Recibo de Inscripción - ${equipo?.nombre}</title>
  <style>
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      margin: 0;
      padding: 40px;
      background: #f3f4f6;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background: white;
      border-radius: 16px;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #1e40af, #3b82f6);
      color: white;
      padding: 30px;
      text-align: center;
    }
    .header h1 {
      margin: 0 0 8px 0;
      font-size: 24px;
    }
    .header p {
      margin: 0;
      opacity: 0.9;
    }
    .status-badge {
      display: inline-block;
      padding: 8px 20px;
      border-radius: 20px;
      font-weight: bold;
      margin-top: 16px;
      background: ${estadoPagoColor};
      color: white;
    }
    .content {
      padding: 30px;
    }
    .section {
      margin-bottom: 24px;
    }
    .section-title {
      font-size: 14px;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 12px;
      border-bottom: 2px solid #e5e7eb;
      padding-bottom: 8px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .info-item {
      background: #f9fafb;
      padding: 12px;
      border-radius: 8px;
    }
    .info-label {
      font-size: 12px;
      color: #6b7280;
      margin-bottom: 4px;
    }
    .info-value {
      font-weight: 600;
      color: #111827;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th {
      text-align: left;
      padding: 8px;
      background: #f9fafb;
      font-weight: 600;
      color: #374151;
    }
    .total-section {
      background: #f0f9ff;
      padding: 20px;
      border-radius: 8px;
      text-align: center;
    }
    .total-amount {
      font-size: 32px;
      font-weight: bold;
      color: #1e40af;
    }
    .footer {
      text-align: center;
      padding: 20px;
      background: #f9fafb;
      color: #6b7280;
      font-size: 12px;
    }
    .folio {
      font-family: monospace;
      background: #e5e7eb;
      padding: 4px 8px;
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎣 ${torneo?.nombre || "Torneo de Pesca"}</h1>
      <p>${torneo?.sede} • ${torneo?.fechas}</p>
      <div class="status-badge">${estadoPagoText}</div>
    </div>
    
    <div class="content">
      <div class="section">
        <div class="section-title">Información del Equipo</div>
        <div class="info-grid">
          <div class="info-item">
            <div class="info-label">Nombre del Equipo</div>
            <div class="info-value">${equipo?.nombre}</div>
          </div>
          <div class="info-item">
            <div class="info-label">Capitán</div>
            <div class="info-value">${equipo?.capitan}</div>
          </div>
          <div class="info-item">
            <div class="info-label">Contacto</div>
            <div class="info-value">${equipo?.contacto}</div>
          </div>
          <div class="info-item">
            <div class="info-label">Permiso #</div>
            <div class="info-value">${equipo?.permiso_num}</div>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">Participantes</div>
        <table>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Rol</th>
            </tr>
          </thead>
          <tbody>
            ${participantesHTML}
          </tbody>
        </table>
      </div>

      <div class="section">
        <div class="section-title">Desglose de Pago</div>
        <table>
          <thead>
            <tr>
              <th>Concepto</th>
              <th style="text-align: right;">Monto</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">Inscripción Base</td>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${(torneo?.costo_inscripcion || 0).toLocaleString()}</td>
            </tr>
            ${pollasHTML}
          </tbody>
        </table>
      </div>

      <div class="total-section">
        <div style="color: #6b7280; margin-bottom: 8px;">Total a Pagar</div>
        <div class="total-amount">$${inscripcion.total.toLocaleString()} MXN</div>
        <div style="margin-top: 8px; color: #6b7280;">
          Método: ${inscripcion.metodo_pago === "stripe" ? "Tarjeta (Stripe)" : "Transferencia"}
          ${inscripcion.referencia ? ` • Ref: ${inscripcion.referencia}` : ""}
        </div>
      </div>
    </div>

    <div class="footer">
      <div style="margin-bottom: 8px;">
        <span class="folio">Folio: ${inscripcion.id.slice(0, 8).toUpperCase()}</span>
      </div>
      <div>Fecha de registro: ${new Date(inscripcion.created_at).toLocaleDateString("es-MX", { 
        year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit"
      })}</div>
    </div>
  </div>
</body>
</html>
    `;

    return new Response(html, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/html; charset=utf-8",
      },
    });
  } catch (error) {
    console.error("Error generating receipt:", error);
    return new Response("Error al generar recibo", { status: 500, headers: corsHeaders });
  }
});
