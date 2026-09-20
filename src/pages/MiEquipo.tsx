import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, Shield, Phone, Calendar, FileText, Trophy, ArrowLeft, ImageIcon, TrendingUp, Loader2, Download, QrCode, WifiOff, UserPlus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import { MejorarPollasModal } from "@/components/equipo/MejorarPollasModal";
import { TeamLogoUploader } from "@/components/equipo/TeamLogoUploader";
import { AgregarParticipanteModal } from "@/components/equipo/AgregarParticipanteModal";
import { AgregarParticipanteSimpleDialog } from "@/components/equipo/AgregarParticipanteSimpleDialog";
import { EditarEquipoDialog } from "@/components/equipo/EditarEquipoDialog";
import { EditarParticipanteDialog } from "@/components/equipo/EditarParticipanteDialog";
import { CapturasSinVideo } from "@/components/equipo/CapturasSinVideo";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAppBootstrap } from "@/context/AppBootstrapContext";
import { isStaleVersionError, forceReloadAndClearCaches } from "@/lib/appVersion";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface Equipo {
  id: string;
  nombre: string;
  capitan: string;
  contacto: string;
  email?: string | null;
  embarcacion?: string | null;
  permiso_num: string;
  permiso_vigencia: string;
  permiso_foto_url: string | null;
  logo_url: string | null;
  estado: string;
}

interface Participante {
  id: string;
  nombre: string;
  rol_en_equipo: string;
  es_responsable?: boolean;
  estado_pago?: string;
  agregado_post_inscripcion?: boolean;
  user_id?: string | null;
  telefono?: string | null;
  email?: string | null;
}

interface Inscripcion {
  id: string;
  total: number;
  estado_pago: string;
  metodo_pago: string;
  created_at: string;
  torneo: {
    id: string;
    nombre: string;
    fechas: string;
    sede: string;
    finalizado: boolean;
    cerrado_capturas?: boolean;
    modalidad: string;
    costo_inscripcion?: number;
    fecha_inicio?: string | null;
  };
}

interface InscripcionPolla {
  id: string;
  polla_id: string;
  aporte: number;
  estado: string;
  pollas: {
    nombre: string;
  };
}

const MiEquipo = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [equipo, setEquipo] = useState<Equipo | null>(null);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [inscripcion, setInscripcion] = useState<Inscripcion | null>(null);
  const [inscripcionPollas, setInscripcionPollas] = useState<InscripcionPolla[]>([]);
  const [showPermisoDialog, setShowPermisoDialog] = useState(false);
  const [showMejorarModal, setShowMejorarModal] = useState(false);
  const [showAgregarModal, setShowAgregarModal] = useState(false);
  const [showAgregarSimple, setShowAgregarSimple] = useState(false);
  const [showEditarEquipo, setShowEditarEquipo] = useState(false);
  const [participanteEditando, setParticipanteEditando] = useState<Participante | null>(null);
  const [participanteAEliminar, setParticipanteAEliminar] = useState<Participante | null>(null);
  const [isResponsable, setIsResponsable] = useState(false);
  const [torneoFinalizado, setTorneoFinalizado] = useState(false);
  const [usingCachedData, setUsingCachedData] = useState(false);
  
  const { offline } = useAppBootstrap();
  const { isOnline, cacheEquipoData, getCachedEquipoData, getCachedSession } = offline;

  useEffect(() => {
    fetchMiEquipo();
  }, []);

  // Handle upgrade cancellation only (success is handled by UpgradeSuccess page)
  useEffect(() => {
    const upgradeStatus = searchParams.get("upgrade");

    if (upgradeStatus === "cancelled") {
      toast.info("Pago cancelado");
      // Clear URL params
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);


  const fetchMiEquipo = async () => {
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        // Try offline session
        if (!isOnline) {
          await loadCachedEquipo();
          return;
        }
        navigate("/auth");
        return;
      }

      // Find participante record for this user with PAGADO inscription
      const { data: participantes } = await supabase
        .from("participantes")
        .select(`
          equipo_id,
          created_at,
          equipos (
            id,
            inscripciones (
              id,
              estado_pago
            )
          )
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!participantes || participantes.length === 0) {
        toast.error("No tienes un equipo registrado");
        navigate("/");
        return;
      }

      // Filter to only equipos with PAGADO inscriptions
      const participantesConPago = participantes.filter(p => {
        const equipos = p.equipos as any;
        return equipos?.inscripciones?.some((i: any) => i.estado_pago === "PAGADO");
      });

      if (participantesConPago.length === 0) {
        toast.error("No tienes inscripciones pagadas");
        navigate("/");
        return;
      }

      // Get the most recent equipo with paid inscription
      const participante = participantesConPago[0];

      // Get equipo data
      const { data: equipoData } = await supabase
        .from("equipos")
        .select("*")
        .eq("id", participante.equipo_id)
        .single();

      setEquipo(equipoData);

      // Get all participantes (with payment + responsable info)
      const { data: participantesData } = await supabase
        .from("participantes")
        .select("id, nombre, rol_en_equipo, es_responsable, estado_pago, agregado_post_inscripcion, user_id, telefono, email")
        .eq("equipo_id", participante.equipo_id)
        .order("created_at", { ascending: true });

      const partsList = (participantesData || []) as Participante[];
      setParticipantes(partsList);
      // Detectar si el usuario actual es responsable
      // (defensivo: cubre flujo nuevo con es_responsable=true Y legacy con rol "Adulto Responsable")
      const responsable = partsList.find(p =>
        p.user_id === user.id && (
          p.es_responsable === true ||
          p.rol_en_equipo?.toLowerCase().includes('responsable') ||
          p.rol_en_equipo?.toLowerCase().includes('adulto')
        )
      );
      setIsResponsable(!!responsable);

      // Get inscripcion data (la principal, la primera del equipo)
      const { data: inscripcionData } = await supabase
        .from("inscripciones")
        .select(`
          id,
          total,
          estado_pago,
          metodo_pago,
          created_at,
          torneos (
            id,
            nombre,
            fechas,
            sede,
            finalizado,
            cerrado_capturas,
            modalidad,
            costo_inscripcion,
            fecha_inicio
          )
        `)
        .eq("equipo_id", participante.equipo_id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (inscripcionData) {
        const torneo = inscripcionData.torneos as any;
        if (torneo?.finalizado) {
          setTorneoFinalizado(true);
          toast.info("El torneo ha finalizado. Inscríbete al nuevo torneo.");
          navigate("/inscripcion");
          return;
        }
        setInscripcion({
          ...inscripcionData,
          torneo: torneo
        });

        // Fetch inscripcion_pollas
        const { data: pollasData } = await supabase
          .from("inscripcion_pollas")
          .select(`
            id,
            polla_id,
            aporte,
            estado,
            pollas (
              nombre
            )
          `)
          .eq("inscripcion_id", inscripcionData.id);

        setInscripcionPollas((pollasData as any) || []);
      }

      // Cache equipo data for offline use
      await cacheEquipoData(user.id, {
        equipo: equipoData,
        participantes: participantesData || [],
        inscripcion: inscripcion,
        inscripcionPollas: inscripcionPollas,
      });

    } catch (error) {
      console.error("Error fetching equipo:", error);
      // Try offline fallback
      if (!isOnline) {
        await loadCachedEquipo();
      } else if (isStaleVersionError(error)) {
        toast.error("Estás usando una versión antigua de la app", {
          description: "Recarga para obtener la versión más reciente.",
          duration: 15000,
          action: {
            label: "Recargar ahora",
            onClick: () => forceReloadAndClearCaches(),
          },
        });
      } else {
        toast.error("Error al cargar la información del equipo");
      }
    } finally {
      setLoading(false);
    }
  };

  const loadCachedEquipo = async () => {
    try {
      const cachedSession = await getCachedSession();
      const userId = cachedSession?.userId;
      if (!userId) {
        setLoading(false);
        return;
      }
      
      const cached = await getCachedEquipoData(userId);
      if (cached) {
        setEquipo(cached.equipo);
        setParticipantes(cached.participantes || []);
        setInscripcion(cached.inscripcion);
        setInscripcionPollas(cached.inscripcionPollas || []);
        setUsingCachedData(true);
      }
    } catch (e) {
      console.error('Error loading cached equipo:', e);
    } finally {
      setLoading(false);
    }
  };

  // El equipo puede editarse mientras el torneo no haya iniciado
  const torneoIniciado = (() => {
    const t = inscripcion?.torneo;
    if (!t) return false;
    if (t.finalizado || t.cerrado_capturas) return true;
    if (!t.fecha_inicio) return false;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const inicio = new Date(`${t.fecha_inicio}T00:00:00`);
    return inicio <= hoy;
  })();
  const puedeEditar = !!inscripcion && !torneoIniciado && isOnline && !usingCachedData;

  const handleEliminarParticipante = async () => {
    if (!participanteAEliminar) return;
    try {
      const { error } = await supabase
        .from("participantes")
        .delete()
        .eq("id", participanteAEliminar.id);
      if (error) throw error;
      toast.success("Participante eliminado");
      setParticipanteAEliminar(null);
      fetchMiEquipo();
    } catch (e: any) {
      console.error("Error eliminando participante:", e);
      toast.error("No se pudo eliminar al participante");
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="container py-8">
          <div className="flex flex-col items-center justify-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-center text-muted-foreground">
              Cargando información del equipo...
            </p>
          </div>
        </div>
      </Layout>
    );
  }

  if (!equipo) {
    return (
      <Layout>
        <div className="container py-8">
          <p className="text-center text-muted-foreground">No se encontró información del equipo</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {usingCachedData && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2">
          <div className="container flex items-center gap-2 text-sm text-amber-700">
            <WifiOff className="h-4 w-4 flex-shrink-0" />
            <span>Mostrando datos guardados localmente.</span>
          </div>
        </div>
      )}
      <div className="container py-8 max-w-4xl">
        <Button
          variant="ghost"
          onClick={() => navigate("/")}
          className="mb-6"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver
        </Button>

        <div className="space-y-6">
          <CapturasSinVideo equipoId={equipo.id} autoOpenId={searchParams.get("reenviar")} />

          {/* Equipo Info with Logo */}
          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center gap-6">
                {/* Team Logo Section */}
                <TeamLogoUploader
                  equipoId={equipo.id}
                  currentLogoUrl={equipo.logo_url}
                  teamName={equipo.nombre}
                  onLogoUpdated={(newUrl) => setEquipo({ ...equipo, logo_url: newUrl })}
                />
                
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <CardTitle className="text-2xl flex items-center gap-2">
                      <Shield className="h-6 w-6 text-primary" />
                      {equipo.nombre}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      {puedeEditar && (
                        <Button size="sm" variant="outline" onClick={() => setShowEditarEquipo(true)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </Button>
                      )}
                      <Badge variant={equipo.estado === "activo" ? "default" : "secondary"}>
                        {equipo.estado}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-muted-foreground">
                    {puedeEditar
                      ? "Puedes actualizar los datos de tu equipo hasta el día antes de que inicie el torneo."
                      : "Los datos del equipo ya no pueden modificarse porque el torneo inició."}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Capitán</p>
                  <p className="font-medium">{equipo.capitan}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1 flex items-center gap-1">
                    <Phone className="h-4 w-4" />
                    Contacto
                  </p>
                  <p className="font-medium">{equipo.contacto}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1 flex items-center gap-1">
                    <FileText className="h-4 w-4" />
                    Matrícula de la Lancha
                  </p>
                  <p className="font-medium">{equipo.permiso_num || "No registrada"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1 flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    Vigencia del Permiso
                  </p>
                  <p className="font-medium">{new Date(equipo.permiso_vigencia).toLocaleDateString('es-MX')}</p>
                </div>
              </div>
              
              {/* Foto del Permiso */}
              {equipo.permiso_foto_url && (
                <div className="mt-4">
                  <Separator className="mb-4" />
                  <div>
                    <p className="text-sm text-muted-foreground mb-2 flex items-center gap-1">
                      <ImageIcon className="h-4 w-4" />
                      Foto del Permiso
                    </p>
                    <div 
                      className="border-2 border-dashed rounded-lg p-2 cursor-pointer hover:border-primary transition-colors"
                      onClick={() => setShowPermisoDialog(true)}
                    >
                      <img 
                        src={equipo.permiso_foto_url} 
                        alt="Permiso de pesca" 
                        className="max-h-48 mx-auto object-contain rounded"
                      />
                      <p className="text-xs text-center text-muted-foreground mt-2">
                        Click para ver en tamaño completo
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Dialog para ver foto en tamaño completo */}
          <Dialog open={showPermisoDialog} onOpenChange={setShowPermisoDialog}>
            <DialogContent className="max-w-4xl">
              <DialogHeader>
                <DialogTitle>Permiso de Pesca</DialogTitle>
              </DialogHeader>
              {equipo?.permiso_foto_url && (
                <div className="w-full">
                  <img 
                    src={equipo.permiso_foto_url} 
                    alt="Permiso de pesca completo" 
                    className="w-full h-auto object-contain"
                  />
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* Participantes */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    Participantes ({participantes.length})
                  </CardTitle>
                  {inscripcion?.torneo.modalidad === 'JUNIOR' && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {participantes.filter(p => p.estado_pago === 'PAGADO').length} activos · {participantes.filter(p => p.estado_pago !== 'PAGADO').length} pendientes
                    </p>
                  )}
                </div>
                {inscripcion?.torneo.modalidad === 'JUNIOR' &&
                  isResponsable &&
                  !inscripcion?.torneo.cerrado_capturas &&
                  !inscripcion?.torneo.finalizado && (
                    <Button size="sm" onClick={() => setShowAgregarModal(true)}>
                      <UserPlus className="mr-2 h-4 w-4" />
                      Agregar participante
                    </Button>
                  )}
                {inscripcion?.torneo.modalidad === 'MARLIN' && puedeEditar && (
                  <div className="flex flex-col items-end gap-1">
                    <Button
                      size="sm"
                      onClick={() => setShowAgregarSimple(true)}
                      disabled={participantes.length >= 6}
                    >
                      <UserPlus className="mr-2 h-4 w-4" />
                      Agregar participante
                    </Button>
                    {participantes.length >= 6 && (
                      <span className="text-xs text-muted-foreground">Máximo 6 participantes</span>
                    )}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {participantes.map((participante, index) => {
                  const estado = participante.estado_pago || 'PAGADO';
                  const isJunior = inscripcion?.torneo.modalidad === 'JUNIOR';
                  return (
                    <div key={participante.id}>
                      <div className="flex items-center justify-between py-2 gap-3">
                        <div className="min-w-0">
                          <p className="font-medium flex items-center gap-2 flex-wrap">
                            {participante.nombre}
                            {participante.es_responsable && (
                              <Badge variant="outline" className="text-xs">Responsable</Badge>
                            )}
                          </p>
                          <p className="text-sm text-muted-foreground">{participante.rol_en_equipo}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isJunior && (
                            <Badge
                              variant={estado === 'PAGADO' ? 'default' : estado === 'RECHAZADO' ? 'destructive' : 'secondary'}
                            >
                              {estado === 'PAGADO' ? 'Pagado' : estado === 'EN_REVISION' ? 'En revisión' : estado === 'RECHAZADO' ? 'Rechazado' : 'Pendiente'}
                            </Badge>
                          )}
                          {puedeEditar && (
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Editar a ${participante.nombre}`}
                              onClick={() => setParticipanteEditando(participante)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {puedeEditar && !participante.es_responsable && (
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Quitar a ${participante.nombre}`}
                              onClick={() => setParticipanteAEliminar(participante)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </div>
                      {index < participantes.length - 1 && <Separator />}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Pollas del equipo - ocultar para torneos JUNIOR */}
          {inscripcion && inscripcion.torneo.modalidad !== 'JUNIOR' && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    Pollas Inscritas
                  </CardTitle>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setShowMejorarModal(true)}
                  >
                    <TrendingUp className="mr-2 h-4 w-4" />
                    Agregar Pollas
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {inscripcionPollas.length > 0 ? (
                  <div className="space-y-3">
                    {inscripcionPollas.map((ip, index) => (
                      <div key={ip.id}>
                        <div className="flex items-center justify-between py-2">
                          <div>
                            <p className="font-medium">{ip.pollas?.nombre || "Polla"}</p>
                            <p className="text-sm text-muted-foreground">
                              ${(ip.aporte / 100).toLocaleString('es-MX')} MXN
                            </p>
                          </div>
                          <Badge 
                            variant={ip.estado === "pendiente_revision" ? "secondary" : "default"}
                            className={ip.estado === "pendiente_revision" ? "bg-amber-100 text-amber-800 border-amber-300" : ""}
                          >
                            {ip.estado === "pendiente_revision" ? "Por Confirmar" : "Pagada"}
                          </Badge>
                        </div>
                        {index < inscripcionPollas.length - 1 && <Separator />}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <p className="text-muted-foreground mb-3">No tienes pollas inscritas</p>
                    <Button 
                      variant="default" 
                      size="sm"
                      onClick={() => setShowMejorarModal(true)}
                    >
                      <TrendingUp className="mr-2 h-4 w-4" />
                      Inscribirse a Pollas
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Inscripción Info */}
          {inscripcion && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-primary" />
                  Información de Inscripción
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Torneo</p>
                    <p className="font-medium">{inscripcion.torneo.nombre}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Fechas</p>
                    <p className="font-medium">{inscripcion.torneo.fechas}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Sede</p>
                    <p className="font-medium">{inscripcion.torneo.sede}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Total Pagado</p>
                     <p className="font-medium text-primary">${(inscripcion.total / 100).toLocaleString('es-MX')} MXN</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Estado de Pago</p>
                    <Badge variant={inscripcion.estado_pago === "PAGADO" ? "default" : "secondary"}>
                      {inscripcion.estado_pago}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Método de Pago</p>
                    <p className="font-medium">{inscripcion.metodo_pago}</p>
                  </div>
                </div>
                <Separator />
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Fecha de Inscripción</p>
                  <p className="font-medium">{new Date(inscripcion.created_at).toLocaleDateString('es-MX', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recibo de Inscripción - QR y descarga */}
          {inscripcion && inscripcion.estado_pago === 'PAGADO' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <QrCode className="h-5 w-5 text-primary" />
                  Recibo de Inscripción
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-4">
                <p className="text-sm text-muted-foreground text-center">
                  Escanea el código QR o descarga tu recibo en PDF
                </p>
                <div className="bg-background border rounded-lg p-4">
                  <QRCodeSVG
                    value={`${SUPABASE_URL}/functions/v1/generar-recibo-pdf?id=${inscripcion.id}`}
                    size={180}
                    level="M"
                  />
                </div>
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      const res = await fetch(
                        `${SUPABASE_URL}/functions/v1/generar-recibo-pdf?id=${inscripcion.id}`
                      );
                      if (!res.ok) throw new Error("Error al generar recibo");
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `recibo-${equipo?.nombre || "inscripcion"}.pdf`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch {
                      toast.error("No se pudo descargar el recibo");
                    }
                  }}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Descargar Recibo PDF
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Modal para mejorar/agregar pollas */}
        {inscripcion && inscripcion.torneo.modalidad !== 'JUNIOR' && (
          <MejorarPollasModal
            open={showMejorarModal}
            onOpenChange={setShowMejorarModal}
            inscripcionId={inscripcion.id}
            pollasActuales={inscripcionPollas.map(ip => ({
              id: ip.id,
              polla_id: ip.polla_id,
              aporte: ip.aporte,
              estado: ip.estado,
            }))}
            onSuccess={() => {
              setShowMejorarModal(false);
              fetchMiEquipo();
            }}
          />
        )}

        {/* Modal: agregar participante (solo JUNIOR + responsable) */}
        {inscripcion && inscripcion.torneo.modalidad === 'JUNIOR' && isResponsable && (
          <AgregarParticipanteModal
            open={showAgregarModal}
            onOpenChange={setShowAgregarModal}
            equipoId={equipo.id}
            torneoId={inscripcion.torneo.id}
            costoInscripcion={inscripcion.torneo.costo_inscripcion || 0}
            onSuccess={() => {
              setShowAgregarModal(false);
              fetchMiEquipo();
            }}
          />
        )}

        {/* Agregar participante sin costo (solo MARLIN, antes del inicio) */}
        {inscripcion && inscripcion.torneo.modalidad === 'MARLIN' && (
          <AgregarParticipanteSimpleDialog
            open={showAgregarSimple}
            onOpenChange={setShowAgregarSimple}
            equipoId={equipo.id}
            inscripcionId={inscripcion.id}
            onSuccess={fetchMiEquipo}
          />
        )}

        {/* Editar datos del equipo */}
        <EditarEquipoDialog
          open={showEditarEquipo}
          onOpenChange={setShowEditarEquipo}
          equipo={equipo}
          onSuccess={fetchMiEquipo}
        />

        {/* Editar participante */}
        <EditarParticipanteDialog
          open={!!participanteEditando}
          onOpenChange={(o) => { if (!o) setParticipanteEditando(null); }}
          participante={participanteEditando}
          onSuccess={fetchMiEquipo}
        />

        {/* Confirmar eliminación de participante */}
        <AlertDialog
          open={!!participanteAEliminar}
          onOpenChange={(o) => { if (!o) setParticipanteAEliminar(null); }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Quitar a {participanteAEliminar?.nombre}?</AlertDialogTitle>
              <AlertDialogDescription>
                Se eliminará del equipo. Esta acción no reembolsa pagos ya realizados;
                para cualquier ajuste de cobro contacta al comité.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleEliminarParticipante}>Quitar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
};

export default MiEquipo;
