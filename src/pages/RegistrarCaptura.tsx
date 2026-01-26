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
import { Loader2, Fish, Upload, WifiOff, CloudOff, ShieldAlert } from "lucide-react";
import { useOffline } from "@/hooks/useOffline";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { Badge } from "@/components/ui/badge";

export default function RegistrarCaptura() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [torneoActivo, setTorneoActivo] = useState<any>(null);
  const [offlineCapturas, setOfflineCapturas] = useState<any[]>([]);
  const [hasRestrictedRole, setHasRestrictedRole] = useState(false);
  const [checkingRole, setCheckingRole] = useState(true);
  
  const { 
    isOnline, 
    pendingSync,
    saveOfflineCaptura, 
    cacheTorneoData, 
    getCachedTorneos,
    cacheUserEquipo,
    getCachedUserEquipo,
    getOfflineCapturas,
  } = useOffline();
  
  const [formData, setFormData] = useState({
    especie: "",
    peso_lb: "",
    tag: false,
    tipo: "PESAJE" as "PESAJE" | "LIBERACION",
    longitud_in: "",
  });
  const [mediaFile, setMediaFile] = useState<File | null>(null);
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
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Debes iniciar sesión para registrar capturas");
      navigate("/auth");
      return;
    }
    setUser(session.user);
    await checkRestrictedRoles(session.user.id);
    await fetchUserEquipo(session.user.id);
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
    if (!isOnline) {
      // Try to get from cache
      const cachedEquipoId = await getCachedUserEquipo(userId);
      if (cachedEquipoId) {
        setEquipoId(cachedEquipoId);
        return;
      }
      toast.error("Sin conexión. No se puede verificar tu equipo.");
      return;
    }

    // Primero obtener el torneo activo
    const { data: torneoData } = await supabase
      .from("torneos")
      .select("id")
      .eq("activo", true)
      .eq("finalizado", false)
      .limit(1)
      .single();

    if (!torneoData) {
      toast.error("No hay un torneo activo en este momento.");
      navigate("/inscripcion");
      return;
    }

    // Buscar participantes con inscripciones pagadas para el torneo ACTIVO
    const { data: participantes } = await supabase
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

    if (participantes && participantes.length > 0) {
      // Filtrar solo equipos con inscripciones PAGADAS del torneo ACTIVO
      const participantesConPago = participantes.filter(p => {
        const equipos = p.equipos as any;
        return equipos?.inscripciones?.some((i: any) => 
          i.estado_pago === "PAGADO" && i.torneo_id === torneoData.id
        );
      });

      if (participantesConPago.length > 0) {
        const equipoId = participantesConPago[0].equipo_id;
        setEquipoId(equipoId);
        // Cache for offline use
        await cacheUserEquipo(userId, equipoId);
        return;
      }
    }

    // Si no encuentra ninguna asociación con inscripción pagada para el torneo activo
    toast.error("No tienes un equipo inscrito en el torneo actual. Por favor completa tu inscripción.");
    navigate("/inscripcion");
  };

  const fetchTorneoActivo = async () => {
    if (!isOnline) {
      // Try to get from cache
      const cachedTorneos = await getCachedTorneos();
      const activeTorneo = cachedTorneos.find(t => t.activo && !t.finalizado && !t.cerrado_capturas);
      if (activeTorneo) {
        setTorneoActivo(activeTorneo);
        return;
      }
      // No cached data available
      return;
    }

    const { data } = await supabase
      .from("torneos")
      .select("*")
      .eq("activo", true)
      .eq("finalizado", false)
      .eq("cerrado_capturas", false)
      .order("created_at", { ascending: false })
      .limit(1);
    
    if (data && data.length > 0) {
      setTorneoActivo(data[0]);
      // Cache for offline use
      await cacheTorneoData(data[0]);
    } else {
      toast.error("No hay torneos aceptando capturas en este momento");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validar tipo de archivo (imagen o video)
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'];
      if (!validTypes.includes(file.type)) {
        toast.error("Por favor sube una imagen (JPG, PNG, WEBP) o video (MP4, MOV)");
        return;
      }
      // Validar tamaño (máximo 1GB)
      if (file.size > 1024 * 1024 * 1024) {
        toast.error("El archivo es muy grande. Máximo 1GB");
        return;
      }
      setMediaFile(file);
    }
  };

  const uploadMedia = async (): Promise<string | null> => {
    if (!mediaFile || !user) return null;

    setUploading(true);
    try {
      const fileExt = mediaFile.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError, data } = await supabase.storage
        .from('capturas')
        .upload(fileName, mediaFile);

      if (uploadError) throw uploadError;

      // Obtener URL pública
      const { data: { publicUrl } } = supabase.storage
        .from('capturas')
        .getPublicUrl(fileName);

      return publicUrl;
    } catch (error: any) {
      console.error("Error al subir archivo:", error);
      toast.error("Error al subir el archivo");
      return null;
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

    if (!mediaFile) {
      toast.error("Debes subir una foto o video de la captura para poder registrarla");
      return;
    }

    setLoading(true);
    
    try {
      // If offline, save locally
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
          mediaFile || undefined
        );

        toast.success("Captura guardada offline", {
          description: "Se sincronizará automáticamente cuando tengas conexión",
        });
        
        // Limpiar formulario
        setFormData({
          especie: "",
          peso_lb: "",
          tag: false,
          tipo: "PESAJE",
          longitud_in: "",
        });
        setMediaFile(null);
        await loadOfflineCapturas();
        return;
      }

      // Online flow
      let mediaUrl = null;
      if (mediaFile) {
        mediaUrl = await uploadMedia();
        if (!mediaUrl) {
          toast.error("Error al subir el archivo. Intenta de nuevo.");
          setLoading(false);
          return;
        }
      }

      const { data, error } = await supabase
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
          media_url: mediaUrl,
        })
        .select()
        .single();

      if (error) throw error;

      toast.success("¡Captura registrada exitosamente! Está pendiente de validación.");
      
      // Limpiar formulario
      setFormData({
        especie: "",
        peso_lb: "",
        tag: false,
        tipo: "PESAJE",
        longitud_in: "",
      });
      setMediaFile(null);
      
      // Opcional: redirigir al leaderboard
      setTimeout(() => navigate("/leaderboard"), 2000);
    } catch (error: any) {
      console.error("Error al registrar captura:", error);
      
      // If network error, save offline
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
          mediaFile || undefined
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

  if (!torneoActivo && isOnline) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Card>
            <CardHeader>
              <CardTitle>No hay torneos disponibles</CardTitle>
              <CardDescription>
                Actualmente no hay torneos aceptando nuevas capturas. El registro puede estar cerrado para revisión de jueces o el torneo puede estar finalizado.
              </CardDescription>
            </CardHeader>
          </Card>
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

                <div className="space-y-2">
                  <Label htmlFor="media">Foto o Video de la Captura</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="media"
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/quicktime"
                      onChange={handleFileChange}
                      className="cursor-pointer"
                    />
                    {mediaFile && (
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <Upload className="h-4 w-4" />
                        {mediaFile.name}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Formatos permitidos: JPG, PNG, WEBP, MP4, MOV (máx. 1GB)
                    {!isOnline && " - El archivo se subirá cuando tengas conexión"}
                  </p>
                </div>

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
                        {uploading ? "Subiendo archivo..." : "Registrando..."}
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
