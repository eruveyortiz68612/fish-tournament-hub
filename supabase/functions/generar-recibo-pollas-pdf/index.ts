import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PDFDocument, rgb, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";
import { getAuthContext, isTeamMember } from "../_shared/auth.ts";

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
    const inscripcionId = url.searchParams.get("inscripcion_id");
    const pollaIdsParam = url.searchParams.get("polla_ids");
    const totalParam = url.searchParams.get("total");
    const fechaParam = url.searchParams.get("fecha");

    if (!inscripcionId || !pollaIdsParam) {
      return new Response("Parametros requeridos: inscripcion_id, polla_ids", { 
        status: 400, 
        headers: corsHeaders 
      });
    }

    const pollaIds = JSON.parse(decodeURIComponent(pollaIdsParam));
    const totalCentavos = parseInt(totalParam || "0");
    const fecha = fechaParam || new Date().toISOString();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch inscription data
    const { data: inscripcion, error: inscError } = await supabase
      .from("inscripciones")
      .select(`
        *,
        equipos (*),
        torneos (*)
      `)
      .eq("id", inscripcionId)
      .single();

    if (inscError || !inscripcion) {
      console.error("Error fetching inscripcion:", inscError);
      return new Response("Inscripcion no encontrada", { status: 404, headers: corsHeaders });
    }

    // Access control: staff, team member, or PAGADO inscription
    const auth = await getAuthContext(req, ["ADMIN", "FINANZAS", "OPERACIONES"]);
    const isPaid = inscripcion.estado_pago === "PAGADO";
    let member = false;
    if (auth.userId && !auth.isStaff) {
      member = await isTeamMember(auth.userId, inscripcion.equipo_id);
    }
    if (!auth.isStaff && !member && !isPaid) {
      return new Response("No autorizado", { status: 403, headers: corsHeaders });
    }

    // Fetch pollas data
    const { data: pollas, error: pollasError } = await supabase
      .from("pollas")
      .select("id, nombre, monto")
      .in("id", pollaIds);

    if (pollasError) {
      console.error("Error fetching pollas:", pollasError);
      return new Response("Error al obtener pollas", { status: 500, headers: corsHeaders });
    }

    // Estado real de las pollas de esta compra
    const { data: ipRows } = await supabase
      .from("inscripcion_pollas")
      .select("polla_id, estado")
      .eq("inscripcion_id", inscripcionId)
      .in("polla_id", pollaIds);

    const estados = (ipRows || []).map((r: any) => r.estado);
    const pagado = estados.length === pollaIds.length && estados.every((e: string) => e === "activa");
    const estadoTexto = pagado ? "PAGADO" : "PENDIENTE DE CONFIRMACION";

    const equipo = inscripcion.equipos;
    const torneo = inscripcion.torneos;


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
    drawText("RECIBO DE POLLAS ADICIONALES", 140, y, 18, true);
    y -= 30;

    // Tournament name
    drawText(torneo?.nombre || "Torneo de Pesca", leftMargin, y, 16, true);
    y -= 20;
    drawText(`${torneo?.sede || ""} - ${torneo?.fechas || ""}`, leftMargin, y, 11);
    y -= 30;

    // Status badge
    drawText(`Estado: [${estadoTexto}]`, leftMargin, y, 14, true);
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
    y -= 30;

    // Separator line
    page.drawLine({
      start: { x: leftMargin, y },
      end: { x: rightMargin, y },
      thickness: 1,
      color: rgb(0.8, 0.8, 0.8),
    });
    y -= 25;

    // Pollas section
    drawText("POLLAS AGREGADAS", leftMargin, y, 13, true);
    y -= 20;

    let calculatedTotal = 0;
    if (pollas && pollas.length > 0) {
      for (const polla of pollas) {
        const pollaAmount = (polla.monto || 0) / 100;
        calculatedTotal += polla.monto || 0;
        drawText(`${polla.nombre}:`, leftMargin, y, 11);
        drawText(`$${pollaAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN`, 400, y, 11);
        y -= 16;
      }
    } else {
      drawText("No hay pollas registradas", leftMargin + 10, y, 11);
      y -= 16;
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

    // Use calculated total if param not provided
    const finalTotal = totalCentavos > 0 ? totalCentavos : calculatedTotal;
    const totalMXN = finalTotal / 100;
    drawText(pagado ? "TOTAL PAGADO:" : "TOTAL:", leftMargin, y, 14, true);
    drawText(`$${totalMXN.toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN`, 380, y, 14, true);
    y -= 35;

    // Separator line
    page.drawLine({
      start: { x: leftMargin, y },
      end: { x: rightMargin, y },
      thickness: 1,
      color: rgb(0.8, 0.8, 0.8),
    });
    y -= 25;

    // Payment info section
    drawText("INFORMACION DE PAGO", leftMargin, y, 13, true);
    y -= 20;

    drawText(`Metodo de Pago: ${pagado ? "Tarjeta (Stripe)" : "Por confirmar"}`, leftMargin, y, 11);
    y -= 16;
    drawText("Tipo: Upgrade de Pollas", leftMargin, y, 11);
    y -= 16;

    const fechaRegistro = new Date(fecha).toLocaleString("es-MX", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
    drawText(`${pagado ? "Fecha de Pago" : "Fecha"}: ${fechaRegistro}`, leftMargin, y, 11);
    y -= 30;

    // Folio
    const folio = `UP-${inscripcionId.slice(0, 8).toUpperCase()}`;
    drawText(`Folio: ${folio}`, leftMargin, y, 10);
    y -= 16;
    drawText(`ID Inscripcion: ${inscripcionId}`, leftMargin, y, 9);
    y -= 40;

    // Footer
    drawText(
      pagado
        ? "Conserve este recibo como comprobante de pago"
        : "Este documento no es comprobante de pago: el cobro aun no esta confirmado",
      pagado ? 160 : 90,
      y,
      9
    );

    // Generate PDF bytes
    const pdfBytes = await pdfDoc.save();

    console.log(`Generated PDF receipt for upgrade: inscripcion=${inscripcionId}, pollas=${pollaIds.length}, total=${totalMXN}`);

    return new Response(new Uint8Array(pdfBytes).buffer, {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="recibo-pollas-${folio}.pdf"`,
      },
    });
  } catch (error: unknown) {
    console.error("Error generating PDF:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    return new Response(`Error al generar recibo: ${errorMessage}`, { status: 500, headers: corsHeaders });
  }
});
