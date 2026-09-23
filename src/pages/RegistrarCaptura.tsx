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
import { isStaleVersionError, forceReloadAndClearCaches, isStaleClientBuild, withTimeout } from "@/lib/appVersion";
import { isTestMode } from "@/lib/testMode";
import { useUploadQueue } from "@/contexts/UploadQueueContext";
import StaleBuildCard from "@/components/StaleBuildCard";
import { useStaleBuild } from "@/lib/versionGate";
import { trackError } from "@/lib/telemetry";
import { isOfflineStorageAvailable } from "@/lib/offlineDB";

export default function RegistrarCaptura() {
  const buildViejo = useStaleBuild();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [offlineCapturas, setOfflineCapturas] = useState<any[]>([]);
  const [loadingEquipo, setLoadingEquipo] = useState(true);
  const [participantesEquipo, setParticipantesEquipo] = useState<Array<{ id: string; nombre: string }>>([]);
  const [pagoPendiente, setPagoPendiente] = useState<"EN_REVISION" | "PENDIENTE_PAGO" | "RECHAZADO" | null>(null);
  const [versionVieja, setVersionVieja] = useState(false);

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
  const { enqueueCaptura } = useUploadQueue();

  // Redirect if no user
  useEffect(() => {
    if (!user) {
      toast.error("Debes iniciar sesión para registrar capturas");
      navigate("/auth");
    }
  }, [user]);

  // Si el teléfono trae una copia vieja de la app, el registro se cuelga:
  // mejor pedir la actualización antes de que llenen el formulario.
  useEffect(() => {
    let cancelado = false;
    isStaleClientBuild().then((vieja) => {
      if (!cancelado && vieja) setVersionVieja(true);
    });
    return () => {
      cancelado = true;
    };
  }, []);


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

  const isMarlin = (torneoActivo as any)?.modalidad === "MARLIN";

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
      // Hora real de la captura: EXIF del primer archivo o reloj del teléfono.
      const horaCaptura =
        mediaFiles
          .map(f => f.originalDate)
          .filter((d): d is Date => !!d)
          .sort((a, b) => a.getTime() - b.getTime())[0] ?? new Date();

      // Si el usuario vuelve a registrar el mismo archivo porque su video no
      // apareció, recuperar la captura existente en lugar de duplicarla.
      if (isOnline) {
        try {
          const { data: existing } = await withTimeout(
            Promise.resolve(
            supabase
              .from("capturas")
              .select("id, media_url, captura_media(id)")
              .eq("equipo_id", equipoId)
              .eq("torneo_id", torneoActivo.id)
              .eq("especie", formData.especie)
              .eq("tipo", formData.tipo)
              .eq("hora_captura", horaCaptura.toISOString())
              .order("created_at", { ascending: true })
              .limit(1)
              .maybeSingle()
            ),
            15000,
            "timeout-duplicados",
          );

          const existingMedia = (existing as any)?.captura_media as Array<{ id: string }> | null | undefined;
          if (existing && !existing.media_url && (!existingMedia || existingMedia.length === 0)) {
            toast.info("Esta liberación ya está registrada", {
              description: "Te llevamos a reenviar el video sin crear otra captura.",
            });
            navigate(`/mi-equipo?reenviar=${existing.id}`);
            return;
          }
        } catch (dupErr) {
          // Con señal mala esta consulta puede no responder: seguimos con el
          // registro en vez de dejar el botón girando.
          console.warn("No se pudo verificar duplicados, se continúa:", dupErr);
        }
      }

      // Siempre se guarda primero en el teléfono y luego se envía:
      // con o sin señal, la captura nunca se pierde.
      await withTimeout(
        Promise.resolve(
          enqueueCaptura(
            user.id,
            {
              equipo_id: equipoId,
              torneo_id: torneoActivo.id,
              especie: formData.especie,
              tag: formData.tag,
              tipo: formData.tipo,
              participante_id: participanteIdFinal,
              hora_captura: horaCaptura.toISOString(),
            },
            mediaFiles.map(f => ({
              file: f.file,
              type: f.type,
              originalDate: f.originalDate,
            }))
          )
        ),
        15000,
        "timeout-registro",
      );

      if (!isOnline) {
        toast.success("Captura guardada en tu teléfono", {
          description: "Se enviará sola en cuanto haya señal, aunque cierres la app.",
          duration: 6000,
        });
      }

      resetForm();
      setTimeout(() => navigate("/leaderboard"), 1200);
    } catch (error: any) {
      console.error("Error al registrar captura:", error);
      trackError(
        "captura_registro_fallo",
        error,
        {
          especie: formData.especie,
          tipo: formData.tipo,
          archivos: mediaFiles.length,
          conexion_online: isOnline,
        },
        "captura",
      );

      
      if (error?.message === "timeout-registro") {
        toast.error("No se pudo guardar la captura", {
          description: "La app tardó demasiado. Intenta de nuevo o actualiza la app.",
          duration: 15000,
          action: {
            label: "Actualizar app",
            onClick: () => forceReloadAndClearCaches(),
          },
        });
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

  if (versionVieja || buildViejo) {
    return (
      <Layout>
        <StaleBuildCard
          description="Si registras tu captura con esta versión, el video puede quedarse cargando sin enviarse. Actualiza ahora: solo toma unos segundos y no pierdes nada."
          secondaryLabel="Ver Mi Equipo"
          onSecondary={() => navigate("/mi-equipo")}
        />
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-4">
          {!isOfflineStorageAvailable() && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
              Tu navegador no permite guardar capturas sin señal. Puedes registrar con señal normalmente;
              para usar el modo sin señal abre la app en Safari normal (no privado) o desactiva el Modo Aislamiento.
            </div>
          )}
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
                    Sin señal: tu captura y sus archivos quedan guardados en el teléfono y se
                    envían solos en cuanto haya internet, aunque cierres la app.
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
                        Guardar y enviar al recuperar señal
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
