import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PDFDocument, rgb, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";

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
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    let userId: string | null = null;
    let isStaff = false;
    let isTeamMember = false;

    if (authHeader?.startsWith('Bearer ')) {
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } }
      });

      const { data: { user }, error: userError } = await userClient.auth.getUser();
      if (!userError && user) {
        userId = user.id;

        // Check if user is staff (ADMIN or FINANZAS)
        const serviceClient = createClient(supabaseUrl, supabaseServiceKey);
        const { data: roles } = await serviceClient
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .in('role', ['ADMIN', 'FINANZAS']);

        isStaff = !!(roles && roles.length > 0);
      }
    }

    // Use service role to fetch inscription
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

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
      console.error("Error fetching inscripcion:", inscError);
      return new Response("Inscripción no encontrada", { status: 404, headers: corsHeaders });
    }

    // Check if user is team member (if authenticated)
    if (userId && !isStaff) {
      const { data: participantes } = await supabase
        .from('participantes')
        .select('user_id')
        .eq('equipo_id', inscripcion.equipo_id)
        .eq('user_id', userId);

      isTeamMember = !!(participantes && participantes.length > 0);
    }

    // Access control: Allow if staff, team member, or inscription is PAGADO (public receipt)
    const isPaid = inscripcion.estado_pago === 'PAGADO';
    if (!isStaff && !isTeamMember && !isPaid) {
      return new Response(
        "No autorizado: solo miembros del equipo, staff o inscripciones pagadas pueden ver recibos", 
        { status: 403, headers: corsHeaders }
      );
    }

    // Fetch participants
    const { data: participantes } = await supabase
      .from("participantes")
      .select("*")
      .eq("equipo_id", inscripcion.equipo_id);

    const equipo = inscripcion.equipos;
    const torneo = inscripcion.torneos;
    const pollas = inscripcion.inscripcion_pollas || [];

    // Create PDF document
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595, 842]); // A4 size
    const { height } = page.getSize();

    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let y = height - 50;
    const leftMargin = 50;
    const rightMargin = 545;

    // Helper function to draw text
    const drawText = (text: string, x: number, yPos: number, size: number = 12, isBold: boolean = false) => {
      page.drawText(text, {
        x,
        y: yPos,
        size,
        font: isBold ? fontBold : font,
        color: rgb(0, 0, 0),
      });
    };

    // Title
    drawText("RECIBO DE INSCRIPCION", 180, y, 20, true);
    y -= 30;

    // Tournament name
    drawText(torneo?.nombre || "Torneo de Pesca", leftMargin, y, 16, true);
    y -= 20;
    drawText(`${torneo?.sede || ""} - ${torneo?.fechas || ""}`, leftMargin, y, 11);
    y -= 30;

    // Status badge
    const estadoPago = inscripcion.estado_pago;
    const statusText = estadoPago === "PAGADO" ? "[PAGADO]" : 
                       estadoPago === "RECHAZADO" ? "[RECHAZADO]" : "[EN REVISION]";
    drawText(`Estado: ${statusText}`, leftMargin, y, 14, true);
    y -= 35;

    // Separator line
    page.drawLine({
      start: { x: leftMargin, y },
      end: { x: rightMargin, y },
      thickness: 1,
      color: rgb(0.8, 0.8, 0.8),
    });
    y -= 25;

    // Team info section
    drawText("INFORMACION DEL EQUIPO", leftMargin, y, 13, true);
    y -= 20;

    drawText(`Nombre del Equipo: ${equipo?.nombre || "N/A"}`, leftMargin, y, 11);
    y -= 16;
    drawText(`Capitan: ${equipo?.capitan || "N/A"}`, leftMargin, y, 11);
    y -= 16;
    drawText(`Contacto: ${equipo?.contacto || "N/A"}`, leftMargin, y, 11);
    y -= 16;
    drawText(`Permiso #: ${equipo?.permiso_num || "N/A"}`, leftMargin, y, 11);
    y -= 30;

    // Separator line
    page.drawLine({
      start: { x: leftMargin, y },
      end: { x: rightMargin, y },
      thickness: 1,
      color: rgb(0.8, 0.8, 0.8),
    });
    y -= 25;

    // Participants section
    drawText("PARTICIPANTES", leftMargin, y, 13, true);
    y -= 20;

    if (participantes && participantes.length > 0) {
      for (const p of participantes) {
        drawText(`- ${p.nombre} - ${p.rol_en_equipo}`, leftMargin + 10, y, 11);
        y -= 16;
      }
    } else {
      drawText("No hay participantes registrados", leftMargin + 10, y, 11);
      y -= 16;
    }
    y -= 15;

    // Separator line
    page.drawLine({
      start: { x: leftMargin, y },
      end: { x: rightMargin, y },
      thickness: 1,
      color: rgb(0.8, 0.8, 0.8),
    });
    y -= 25;

    // Payment breakdown section
    drawText("DESGLOSE DE PAGO", leftMargin, y, 13, true);
    y -= 20;

    // Los valores están en centavos, dividir por 100 para mostrar en MXN
    const costoInscripcion = (torneo?.costo_inscripcion || 0) / 100;
    drawText("Inscripcion Base:", leftMargin, y, 11);
    drawText(`$${costoInscripcion.toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN`, 400, y, 11);
    y -= 16;

    let totalPollas = 0;
    if (pollas.length > 0) {
      for (const ip of pollas) {
        const pollaName = ip.pollas?.nombre || "Polla";
        // aporte también está en centavos
        const pollaAmount = (ip.aporte || 0) / 100;
        totalPollas += pollaAmount;
        drawText(`${pollaName}:`, leftMargin, y, 11);
        drawText(`$${pollaAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN`, 400, y, 11);
        y -= 16;
      }
    }
    y -= 10;

    // Total line
    page.drawLine({
      start: { x: leftMargin, y },
      end: { x: rightMargin, y },
      thickness: 2,
      color: rgb(0, 0, 0),
    });
    y -= 20;

    // Total también está en centavos
    const totalMXN = (inscripcion.total || 0) / 100;
    drawText("TOTAL:", leftMargin, y, 14, true);
    drawText(`$${totalMXN.toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN`, 380, y, 14, true);
    y -= 35;

    // Payment info section
    page.drawLine({
      start: { x: leftMargin, y },
      end: { x: rightMargin, y },
      thickness: 1,
      color: rgb(0.8, 0.8, 0.8),
    });
    y -= 25;

    drawText("INFORMACION DE PAGO", leftMargin, y, 13, true);
    y -= 20;

    const metodoPago = inscripcion.metodo_pago === "stripe" ? "Tarjeta (Stripe)" : "Transferencia";
    drawText(`Metodo de Pago: ${metodoPago}`, leftMargin, y, 11);
    y -= 16;
    drawText(`Referencia: ${inscripcion.referencia || "N/A"}`, leftMargin, y, 11);
    y -= 16;
    
    const fechaRegistro = new Date(inscripcion.created_at).toLocaleString("es-MX", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
    drawText(`Fecha de Registro: ${fechaRegistro}`, leftMargin, y, 11);
    y -= 30;

    // Folio
    const folio = inscripcion.id.slice(0, 8).toUpperCase();
    drawText(`Folio: ${folio}`, leftMargin, y, 10);
    y -= 40;

    // Footer
    drawText("Conserve este recibo como comprobante de pago", 160, y, 9);

    // Generate PDF bytes
    const pdfBytes = await pdfDoc.save();

    // Log access to audit_log
    if (userId) {
      await supabase.from("audit_log").insert({
        actor_id: userId,
        accion: "DESCARGA_RECIBO",
        entidad: "inscripciones",
        entidad_id: inscripcionId,
        detalles_json: { 
          is_staff: isStaff,
          is_team_member: isTeamMember,
          estado_pago: inscripcion.estado_pago
        }
      });
    }

    return new Response(new Uint8Array(pdfBytes).buffer, {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="recibo-${folio}.pdf"`,
      },
    });
  } catch (error: unknown) {
    console.error("Error generating PDF:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    return new Response(`Error al generar recibo: ${errorMessage}`, { status: 500, headers: corsHeaders });
  }
});
