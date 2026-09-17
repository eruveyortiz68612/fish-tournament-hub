import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Loader2, Fish, WifiOff, CloudOff, ShieldAlert } from "lucide-react";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { Badge } from "@/components/ui/badge";
import { MultiMediaUploader, MediaFile } from "@/components/captura/MultiMediaUploader";
import { ESPECIES_JUNIOR } from "@/lib/torneoConfig";
import { useAppBootstrap } from "@/context/AppBootstrapContext";
import { isStaleVersionError, forceReloadAndClearCaches } from "@/lib/appVersion";
import { isTestMode } from "@/lib/testMode";

export default function RegistrarCaptura() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [offlineCapturas, setOfflineCapturas] = useState<any[]>([]);
  const [loadingEquipo, setLoadingEquipo] = useState(true);
  const [participantesEquipo, setParticipantesEquipo] = useState<Array<{ id: string; nombre: string }>>([]);
  const [pagoPendiente, setPagoPendiente] = useState<"EN_REVISION" | "PENDIENTE_PAGO" | "RECHAZADO" | null>(null);

  const {
    user,
    isOnline,
    isStaff,
    torneoActivo,
    offline,
  } = useAppBootstrap();

  const {
    pendingSync,
    saveOfflineCaptura,
    cacheUserEquipo,
    getCachedUserEquipo,
    getOfflineCapturas,
  } = offline;
  
  const [formData, setFormData] = useState({
    especie: "",
    peso_lb: "",
    tag: false,
    tipo: "PESAJE" as "PESAJE" | "LIBERACION",
    longitud_in: "",
    participante_id: "" as string,
  });
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [uploading, setUploading] = useState(false);

  // Redirect if no user
  useEffect(() => {
    if (!user) {
      toast.error("Debes iniciar sesión para registrar capturas");
      navigate("/auth");
    }
  }, [user]);

  // Fetch equipo once user + torneo are ready
  useEffect(() => {
    if (user && torneoActivo) {
      fetchUserEquipo(user.id);
    } else if (user && !torneoActivo) {
      setLoadingEquipo(false);
    }
  }, [user, torneoActivo]);

  useEffect(() => {
    if (torneoActivo) {
      loadOfflineCapturas();
    }
  }, [torneoActivo, pendingSync]);

  const loadOfflineCapturas = async () => {
    if (torneoActivo) {
      const capturas = await getOfflineCapturas(torneoActivo.id);
      setOfflineCapturas(capturas.filter(c => !c.synced));
    }
  };

  const fetchUserEquipo = async (userId: string) => {
    setLoadingEquipo(true);

    const tryCache = async (): Promise<boolean> => {
      const cachedEquipoId = await getCachedUserEquipo(userId);
      if (cachedEquipoId) {
        setEquipoId(cachedEquipoId);
        return true;
      }
      return false;
    };

    if (!isOnline) {
      const loaded = await tryCache();
      if (!loaded) {
        toast.error("Sin conexión. No se puede verificar tu equipo.");
      }
      setLoadingEquipo(false);
      return;
    }

    try {
      const activeTorneoId = torneoActivo?.id;
      if (!activeTorneoId) {
        setLoadingEquipo(false);
        return;
      }

      const { data: participantes, error: partError } = await supabase
        .from("participantes")
        .select(`
          equipo_id,
          equipos (
            id,
            inscripciones (
              id,
              estado_pago,
              torneo_id
            )
          )
        `)
        .eq("user_id", userId);

      if (partError) throw partError;

      if (participantes && participantes.length > 0) {
        const participantesConPago = participantes.filter(p => {
          const equipos = p.equipos as any;
          return equipos?.inscripciones?.some((i: any) => 
            i.estado_pago === "PAGADO" && i.torneo_id === activeTorneoId
          );
        });

        if (participantesConPago.length > 0) {
          const eqId = participantesConPago[0].equipo_id;
          setEquipoId(eqId);
          await cacheUserEquipo(userId, eqId);

          // For JUNIOR tournaments, load all PAID participants of the team
          if ((torneoActivo as any)?.modalidad === 'JUNIOR') {
            const { data: teamParts } = await supabase
              .from("participantes")
              .select("id, nombre, estado_pago, es_responsable")
              .eq("equipo_id", eqId);
            const elegibles = (teamParts || []).filter((p: any) =>
              p.estado_pago === 'PAGADO' && p.es_responsable === false
            );
            setParticipantesEquipo(elegibles.map((p: any) => ({ id: p.id, nombre: p.nombre })));
            // Auto-asignar si solo hay uno
            if (elegibles.length === 1) {
              setFormData((prev) => ({ ...prev, participante_id: elegibles[0].id }));
            }
          }

          setLoadingEquipo(false);
          return;
        }
      }

      // No paid inscription found — try cache before redirecting
      const cached = await tryCache();
      if (!cached) {
        // ¿Tiene inscripción en el torneo vigente pero aún sin confirmar el pago?
        const estadoNoPagado = (participantes || []).reduce<string | null>((acc, p) => {
          if (acc) return acc;
          const equipos = p.equipos as any;
          const insc = equipos?.inscripciones?.find(
            (i: any) => i.torneo_id === activeTorneoId && i.estado_pago !== "PAGADO",
          );
          return insc ? (insc.estado_pago as string) : null;
        }, null);

        if (estadoNoPagado) {
          setPagoPendiente(estadoNoPagado as any);
          setLoadingEquipo(false);
          return;
        }

        toast.error("No tienes un equipo inscrito en el torneo actual.");
        navigate("/inscripcion");
      }
    } catch (error) {
      console.error("Error fetching user equipo:", error);
      const loaded = await tryCache();
      if (!loaded) {
        toast.error("Sin conexión. No se pudo verificar tu equipo.");
      }
    } finally {
      setLoadingEquipo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!equipoId || !torneoActivo) {
      toast.error("No se puede registrar la captura. Verifica tu equipo y el torneo activo.");
      return;
    }

    if (!formData.especie) {
      toast.error("Por favor completa todos los campos requeridos");
      return;
    }

    if (mediaFiles.length === 0) {
      toast.error("Debes subir al menos una foto o video de la captura para poder registrarla");
      return;
    }

    const isJunior = (torneoActivo as any)?.modalidad === 'JUNIOR';
    if (isJunior && participantesEquipo.length > 1 && !formData.participante_id) {
      toast.error("Selecciona quién pescó esta captura");
      return;
    }
    const participanteIdFinal = isJunior
      ? (formData.participante_id || (participantesEquipo[0]?.id ?? null))
      : null;

    setLoading(true);
    let insertedCapturaId: string | null = null;
    
    try {
      if (!isOnline) {
        await saveOfflineCaptura(
          {
            equipo_id: equipoId,
            torneo_id: torneoActivo.id,
            especie: formData.especie,
            tag: formData.tag,
            tipo: formData.tipo,
            estado: "REPORTADO",
            participante_id: participanteIdFinal,
          },
          mediaFiles.map(f => f.file)
        );

        toast.success("Captura guardada offline", {
          description: "Se sincronizará automáticamente cuando tengas conexión",
        });
        
        resetForm();
        await loadOfflineCapturas();
        return;
      }

      // STEP 1: Upload all files FIRST (with retries) before inserting the captura.
      // This prevents orphaned capturas with no media if uploads fail.
      const uploadWithRetry = async (
        path: string,
        file: File,
        maxAttempts = 3
      ): Promise<{ success: boolean; error?: any }> => {
        let lastError: any = null;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          try {
            const { error } = await supabase.storage
              .from('capturas')
              .upload(path, file, { cacheControl: '3600', upsert: false });
            if (!error) return { success: true };
            lastError = error;
            console.warn(`Upload attempt ${attempt}/${maxAttempts} failed for ${file.name}:`, error.message);
          } catch (err) {
            lastError = err;
            console.warn(`Upload attempt ${attempt}/${maxAttempts} threw for ${file.name}:`, err);
          }
          if (attempt < maxAttempts) {
            await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt - 1)));
          }
        }
        return { success: false, error: lastError };
      };

      const uploadResults: Array<{
        mediaFile: MediaFile;
        fileName: string;
        success: boolean;
      }> = [];

      const baseTs = Date.now();
      for (let i = 0; i < mediaFiles.length; i++) {
        const mediaFile = mediaFiles[i];
        const fileExt = (mediaFile.file.name.split('.').pop() || 'bin').toLowerCase();
        const fileName = `${user.id}/${baseTs}_${i}.${fileExt}`;
        const result = await uploadWithRetry(fileName, mediaFile.file);
        uploadResults.push({
          mediaFile,
          fileName,
          success: result.success,
        });
      }

      const successfulUploads = uploadResults.filter(r => r.success);
      const failedUploads = uploadResults.filter(r => !r.success);

      // If ALL uploads failed → don't create captura, let user retry
      if (successfulUploads.length === 0) {
        toast.error("No se pudo subir ningún archivo", {
          description: "Verifica tu conexión e intenta de nuevo. La captura no fue registrada.",
          duration: 8000,
        });
        return;
      }

      // Hora de captura: fecha del archivo si existe; si no, reloj del dispositivo.
      const horaCaptura = successfulUploads
        .map(r => r.mediaFile.originalDate)
        .filter((d): d is Date => !!d)
        .sort((a, b) => a.getTime() - b.getTime())[0] ?? new Date();

      // STEP 2: Now insert the captura, since at least one file uploaded
      const { data: captura, error: capturaError } = await supabase
        .from("capturas")
        .insert({
          equipo_id: equipoId,
          torneo_id: torneoActivo.id,
          especie: formData.especie,
          peso_lb: null,
          tag: formData.tag,
          tipo: formData.tipo,
          longitud_in: null,
          estado: "REPORTADO",
          media_url: null,
          participante_id: participanteIdFinal,
          hora_captura: horaCaptura.toISOString(),
        } as any)
        .select()
        .single();


      if (capturaError) {
        // Roll back uploaded files so we don't leave orphans in storage
        await Promise.all(
          successfulUploads.map(r =>
            supabase.storage.from('capturas').remove([r.fileName]).catch(() => null)
          )
        );
        throw capturaError;
      }
      insertedCapturaId = captura.id;

      // STEP 3: Insert captura_media rows for the successful uploads.
      // The DB trigger will sync `capturas.media_url` automatically.
      for (const r of successfulUploads) {
        const { error: insertError } = await supabase
          .from('captura_media')
          .insert({
            captura_id: captura.id,
            media_url: r.fileName,
            media_type: r.mediaFile.type,
            original_filename: r.mediaFile.file.name,
            file_size_bytes: r.mediaFile.file.size,
            original_date: r.mediaFile.originalDate?.toISOString() || null,
          });
        if (insertError) {
          console.error("Error inserting media record:", insertError);
        }
      }

      if (failedUploads.length > 0) {
        toast.warning(
          `${successfulUploads.length} de ${mediaFiles.length} archivos subidos`,
          {
            description: `Captura registrada. ${failedUploads.length} archivo(s) no se pudieron subir: ${failedUploads.map(f => f.mediaFile.file.name).join(', ')}`,
            duration: 10000,
          }
        );
      } else {
        toast.success("¡Captura registrada exitosamente! Está pendiente de validación.");
      }
      
      resetForm();
      setTimeout(() => navigate("/leaderboard"), 2000);
    } catch (error: any) {
      console.error("Error al registrar captura:", error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch') || error.message?.includes('Failed to fetch')) {
        // Check if the captura was already inserted on the server before the network error
        // The `captura` variable from line 204 will have a value if the insert succeeded
        // but a subsequent operation (media upload) failed with a network error
        const capturaAlreadyInserted = !!insertedCapturaId;
        
        if (capturaAlreadyInserted) {
          // Captura exists on server — only queue media files, not the captura itself
          console.log("Captura already on server with ID:", insertedCapturaId, "— skipping offline save, only media pending");
          toast.warning("Captura registrada, pero algunos archivos quedan pendientes de subir", {
            description: "Se sincronizarán automáticamente cuando tengas conexión",
          });
        } else {
          // Captura was NOT inserted — save everything offline
          await saveOfflineCaptura(
            {
              equipo_id: equipoId,
              torneo_id: torneoActivo.id,
              especie: formData.especie,
              tag: formData.tag,
              tipo: formData.tipo,
              estado: "REPORTADO",
              participante_id: participanteIdFinal,
            },
            mediaFiles.map(f => f.file)
          );
          toast.success("Captura guardada offline debido a error de red");
        }
        await loadOfflineCapturas();
      } else if (isStaleVersionError(error)) {
        toast.error("Estás usando una versión antigua de la app", {
          description: "Recarga para obtener la versión más reciente y vuelve a intentar.",
          duration: 15000,
          action: {
            label: "Recargar ahora",
            onClick: () => forceReloadAndClearCaches(),
          },
        });
      } else {
        toast.error(error.message || "Error al registrar la captura");
      }
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      especie: "",
      peso_lb: "",
      tag: false,
      tipo: "PESAJE",
      longitud_in: "",
      participante_id: participantesEquipo.length === 1 ? participantesEquipo[0].id : "",
    });
    mediaFiles.forEach(f => URL.revokeObjectURL(f.preview));
    setMediaFiles([]);
  };

  // Staff restriction (se permite en modo prueba para ensayar el flujo)
  if (isStaff && !isTestMode()) {
    return (
      <Layout>
        <div className="container py-12">
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <ShieldAlert className="h-16 w-16 text-red-500 mx-auto mb-4" />
                <CardTitle className="text-2xl">No puedes registrar capturas</CardTitle>
                <CardDescription className="text-base">
                  Los usuarios con roles de staff (Admin, Juez, Finanzas o Marketing) no pueden inscribir equipos ni registrar capturas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" className="w-full" onClick={() => navigate("/")}>
                  Volver al Inicio
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  if (!torneoActivo) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Card>
            <CardHeader>
              <CardTitle>No hay torneos disponibles</CardTitle>
              <CardDescription>
                {isOnline 
                  ? "Actualmente no hay torneos aceptando nuevas capturas."
                  : "No se pudo cargar la información del torneo. Intenta de nuevo cuando tengas conexión."
                }
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </Layout>
    );
  }

  if (loadingEquipo) {
    return (
      <Layout>
        <div className="container py-12 flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
            <p className="text-muted-foreground">Verificando equipo...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (pagoPendiente) {
    return (
      <Layout>
        <div className="container py-12">
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">
                  {pagoPendiente === "RECHAZADO"
                    ? "Tu pago fue rechazado"
                    : "Tu pago está en revisión"}
                </CardTitle>
                <CardDescription className="text-base">
                  {pagoPendiente === "EN_REVISION" &&
                    "Ya recibimos tu comprobante. En cuanto finanzas lo valide podrás registrar capturas."}
                  {pagoPendiente === "PENDIENTE_PAGO" &&
                    "Tu inscripción está registrada pero el pago aún no se completa. Termínalo para poder registrar capturas."}
                  {pagoPendiente === "RECHAZADO" &&
                    "Comunícate con la organización para regularizar tu inscripción."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full" onClick={() => navigate("/mi-equipo")}>
                  Ver Mi Equipo
                </Button>
                <Button variant="outline" className="w-full" onClick={() => navigate("/leaderboard")}>
                  Ver Leaderboard
                </Button>
                <Button variant="ghost" className="w-full" onClick={() => navigate("/")}>
                  Volver al Inicio
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-4">
          {(!isOnline || pendingSync > 0) && (
            <OfflineIndicator variant="full" />
          )}

          {offlineCapturas.length > 0 && (
            <Card className="border-warning">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <CloudOff className="h-4 w-4" />
                  Capturas pendientes de sincronizar
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {offlineCapturas.map((captura) => (
                    <div key={captura.id} className="flex items-center justify-between p-2 bg-muted rounded">
                      <span className="text-sm">{captura.especie}</span>
                      <Badge variant="secondary">{captura.tipo}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Fish className="h-6 w-6 text-primary" />
                  <CardTitle>Registrar Captura</CardTitle>
                </div>
                {!isOnline && (
                  <Badge variant="destructive" className="flex items-center gap-1">
                    <WifiOff className="h-3 w-3" />
                    Offline
                  </Badge>
                )}
              </div>
              <CardDescription>
                {torneoActivo ? (
                  <>Registra tu captura para el torneo: {torneoActivo.nombre}</>
                ) : (
                  <>Trabajando en modo offline</>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {(() => {
                  const isJunior = (torneoActivo as any)?.modalidad === 'JUNIOR';
                  
                  if (isJunior) {
                    return (
                      <>
                        {participantesEquipo.length > 1 && (
                          <div className="space-y-2">
                            <Label htmlFor="participante">¿Quién pescó? *</Label>
                            <Select
                              value={formData.participante_id}
                              onValueChange={(value) => setFormData({ ...formData, participante_id: value })}
                            >
                              <SelectTrigger id="participante">
                                <SelectValue placeholder="Selecciona el participante" />
                              </SelectTrigger>
                              <SelectContent>
                                {participantesEquipo.map((p) => (
                                  <SelectItem key={p.id} value={p.id}>
                                    {p.nombre}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                        {participantesEquipo.length === 1 && (
                          <div className="p-3 bg-muted rounded-lg">
                            <p className="text-sm">
                              Capturador: <strong>{participantesEquipo[0].nombre}</strong>
                            </p>
                          </div>
                        )}
                        <div className="space-y-2">
                          <Label htmlFor="especie">Especie *</Label>
                          <Select
                            value={formData.especie}
                            onValueChange={(value) => setFormData({ ...formData, especie: value, tipo: "LIBERACION" })}
                          >
                            <SelectTrigger id="especie">
                              <SelectValue placeholder="Selecciona la especie" />
                            </SelectTrigger>
                            <SelectContent>
                              {ESPECIES_JUNIOR.map((e) => (
                                <SelectItem key={e.especie} value={e.especie}>
                                  {e.especie} ({e.puntos} pts)
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="p-3 bg-muted rounded-lg">
                          <p className="text-sm text-muted-foreground">
                            Torneo Junior: todas las capturas son de liberación (Catch & Release).
                          </p>
                        </div>
                      </>
                    );
                  }

                  return (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="tipo">Tipo de Captura *</Label>
                        <Select
                          value={formData.tipo}
                          onValueChange={(value: "PESAJE" | "LIBERACION") =>
                            setFormData({
                              ...formData,
                              tipo: value,
                              especie: "",
                              tag: value === "LIBERACION" ? formData.tag : false,
                            })
                          }
                        >
                          <SelectTrigger id="tipo">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="PESAJE">Pesaje</SelectItem>
                            <SelectItem value="LIBERACION">Liberación</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="especie">Especie *</Label>
                        <Select
                          value={formData.especie}
                          onValueChange={(v) => setFormData({ ...formData, especie: v })}
                        >
                          <SelectTrigger id="especie">
                            <SelectValue placeholder="Selecciona la especie" />
                          </SelectTrigger>
                          <SelectContent>
                            {formData.tipo === "LIBERACION" ? (
                              <>
                                <SelectItem value="Marlín Azul">Marlín Azul (300 pts)</SelectItem>
                                <SelectItem value="Pez Vela">Pez Vela (100 pts)</SelectItem>
                              </>
                            ) : (
                              <>
                                <SelectItem value="Marlín Azul">
                                  Marlín Azul — concurso principal (báscula, mínimo 99")
                                </SelectItem>
                                <SelectItem value="Atún Aleta Amarilla">
                                  Atún Aleta Amarilla — especies varias
                                </SelectItem>
                                <SelectItem value="Dorado">Dorado — especies varias</SelectItem>
                                <SelectItem value="Wahoo">Wahoo — especies varias</SelectItem>
                              </>
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="p-3 bg-muted rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          {formData.tipo === "PESAJE"
                            ? "El peso (kg) y la longitud serán registrados por los jueces durante la validación en báscula. Marlín Azul requiere talla mínima de 99''."
                            : "Para liberaciones (C&R): Marlín Azul 300 pts · Pez Vela 100 pts · TAG +10 pts."}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="tag"
                            checked={formData.tag}
                            disabled={formData.tipo === "PESAJE"}
                            onCheckedChange={(checked) =>
                              setFormData({ ...formData, tag: checked as boolean })
                            }
                          />
                          <Label
                            htmlFor="tag"
                            className={formData.tipo === "PESAJE" ? "text-muted-foreground" : "cursor-pointer"}
                          >
                            ¿Tiene TAG?
                          </Label>
                        </div>
                        {formData.tipo === "PESAJE" && (
                          <p className="text-xs text-muted-foreground pl-6">
                            El TAG solo aplica a liberaciones (C&R).
                          </p>
                        )}
                      </div>
                    </>
                  );
                })()}

                <MultiMediaUploader
                  files={mediaFiles}
                  onFilesChange={setMediaFiles}
                  maxFiles={10}
                  disabled={loading || uploading}
                />

                {!isOnline && mediaFiles.length > 0 && (
                  <p className="text-xs text-amber-600">
                    Nota: En modo offline los archivos se guardarán localmente y se subirán al sincronizar.
                  </p>
                )}

                <div className="flex gap-4 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate("/leaderboard")}
                    className="flex-1"
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={loading || uploading} className="flex-1">
                    {loading || uploading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {uploading ? "Subiendo archivos..." : "Registrando..."}
                      </>
                    ) : !isOnline ? (
                      <>
                        <CloudOff className="mr-2 h-4 w-4" />
                        Guardar Offline
                      </>
                    ) : (
                      "Registrar Captura"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
