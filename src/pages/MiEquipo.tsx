import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, Shield, Phone, Calendar, FileText, Trophy, ArrowLeft, ImageIcon } from "lucide-react";
import { toast } from "sonner";

interface Equipo {
  id: string;
  nombre: string;
  capitan: string;
  contacto: string;
  permiso_num: string;
  permiso_vigencia: string;
  permiso_foto_url: string | null;
  estado: string;
}

interface Participante {
  id: string;
  nombre: string;
  rol_en_equipo: string;
}

interface Inscripcion {
  id: string;
  total: number;
  estado_pago: string;
  metodo_pago: string;
  created_at: string;
  torneo: {
    nombre: string;
    fechas: string;
    sede: string;
    finalizado: boolean;
  };
}

const MiEquipo = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [equipo, setEquipo] = useState<Equipo | null>(null);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [inscripcion, setInscripcion] = useState<Inscripcion | null>(null);
  const [showPermisoDialog, setShowPermisoDialog] = useState(false);
  const [torneoFinalizado, setTorneoFinalizado] = useState(false);

  useEffect(() => {
    fetchMiEquipo();
  }, []);

  const fetchMiEquipo = async () => {
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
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

      // Get all participantes
      const { data: participantesData } = await supabase
        .from("participantes")
        .select("id, nombre, rol_en_equipo")
        .eq("equipo_id", participante.equipo_id);

      setParticipantes(participantesData || []);

      // Get inscripcion data
      const { data: inscripcionData } = await supabase
        .from("inscripciones")
        .select(`
          id,
          total,
          estado_pago,
          metodo_pago,
          created_at,
          torneos (
            nombre,
            fechas,
            sede,
            finalizado
          )
        `)
        .eq("equipo_id", participante.equipo_id)
        .single();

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
      }

    } catch (error) {
      console.error("Error fetching equipo:", error);
      toast.error("Error al cargar la información del equipo");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="container py-8">
          <p className="text-center text-muted-foreground">Cargando información del equipo...</p>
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
          {/* Equipo Info */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-2xl flex items-center gap-2">
                  <Shield className="h-6 w-6 text-primary" />
                  {equipo.nombre}
                </CardTitle>
                <Badge variant={equipo.estado === "activo" ? "default" : "secondary"}>
                  {equipo.estado}
                </Badge>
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
                    Permiso de Pesca
                  </p>
                  <p className="font-medium">{equipo.permiso_num}</p>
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
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Participantes ({participantes.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {participantes.map((participante, index) => (
                  <div key={participante.id}>
                    <div className="flex items-center justify-between py-2">
                      <div>
                        <p className="font-medium">{participante.nombre}</p>
                        <p className="text-sm text-muted-foreground">{participante.rol_en_equipo}</p>
                      </div>
                    </div>
                    {index < participantes.length - 1 && <Separator />}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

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
                     <p className="font-medium text-primary">${(inscripcion.total / 100).toLocaleString('es-MX')}</p>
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
        </div>
      </div>
    </Layout>
  );
};

export default MiEquipo;
