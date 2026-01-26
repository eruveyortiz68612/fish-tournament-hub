import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Input validation schema
const messageSchema = z.object({
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string().min(1, "Message content cannot be empty").max(4000, "Message content too long")
});

const chatbotInputSchema = z.object({
  messages: z.array(messageSchema)
    .min(1, "At least one message is required")
    .max(20, "Too many messages in conversation")
});

const systemPrompt = `Eres el asistente virtual oficial del Torneo de Pesca. Tu rol es ayudar a los participantes con todas sus dudas sobre el torneo. Responde de manera amable, clara y concisa en español.

INFORMACIÓN DEL TORNEO:

**INSCRIPCIÓN Y REGISTRO:**
- Para inscribirse, los equipos deben registrarse en la plataforma con los datos del equipo, capitán y participantes
- Se requiere subir una foto del permiso de pesca vigente (máximo 5MB)
- El costo de inscripción base varía según el torneo activo
- Además de la inscripción base, existen "pollas" opcionales que son apuestas adicionales con premios específicos
- Los métodos de pago aceptados son: Tarjeta de crédito/débito (Stripe) o Transferencia bancaria
- Después de completar el pago, se genera un QR con el recibo de inscripción

**TIPOS DE CAPTURA:**
- PESAJE: El pez se lleva a la báscula para ser pesado y medido. Requiere foto/video como evidencia
- LIBERACIÓN: El pez se libera después de la captura. Solo requiere foto/video como evidencia
- Para PESAJE, el peso y longitud son registrados por los jueces, no por el pescador
- Todas las capturas requieren evidencia en foto o video (máximo 1GB, formatos: JPG, PNG, WEBP, MP4, MOV)

**PROCESO DE VALIDACIÓN:**
- Las capturas se registran con estado "REPORTADO"
- Los jueces revisan las capturas y las validan o rechazan
- Si es PESAJE, los jueces ingresan el peso (lb) y longitud (in)
- Las capturas validadas aparecen en el leaderboard con sus puntos asignados

**PUNTUACIÓN Y LEADERBOARD:**
- Los puntos se asignan según el peso y especie del pez capturado
- El leaderboard muestra el ranking de equipos por puntos acumulados
- Se actualiza en tiempo real conforme se validan capturas
- Cuando el torneo finaliza, el leaderboard muestra la clasificación final

**ROLES EN EL SISTEMA:**
- PESCADOR: Puede registrar capturas y ver información de su equipo
- JUEZ: Valida capturas e ingresa pesos/medidas
- ADMIN: Gestiona torneos, usuarios y configuración general
- FINANZAS: Administra ingresos, gastos y pagos del torneo

**ESTADOS DEL TORNEO:**
- Activo: Permite inscripciones y registro de capturas
- Capturas Cerradas: No permite nuevas capturas, pero jueces pueden seguir validando
- Finalizado: Todo bloqueado, solo consulta de resultados

**REGLAS GENERALES:**
- Solo se permiten capturas durante el período activo del torneo
- Cada equipo debe tener un permiso de pesca válido y vigente
- La manipulación de evidencias o datos resulta en descalificación
- Las decisiones de los jueces son definitivas

Si no conoces la respuesta específica a alguna pregunta, sugiere al usuario contactar a los organizadores del torneo.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Parse and validate input
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Invalid JSON body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const parseResult = chatbotInputSchema.safeParse(body);
    if (!parseResult.success) {
      console.error("Input validation failed:", parseResult.error.issues);
      return new Response(
        JSON.stringify({ 
          error: "Datos de entrada inválidos", 
          details: parseResult.error.issues.map(i => i.message)
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { messages } = parseResult.data;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Límite de solicitudes excedido. Por favor intenta de nuevo más tarde." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes. Contacta al administrador." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(JSON.stringify({ error: "Error al conectar con el asistente." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("Chatbot error:", e);
    return new Response(JSON.stringify({ error: "Error interno del servidor" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
