import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Loader2, Fish, WifiOff, CloudOff, ShieldAlert } from "lucide-react";
import { useOffline } from "@/hooks/useOffline";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { Badge } from "@/components/ui/badge";
import { MultiMediaUploader, MediaFile } from "@/components/captura/MultiMediaUploader";
import { ESPECIES_JUNIOR } from "@/lib/torneoConfig";

export default function RegistrarCaptura() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [torneoActivo, setTorneoActivo] = useState<any>(null);
  const [offlineCapturas, setOfflineCapturas] = useState<any[]>([]);
  const [hasRestrictedRole, setHasRestrictedRole] = useState(false);
  const [checkingRole, setCheckingRole] = useState(true);
  const [loadingTorneo, setLoadingTorneo] = useState(true);
  
  const { 
    isOnline, 
    pendingSync,
    saveOfflineCaptura, 
    cacheTorneoData, 
    getCachedTorneos,
    cacheUserEquipo,
    getCachedUserEquipo,
    getOfflineCapturas,
    getCachedSession,
  } = useOffline();
  
  const [formData, setFormData] = useState({
    especie: "",
    peso_lb: "",
    tag: false,
    tipo: "PESAJE" as "PESAJE" | "LIBERACION",
    longitud_in: "",
  });
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    checkAuth();
    fetchTorneoActivo();
  }, [isOnline]);

  useEffect(() => {
    if (torneoActivo) {
      loadOfflineCapturas();
    }
  }, [torneoActivo]);

  const loadOfflineCapturas = async () => {
    if (torneoActivo) {
      const capturas = await getOfflineCapturas(torneoActivo.id);
      setOfflineCapturas(capturas.filter(c => !c.synced));
    }
  };

  const checkAuth = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setUser(session.user);
        await checkRestrictedRoles(session.user.id);
        await fetchUserEquipo(session.user.id);
        return;
      }
    } catch (e) {
      console.error('Error getting session:', e);
    }
    
    // Fallback: use cached session (offline or session fetch failed)
    try {
      const cachedSession = await getCachedSession();
      if (cachedSession) {
        setUser({ id: cachedSession.userId, email: cachedSession.email });
        setCheckingRole(false);
        await fetchUserEquipo(cachedSession.userId);
        return;
      }
    } catch (e) {
      console.error('Error loading cached session:', e);
    }
    
    toast.error("Debes iniciar sesión para registrar capturas");
    navigate("/auth");
  };

  const checkRestrictedRoles = async (userId: string) => {
    const restrictedRoles: Array<"ADMIN" | "JUEZ" | "FINANZAS" | "MARKETING"> = ["ADMIN", "JUEZ", "FINANZAS", "MARKETING"];
    
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .in("role", restrictedRoles);

    if (data && data.length > 0) {
      setHasRestrictedRole(true);
    }
    setCheckingRole(false);
  };

  const fetchUserEquipo = async (userId: string) => {
    // Try cached data first as fallback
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
      return;
    }

    try {
      // Use torneoActivo if already loaded instead of a separate query
      const torneoId = torneoActivo?.id;
      let activeTorneoId = torneoId;

      if (!activeTorneoId) {
        const { data: torneoData, error: torneoError } = await supabase
          .from("torneos")
          .select("id")
          .eq("activo", true)
          .eq("finalizado", false)
          .limit(1)
          .single();

        if (torneoError) throw torneoError;
        if (!torneoData) return; // No torneo — loadingTorneo will handle UI
        activeTorneoId = torneoData.id;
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
          const equipoId = participantesConPago[0].equipo_id;
          setEquipoId(equipoId);
          await cacheUserEquipo(userId, equipoId);
          return;
        }
      }

      toast.error("No tienes un equipo inscrito en el torneo actual. Por favor completa tu inscripción.");
      navigate("/inscripcion");
    } catch (error) {
      console.error("Error fetching user equipo:", error);
      // Network error — try cache
      const loaded = await tryCache();
      if (!loaded) {
        toast.error("Sin conexión. No se pudo verificar tu equipo.");
      }
    }
  };

  const loadCachedTorneo = async (): Promise<boolean> => {
    try {
      const cachedTorneos = await getCachedTorneos();
      const activeTorneo = cachedTorneos.find(t => t.activo && !t.finalizado && !t.cerrado_capturas);
      if (activeTorneo) {
        setTorneoActivo(activeTorneo);
        return true;
      }
    } catch (e) {
      console.error('Error loading cached torneo:', e);
    }
    return false;
  };

  const fetchTorneoActivo = async () => {
    setLoadingTorneo(true);
    // Always try cache first if offline
    if (!isOnline) {
      await loadCachedTorneo();
      setLoadingTorneo(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("torneos")
        .select("*")
        .eq("activo", true)
        .eq("finalizado", false)
        .eq("cerrado_capturas", false)
        .order("created_at", { ascending: false })
        .limit(1);
      
      if (error) throw error;

      if (data && data.length > 0) {
        setTorneoActivo(data[0]);
        await cacheTorneoData(data[0]);
      }
    } catch (error) {
      console.error("Error fetching torneo activo:", error);
      await loadCachedTorneo();
    } finally {
      setLoadingTorneo(false);
    }
  };

  const uploadMedia = async (capturaId: string): Promise<boolean> => {
    if (mediaFiles.length === 0 || !user) return true;

    setUploading(true);
    try {
      for (const mediaFile of mediaFiles) {
        const fileExt = mediaFile.file.name.split('.').pop();
        const fileName = `${user.id}/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('capturas')
          .upload(fileName, mediaFile.file);

        if (uploadError) throw uploadError;

        // Insert into captura_media table
        const { error: insertError } = await supabase
          .from('captura_media')
          .insert({
            captura_id: capturaId,
            media_url: fileName,
            media_type: mediaFile.type,
            original_filename: mediaFile.file.name,
            file_size_bytes: mediaFile.file.size,
            original_date: mediaFile.originalDate?.toISOString() || null,
          });

        if (insertError) throw insertError;
      }

      // Also set the first media as the primary media_url in capturas table for backwards compatibility
      if (mediaFiles.length > 0) {
        const firstFile = mediaFiles[0];
        const fileExt = firstFile.file.name.split('.').pop();
        const primaryUrl = `${user.id}/${Date.now()}_primary.${fileExt}`;
        
        // Note: The files are already uploaded above, we just update the primary reference
        // Using the first uploaded file's path
        await supabase
          .from('capturas')
          .update({ media_url: `${user.id}/` }) // Will be set properly on insert
          .eq('id', capturaId);
      }

      return true;
    } catch (error: any) {
      console.error("Error al subir archivos:", error);
      toast.error("Error al subir los archivos");
      return false;
    } finally {
      setUploading(false);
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

    setLoading(true);
    
    try {
      // If offline, save locally (only first file for now)
      if (!isOnline) {
        await saveOfflineCaptura(
          {
            equipo_id: equipoId,
            torneo_id: torneoActivo.id,
            especie: formData.especie,
            tag: formData.tag,
            tipo: formData.tipo,
            estado: "REPORTADO",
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

      // Online flow - first create the captura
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
          media_url: null, // Will be updated after media upload
        })
        .select()
        .single();

      if (capturaError) throw capturaError;

      // Now upload all media files
      let allMediaUploaded = true;
      for (let i = 0; i < mediaFiles.length; i++) {
        const mediaFile = mediaFiles[i];
        const fileExt = mediaFile.file.name.split('.').pop();
        const fileName = `${user.id}/${Date.now()}_${i}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('capturas')
          .upload(fileName, mediaFile.file);

        if (uploadError) {
          console.error("Error uploading file:", uploadError);
          allMediaUploaded = false;
          continue;
        }

        // Insert into captura_media table
        const { error: insertError } = await supabase
          .from('captura_media')
          .insert({
            captura_id: captura.id,
            media_url: fileName,
            media_type: mediaFile.type,
            original_filename: mediaFile.file.name,
            file_size_bytes: mediaFile.file.size,
            original_date: mediaFile.originalDate?.toISOString() || null,
          });

        if (insertError) {
          console.error("Error inserting media record:", insertError);
        }

        // Set first file as primary media_url
        if (i === 0) {
          await supabase
            .from('capturas')
            .update({ media_url: fileName })
            .eq('id', captura.id);
        }
      }

      if (!allMediaUploaded) {
        toast.warning("Algunos archivos no se pudieron subir, pero la captura fue registrada.");
      } else {
        toast.success("¡Captura registrada exitosamente! Está pendiente de validación.");
      }
      
      resetForm();
      setTimeout(() => navigate("/leaderboard"), 2000);
    } catch (error: any) {
      console.error("Error al registrar captura:", error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        await saveOfflineCaptura(
          {
            equipo_id: equipoId,
            torneo_id: torneoActivo.id,
            especie: formData.especie,
            tag: formData.tag,
            tipo: formData.tipo,
            estado: "REPORTADO",
          },
          mediaFiles.map(f => f.file)
        );
        toast.success("Captura guardada offline debido a error de red");
        await loadOfflineCapturas();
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
    });
    // Clean up preview URLs
    mediaFiles.forEach(f => URL.revokeObjectURL(f.preview));
    setMediaFiles([]);
  };

  // Loading while checking role
  if (checkingRole) {
    return (
      <Layout>
        <div className="container py-12 flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
            <p className="text-muted-foreground">Verificando permisos...</p>
          </div>
        </div>
      </Layout>
    );
  }

  // Usuario con rol restringido (admin, juez, finanzas, marketing)
  if (hasRestrictedRole) {
    return (
      <Layout>
        <div className="container py-12">
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <ShieldAlert className="h-16 w-16 text-red-500 mx-auto mb-4" />
                <CardTitle className="text-2xl">
                  No puedes registrar capturas
                </CardTitle>
                <CardDescription className="text-base">
                  Los usuarios con roles de staff (Admin, Juez, Finanzas o Marketing) no pueden inscribir equipos ni registrar capturas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate("/")}
                >
                  Volver al Inicio
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  if (!torneoActivo && !loadingTorneo) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Card>
            <CardHeader>
              <CardTitle>No hay torneos disponibles</CardTitle>
              <CardDescription>
                {isOnline 
                  ? "Actualmente no hay torneos aceptando nuevas capturas. El registro puede estar cerrado para revisión de jueces o el torneo puede estar finalizado."
                  : "No se pudo cargar la información del torneo. Intenta de nuevo cuando tengas conexión a internet."
                }
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </Layout>
    );
  }

  if (loadingTorneo) {
    return (
      <Layout>
        <div className="container py-12 flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
            <p className="text-muted-foreground">Cargando torneo...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-4">
          {/* Offline Status Card */}
          {(!isOnline || pendingSync > 0) && (
            <OfflineIndicator variant="full" />
          )}

          {/* Pending Offline Capturas */}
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
                            Torneo Junior: todas las capturas son de liberación (Catch & Release). Los puntos se asignan automáticamente según la especie.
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
                            setFormData({ ...formData, tipo: value })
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
                        <Input
                          id="especie"
                          placeholder="Ej: Dorado, Marlin, Pez Vela"
                          value={formData.especie}
                          onChange={(e) =>
                            setFormData({ ...formData, especie: e.target.value })
                          }
                          required
                        />
                      </div>

                      <div className="p-3 bg-muted rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          {formData.tipo === "PESAJE" 
                            ? "El peso y la longitud serán registrados por los jueces durante la validación en báscula."
                            : "Para liberaciones, el peso y longitud no son requeridos."}
                        </p>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="tag"
                          checked={formData.tag}
                          onCheckedChange={(checked) =>
                            setFormData({ ...formData, tag: checked as boolean })
                          }
                        />
                        <Label htmlFor="tag" className="cursor-pointer">
                          ¿Tiene TAG?
                        </Label>
                      </div>
                    </>
                  );
                })()}

                {/* Multi Media Uploader */}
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
