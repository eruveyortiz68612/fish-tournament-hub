import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Check, X, Award, Ruler, Weight, Clock } from "lucide-react";
import { CapturaMediaGallery } from "@/components/captura/CapturaMediaGallery";
import { getPuntosJunior, esModalidadSabalo } from "@/lib/torneoConfig";
import {
  calcPesoSabaloKg,
  calcPuntosSabalo,
  KG_TO_LB,
} from "@/lib/sabaloWeight";

const reviewSchema = z.object({
  estado: z.enum(["PUBLICADO", "RECHAZADO"]),
  motivo_rechazo: z.string().max(500, "Máximo 500 caracteres").optional().default(""),
  comentario_juez: z.string().max(500, "Máximo 500 caracteres").optional().default(""),
  puntos: z.number().min(0, "Los puntos no pueden ser negativos").max(10000, "Puntos máximo excedido"),
  peso_lb: z.number().min(0, "El peso no puede ser negativo").optional().nullable(),
  longitud_in: z.number().min(0, "La longitud no puede ser negativa").optional().nullable(),
}).refine((data) => {
  // Solo validar motivo_rechazo si el estado es RECHAZADO
  if (data.estado === "RECHAZADO") {
    return data.motivo_rechazo && data.motivo_rechazo.trim().length > 0;
  }
  return true;
}, {
  message: "Debes proporcionar un motivo del rechazo",
  path: ["motivo_rechazo"],
});

type ReviewFormData = z.infer<typeof reviewSchema>;

interface CapturaReviewProps {
  captura: any;
  equipo: any;
  participante?: any;
  torneo: any;
  onSuccess: () => void;
  embedded?: boolean;
}

const isTorneoFinalizado = (torneo: any) => torneo?.finalizado === true;

export function CapturaReview({ captura, equipo, participante, torneo, onSuccess, embedded = false }: CapturaReviewProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [action, setAction] = useState<"PUBLICADO" | "RECHAZADO">("PUBLICADO");
  const [loading, setLoading] = useState(false);

  const isSabalo = esModalidadSabalo(torneo?.modalidad);

  // Calcular puntos según la tabla de reglas y modalidad del torneo
  const calcularPuntos = (peso?: number | null, longitud?: number | null) => {
    const modalidad = torneo?.modalidad;

    // JUNIOR: puntos fijos por especie
    if (modalidad === 'JUNIOR') {
      return getPuntosJunior(captura.especie);
    }

    // SÁBALO
    if (isSabalo) {
      const tipo = captura.tipo === "LIBERACION" ? "LIBERACION" : "PESAJE";
      const pesoKg = captura.peso_kg != null ? Number(captura.peso_kg) : 0;
      return calcPuntosSabalo(tipo, pesoKg, !!captura.tag, !!captura.liberado);
    }

    // LIBERACIÓN (MARLIN)
    if (captura.tipo === "LIBERACION") {
      let puntos = 0;

      if (captura.especie.toLowerCase().includes("marlin azul") || captura.especie.toLowerCase() === "marlin azul") {
        puntos = 300;
      } else if (captura.especie.toLowerCase().includes("marlin blanco") || captura.especie.toLowerCase() === "marlin blanco") {
        puntos = 100;
      } else {
        puntos = 50;
      }

      if (captura.tag) {
        puntos += 20;
      }

      return puntos;
    }

    // PESAJE (MARLIN)
    if (captura.tipo === "PESAJE") {
      const pesoLb = peso || 0;
      const longitudIn = longitud || 0;

      if (longitudIn > 0 && longitudIn < 99) {
        return -100;
      }

      let puntos = pesoLb;

      if (pesoLb >= 350) {
        puntos += 800;
      } else if (longitudIn >= 99 && pesoLb > 0 && pesoLb < 350) {
        puntos += 500;
      }

      if (captura.tag) {
        puntos += 20;
      }

      return puntos;
    }

    return 0;
  };

  const form = useForm<ReviewFormData>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      estado: "PUBLICADO",
      motivo_rechazo: "",
      comentario_juez: "",
      puntos: calcularPuntos(captura.peso_lb, captura.longitud_in),
      peso_lb: captura.peso_lb,
      longitud_in: captura.longitud_in,
    },
  });

  // Recalcular puntos cuando cambian peso o longitud
  const watchPeso = form.watch("peso_lb");
  const watchLongitud = form.watch("longitud_in");

  const handleOpenDialog = (accion: "PUBLICADO" | "RECHAZADO") => {
    setAction(accion);
    const puntosCalculados = accion === "PUBLICADO" 
      ? calcularPuntos(captura.peso_lb, captura.longitud_in) 
      : 0;
    form.reset({
      estado: accion,
      motivo_rechazo: "",
      comentario_juez: "",
      puntos: puntosCalculados,
      peso_lb: captura.peso_lb,
      longitud_in: captura.longitud_in,
    });
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    form.reset();
  };

  const onSubmit = async (data: ReviewFormData) => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuario no autenticado");

      const updateData: any = {
        estado: data.estado,
        juez_id: user.id,
        puntos: data.estado === "PUBLICADO" ? data.puntos : 0,
      };

      if (data.estado === "RECHAZADO" && data.motivo_rechazo) {
        updateData.motivo_rechazo = data.motivo_rechazo;
      }

      if (data.estado === "PUBLICADO" && data.comentario_juez && data.comentario_juez.trim().length > 0) {
        updateData.comentario_juez = data.comentario_juez.trim();
      }

      // Actualizar peso y longitud si se proporcionaron (solo para PESAJE)
      if (captura.tipo === "PESAJE") {
        updateData.peso_lb = data.peso_lb;
        updateData.longitud_in = data.longitud_in;
      }

      const { error } = await supabase
        .from("capturas")
        .update(updateData)
        .eq("id", captura.id);

      if (error) throw error;

      // Si fue aprobada y publicada, agregar al leaderboard y notificar éxito
      if (data.estado === "PUBLICADO") {
        const { error: leaderboardError } = await supabase
          .from("leaderboard_publicado")
          .insert({
            captura_id: captura.id,
          });
        
        if (leaderboardError) {
          console.error("Error al publicar en leaderboard:", leaderboardError);
        }

        // Crear notificación de éxito
        if (equipo) {
          let mensaje = `Tu captura de ${captura.especie} (${captura.tipo}) ha sido validada y publicada en el leaderboard. ¡Felicidades! Puntos obtenidos: ${data.puntos}`;
          if (data.comentario_juez && data.comentario_juez.trim().length > 0) {
            mensaje += `\n\nNota del juez: ${data.comentario_juez.trim()}`;
          }
          await supabase.from("notificaciones").insert({
            equipo_id: equipo.id,
            tipo: "exito_captura",
            titulo: "¡Captura Validada!",
            mensaje,
          });
        }
      }

      // Si fue rechazada, crear notificación in-app
      if (data.estado === "RECHAZADO" && data.motivo_rechazo && equipo) {
        await supabase.from("notificaciones").insert({
          equipo_id: equipo.id,
          tipo: "rechazo_captura",
          titulo: "Captura Rechazada",
          mensaje: `Tu captura de ${captura.especie} (${captura.tipo}) ha sido rechazada. Motivo: ${data.motivo_rechazo}`,
        });
      }

      toast.success(`Captura ${data.estado === "PUBLICADO" ? "aprobada" : "rechazada"} exitosamente`);
      handleCloseDialog();
      onSuccess();
    } catch (error: any) {
      console.error("Error al revisar captura:", error);
      toast.error(error.message || "Error al procesar la captura");
    } finally {
      setLoading(false);
    }
  };

  const formatFecha = (fecha: string) => {
    return new Date(fecha).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const content = (
    <div className="space-y-4">
      {/* Media Gallery */}
      <CapturaMediaGallery 
        capturaId={captura.id} 
        primaryMediaUrl={captura.media_url} 
      />

      {/* Información del equipo */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Equipo</p>
          <p className="font-semibold">{equipo?.nombre}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Participante</p>
          <p className="font-semibold">{participante?.nombre || "—"}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Torneo</p>
          <p className="font-semibold">{torneo?.nombre}</p>
        </div>
      </div>

      {/* Detalles de la captura */}
      <div className="grid grid-cols-2 gap-4">
        {captura.tipo === "PESAJE" && isSabalo && (
          <>
            <div className="flex items-center gap-2">
              <Weight className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Peso</p>
                <p className="font-semibold">
                  {captura.peso_kg != null
                    ? `${Math.floor(Number(captura.peso_kg))} kg`
                    : "-"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Ruler className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Largo / Contorno</p>
                <p className="font-semibold">
                  {captura.largo_cm ?? "-"} cm / {captura.contorno_cm ?? "-"} cm
                </p>
              </div>
            </div>
            {captura.liberado && (
              <div className="col-span-2 text-sm">
                <span className="inline-flex items-center rounded-md bg-success/15 text-success px-2 py-1 font-medium">
                  Liberado con éxito (+100 pts)
                </span>
              </div>
            )}
          </>
        )}
        {captura.tipo === "PESAJE" && !isSabalo && (
          <>
            <div className="flex items-center gap-2">
              <Weight className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Peso</p>
                <p className="font-semibold">{captura.peso_lb} lb</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Ruler className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Longitud</p>
                <p className="font-semibold">{captura.longitud_in}"</p>
              </div>
            </div>
          </>
        )}
        {captura.hora_captura && (
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Hora de captura</p>
              <p className="font-semibold">
                {new Date(captura.hora_captura).toLocaleString("es-MX", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </div>
        )}
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">Puntos calculados</p>
            <p className="font-semibold text-primary">{calcularPuntos(captura.peso_lb, captura.longitud_in)} pts</p>
          </div>
        </div>
      </div>

      {/* Botones de acción */}
      {isTorneoFinalizado(torneo) ? (
        <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
          <p className="text-sm text-destructive font-medium text-center">
            Torneo finalizado - No se pueden validar más capturas
          </p>
        </div>
      ) : (
        <div className="flex gap-2 pt-4">
          <Button
            className="flex-1"
            variant="default"
            onClick={() => handleOpenDialog("PUBLICADO")}
          >
            <Check className="h-4 w-4 mr-2" />
            Aprobar
          </Button>
          <Button
            className="flex-1"
            variant="destructive"
            onClick={() => handleOpenDialog("RECHAZADO")}
          >
            <X className="h-4 w-4 mr-2" />
            Rechazar
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {embedded ? (
        content
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-primary/10 to-secondary/10">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <CardTitle className="text-xl">{captura.especie}</CardTitle>
                <div className="flex gap-2 items-center">
                  <Badge variant="outline">{captura.tipo}</Badge>
                  {captura.tag && <Badge className="bg-success">TAG</Badge>}
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">ID: {captura.id.slice(0, 8)}</p>
                <p className="text-xs text-muted-foreground">{formatFecha(captura.created_at)}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            {content}
          </CardContent>
        </Card>
      )}

      {/* Dialog de revisión */}
      <Dialog open={dialogOpen} onOpenChange={handleCloseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action === "PUBLICADO" ? "Aprobar Captura" : "Rechazar Captura"}
            </DialogTitle>
            <DialogDescription>
              {action === "PUBLICADO" 
                ? "Confirma los puntos y publica la captura en el leaderboard."
                : "Indica el motivo del rechazo de esta captura."
              }
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {action === "PUBLICADO" ? (
                <>
                  {captura.tipo === "PESAJE" && (
                    <>
                      <FormField
                        control={form.control}
                        name="peso_lb"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Peso (libras) *</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="Ingresa el peso"
                                {...field}
                                value={field.value || ""}
                                onChange={(e) => {
                                  const newPeso = parseInt(e.target.value) || null;
                                  field.onChange(newPeso);
                                  // Recalcular puntos automáticamente
                                  const newPuntos = calcularPuntos(newPeso, form.getValues("longitud_in"));
                                  form.setValue("puntos", newPuntos);
                                }}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="longitud_in"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Longitud (pulgadas) *</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="Ingresa la longitud"
                                {...field}
                                value={field.value || ""}
                                onChange={(e) => {
                                  const newLongitud = parseInt(e.target.value) || null;
                                  field.onChange(newLongitud);
                                  // Recalcular puntos automáticamente
                                  const newPuntos = calcularPuntos(form.getValues("peso_lb"), newLongitud);
                                  form.setValue("puntos", newPuntos);
                                }}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </>
                  )}
                  <FormField
                    control={form.control}
                    name="puntos"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Puntos (calculados automáticamente, editable)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground mt-1">
                          {torneo?.modalidad === 'JUNIOR'
                            ? "Junior: puntos fijos por especie según tabla"
                            : captura.tipo === "LIBERACION" 
                              ? "Marlín Azul: 300pts | Marlín Blanco: 100pts | +20 por TAG"
                              : "1pt/lb + Bonus: ≥350lb=+800pts | <350lb y ≥99\"=+500pts | <99\"=-100pts"}
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="comentario_juez"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Comentario del juez (opcional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Si ajustaste peso, longitud o puntos respecto a lo reportado, explica brevemente el motivo (ej. 'Peso confirmado por video: 320 lb en lugar de 350')"
                            {...field}
                            value={field.value || ""}
                            maxLength={500}
                            rows={3}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              ) : (
                <FormField
                  control={form.control}
                  name="motivo_rechazo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Motivo del Rechazo *</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Explica por qué se rechaza esta captura (obligatorio)..."
                          {...field}
                          maxLength={500}
                          rows={4}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleCloseDialog} disabled={loading}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={loading} variant={action === "PUBLICADO" ? "default" : "destructive"}>
                  {action === "PUBLICADO" ? "Aprobar y Publicar" : "Rechazar"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Media gallery now handles its own fullscreen dialog */}
    </>
  );
}
