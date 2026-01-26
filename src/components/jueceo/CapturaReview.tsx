import { useState, useEffect } from "react";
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
import { Check, X, Eye, Fish, Calendar, Award, Ruler, Weight, Loader2 } from "lucide-react";
import { SignedImage } from "@/components/SignedImage";

const reviewSchema = z.object({
  estado: z.enum(["PUBLICADO", "RECHAZADO"]),
  motivo_rechazo: z.string().max(500, "Máximo 500 caracteres").optional().default(""),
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
  torneo: any;
  onSuccess: () => void;
}

const isTorneoFinalizado = (torneo: any) => torneo?.finalizado === true;

export function CapturaReview({ captura, equipo, torneo, onSuccess }: CapturaReviewProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [action, setAction] = useState<"PUBLICADO" | "RECHAZADO">("PUBLICADO");
  const [loading, setLoading] = useState(false);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [signedMediaUrl, setSignedMediaUrl] = useState<string | null>(null);
  const [loadingMedia, setLoadingMedia] = useState(false);

  // Load signed URL for private media
  useEffect(() => {
    const loadSignedUrl = async () => {
      if (!captura.media_url) return;
      
      setLoadingMedia(true);
      try {
        // Extract path from URL
        let filePath = captura.media_url;
        if (filePath.includes('/capturas/')) {
          const parts = filePath.split('/capturas/');
          filePath = parts[1] || filePath;
        }

        // Already a signed URL
        if (filePath.startsWith('http') && filePath.includes('token=')) {
          setSignedMediaUrl(filePath);
          setLoadingMedia(false);
          return;
        }

        const { data, error } = await supabase.storage
          .from('capturas')
          .createSignedUrl(filePath, 3600); // 1 hour expiry

        if (error) {
          console.error('Error creating signed URL:', error);
        } else {
          setSignedMediaUrl(data.signedUrl);
        }
      } catch (err) {
        console.error('Error generating signed URL:', err);
      } finally {
        setLoadingMedia(false);
      }
    };

    loadSignedUrl();
  }, [captura.media_url]);

  // Detectar si el medio es un video
  const isVideo = (url: string) => {
    const videoExtensions = ['.mp4', '.mov', '.avi', '.webm'];
    return videoExtensions.some(ext => url.toLowerCase().includes(ext));
  };

  // Calcular puntos según la tabla de reglas
  const calcularPuntos = (peso?: number | null, longitud?: number | null) => {
    // LIBERACIÓN
    if (captura.tipo === "LIBERACION") {
      let puntos = 0;
      
      // Puntos base por especie
      if (captura.especie.toLowerCase().includes("marlin azul") || captura.especie.toLowerCase() === "marlin azul") {
        puntos = 300;
      } else if (captura.especie.toLowerCase().includes("marlin blanco") || captura.especie.toLowerCase() === "marlin blanco") {
        puntos = 100;
      } else {
        // Otras especies de liberación
        puntos = 50;
      }
      
      // Bonus por TAG (+10 por ejemplar)
      if (captura.tag) {
        puntos += 10;
      }
      
      return puntos;
    }
    
    // PESAJE
    if (captura.tipo === "PESAJE") {
      const pesoLb = peso || 0;
      const longitudIn = longitud || 0;
      
      // Si mide menos de 99", penalización de -100 puntos
      if (longitudIn > 0 && longitudIn < 99) {
        return -100;
      }
      
      // Puntos base: 1 punto por libra
      let puntos = pesoLb;
      
      // Bonus según peso
      if (pesoLb >= 350) {
        // Más de 350lbs: bonus de 800pts
        puntos += 800;
      } else if (longitudIn >= 99 && pesoLb > 0 && pesoLb < 350) {
        // Más de 99" y menor a 350lbs: bonus de 500pts
        puntos += 500;
      }
      
      // Bonus por TAG (+10)
      if (captura.tag) {
        puntos += 10;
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

      // Si fue aprobada y publicada, agregar al leaderboard
      if (data.estado === "PUBLICADO") {
        const { error: leaderboardError } = await supabase
          .from("leaderboard_publicado")
          .insert({
            captura_id: captura.id,
          });
        
        if (leaderboardError) {
          console.error("Error al publicar en leaderboard:", leaderboardError);
        }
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

  return (
    <>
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

        <CardContent className="pt-6 space-y-4">
          {/* Imagen o Video con URL firmada */}
          {captura.media_url && (
            <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
              {loadingMedia ? (
                <div className="w-full h-full flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : signedMediaUrl ? (
                isVideo(captura.media_url) ? (
                  <video
                    src={signedMediaUrl}
                    className="w-full h-full object-cover cursor-pointer"
                    controls
                    onClick={() => setImageDialogOpen(true)}
                  />
                ) : (
                  <img
                    src={signedMediaUrl}
                    alt="Captura"
                    className="w-full h-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => setImageDialogOpen(true)}
                  />
                )
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                  <p>No se pudo cargar el medio</p>
                </div>
              )}
              {signedMediaUrl && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="absolute bottom-2 right-2"
                  onClick={() => setImageDialogOpen(true)}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  {isVideo(captura.media_url) ? "Ver video" : "Ver imagen"}
                </Button>
              )}
            </div>
          )}

          {/* Información del equipo */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Equipo</p>
              <p className="font-semibold">{equipo?.nombre}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Torneo</p>
              <p className="font-semibold">{torneo?.nombre}</p>
            </div>
          </div>

          {/* Detalles de la captura */}
          <div className="grid grid-cols-2 gap-4">
            {captura.tipo === "PESAJE" && (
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
        </CardContent>
      </Card>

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
                          {captura.tipo === "LIBERACION" 
                            ? "Marlín Azul: 300pts | Marlín Blanco: 100pts | +10 por TAG"
                            : "1pt/lb + Bonus: ≥350lb=+800pts | <350lb y ≥99\"=+500pts | <99\"=-100pts"}
                        </p>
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

      {/* Dialog de medio completo */}
      <Dialog open={imageDialogOpen} onOpenChange={setImageDialogOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {captura.media_url && isVideo(captura.media_url) ? "Video de la Captura" : "Imagen de la Captura"}
            </DialogTitle>
          </DialogHeader>
          {signedMediaUrl && (
            <div className="w-full">
              {isVideo(captura.media_url || '') ? (
                <video
                  src={signedMediaUrl}
                  controls
                  className="w-full h-auto rounded-lg"
                  autoPlay
                />
              ) : (
                <img
                  src={signedMediaUrl}
                  alt="Captura completa"
                  className="w-full h-auto rounded-lg"
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
