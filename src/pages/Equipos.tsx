import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Calendar, Phone, FileCheck, Image, CreditCard, Receipt, DollarSign, Trophy } from "lucide-react";
import { toast } from "sonner";
import { SignedImage } from "@/components/SignedImage";

const Equipos = () => {
  const [equipos, setEquipos] = useState<any[]>([]);
  const [inscripciones, setInscripciones] = useState<any[]>([]);
  const [torneos, setTorneos] = useState<any[]>([]);
  const [selectedTorneoId, setSelectedTorneoId] = useState<string>("todos");
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<{ url: string; bucket: string; title: string } | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      const allowedRoles = ["ADMIN", "FINANZAS", "JUEZ"];
      const userHasAccess = roles?.some(r => allowedRoles.includes(r.role));

      if (!userHasAccess) {
        navigate("/");
        return;
      }

      await fetchTorneos();
      fetchEquipos("todos");
    } catch (error) {
      console.error("Error verificando acceso:", error);
      navigate("/");
    }
  };

  const handleTorneoChange = (value: string) => {
    setSelectedTorneoId(value);
    fetchEquipos(value);
  };

  const fetchTorneos = async () => {
    try {
      const { data, error } = await supabase
        .from("torneos")
        .select("id, nombre, activo, finalizado")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      setTorneos(data || []);
    } catch (error: any) {
      console.error("Error al cargar torneos:", error);
      toast.error("Error al cargar torneos");
    }
  };

  const fetchEquipos = async (torneoId?: string) => {
    try {
      setLoading(true);
      
      // Fetch inscripciones primero (con o sin filtro de torneo)
      let inscripcionesQuery = supabase
        .from("inscripciones")
        .select(`
          *,
          torneos(nombre),
          inscripcion_pollas(*, pollas(*))
        `);
      
      if (torneoId && torneoId !== "todos") {
        inscripcionesQuery = inscripcionesQuery.eq("torneo_id", torneoId);
      }
      
      const { data: inscripcionesData, error: inscripcionesError } = await inscripcionesQuery;
      if (inscripcionesError) throw inscripcionesError;

      // Obtener los IDs de equipos de las inscripciones filtradas
      const equipoIds = inscripcionesData?.map(i => i.equipo_id) || [];
      
      // Si hay filtro de torneo y no hay equipos, no hacer query
      if (torneoId && torneoId !== "todos" && equipoIds.length === 0) {
        setEquipos([]);
        setInscripciones([]);
        setLoading(false);
        return;
      }

      // Fetch equipos con participantes
      let equiposQuery = supabase
        .from("equipos")
        .select(`
          *,
          participantes(*)
        `)
        .order("created_at", { ascending: false });
      
      // Si hay filtro de torneo, filtrar por equipos con inscripción en ese torneo
      if (torneoId && torneoId !== "todos" && equipoIds.length > 0) {
        equiposQuery = equiposQuery.in("id", equipoIds);
      }

      const { data: equiposData, error: equiposError } = await equiposQuery;
      if (equiposError) throw equiposError;

      setEquipos(equiposData || []);
      setInscripciones(inscripcionesData || []);
    } catch (error: any) {
      console.error("Error al cargar equipos:", error);
      toast.error("Error al cargar equipos");
    } finally {
      setLoading(false);
    }
  };

  const getEquipoInscripcion = (equipoId: string) => {
    return inscripciones.find(i => i.equipo_id === equipoId);
  };

  if (loading) {
    return (
      <Layout>
        <div className="container py-12 text-center">
          <p className="text-muted-foreground">Cargando equipos...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4">Equipos Registrados</h1>
          
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <p className="text-muted-foreground">
              Selecciona un torneo para ver los equipos inscritos
            </p>
            
            <div className="w-full sm:w-auto sm:min-w-[300px]">
              <Select value={selectedTorneoId} onValueChange={handleTorneoChange}>
                <SelectTrigger className="w-full">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4" />
                    <SelectValue placeholder="Selecciona un torneo" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los Torneos</SelectItem>
                  {torneos.map((torneo) => (
                    <SelectItem key={torneo.id} value={torneo.id}>
                      <div className="flex items-center gap-2">
                        <span>{torneo.nombre}</span>
                        {torneo.finalizado && (
                          <Badge variant="secondary" className="text-xs">Finalizado</Badge>
                        )}
                        {!torneo.finalizado && torneo.activo && (
                          <Badge variant="default" className="text-xs">Activo</Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {equipos.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Users className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-xl font-semibold mb-2">No hay equipos registrados</h3>
              <p className="text-muted-foreground">
                Los equipos aparecerán aquí cuando se registren
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6">
            {equipos.map((equipo) => {
              const inscripcion = getEquipoInscripcion(equipo.id);
              return (
                <Card key={equipo.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-2xl mb-2">{equipo.nombre}</CardTitle>
                        <div className="flex gap-2 flex-wrap">
                          <Badge variant={equipo.estado === "activo" ? "default" : "secondary"}>
                            {equipo.estado}
                          </Badge>
                          {inscripcion && (
                            <Badge variant={inscripcion.estado_pago === "pagado" ? "default" : "outline"}>
                              {inscripcion.estado_pago === "pagado" ? "Pagado" : "Pendiente de pago"}
                            </Badge>
                          )}
                        </div>
                      </div>
                      {inscripcion && (
                        <div className="text-right text-sm text-muted-foreground">
                          <p className="font-semibold">{inscripcion.torneos?.nombre}</p>
                        </div>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {/* Info del equipo */}
                      <div className="grid md:grid-cols-3 gap-4">
                        <div className="flex items-start space-x-3">
                          <Users className="h-5 w-5 text-muted-foreground mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">Capitán</p>
                            <p className="text-sm text-muted-foreground">{equipo.capitan}</p>
                          </div>
                        </div>
                        <div className="flex items-start space-x-3">
                          <Phone className="h-5 w-5 text-muted-foreground mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">Contacto</p>
                            <p className="text-sm text-muted-foreground">{equipo.contacto}</p>
                          </div>
                        </div>
                        <div className="flex items-start space-x-3">
                          <FileCheck className="h-5 w-5 text-muted-foreground mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">Permiso</p>
                            <p className="text-sm text-muted-foreground">{equipo.permiso_num}</p>
                            <p className="text-xs text-muted-foreground">
                              Vigencia: {new Date(equipo.permiso_vigencia).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Foto del permiso */}
                      {equipo.permiso_foto_url && (
                        <div>
                          <h4 className="text-sm font-semibold mb-3 flex items-center">
                            <Image className="h-4 w-4 mr-2" />
                            Foto del Permiso de Pesca
                          </h4>
                          <div 
                            className="relative w-full max-w-sm cursor-pointer rounded-lg overflow-hidden border hover:opacity-80 transition-opacity"
                            onClick={() => setSelectedImage({ 
                              url: equipo.permiso_foto_url, 
                              bucket: 'permisos', 
                              title: 'Permiso de Pesca' 
                            })}
                          >
                            <SignedImage
                              path={equipo.permiso_foto_url}
                              bucket="permisos"
                              alt="Permiso de pesca"
                              className="w-full h-auto"
                            />
                          </div>
                          <p className="text-xs text-muted-foreground mt-2">
                            Haz clic en la imagen para verla en tamaño completo
                          </p>
                        </div>
                      )}

                      {/* Información de inscripción */}
                      {inscripcion && (
                        <>
                          <Separator />
                          <div>
                            <h4 className="text-sm font-semibold mb-3 flex items-center">
                              <Receipt className="h-4 w-4 mr-2" />
                              Información de Inscripción
                            </h4>
                            <div className="grid md:grid-cols-3 gap-4">
                              <div className="flex items-start space-x-3">
                                <DollarSign className="h-5 w-5 text-muted-foreground mt-0.5" />
                                <div>
                                  <p className="text-sm font-medium">Total</p>
                                  <p className="text-sm text-muted-foreground">${(inscripcion.total / 100).toLocaleString()}</p>
                                </div>
                              </div>
                              <div className="flex items-start space-x-3">
                                <CreditCard className="h-5 w-5 text-muted-foreground mt-0.5" />
                                <div>
                                  <p className="text-sm font-medium">Método de Pago</p>
                                  <p className="text-sm text-muted-foreground">{inscripcion.metodo_pago}</p>
                                </div>
                              </div>
                              {inscripcion.referencia && (
                                <div className="flex items-start space-x-3">
                                  <FileCheck className="h-5 w-5 text-muted-foreground mt-0.5" />
                                  <div>
                                    <p className="text-sm font-medium">Referencia</p>
                                    <p className="text-sm text-muted-foreground">{inscripcion.referencia}</p>
                                  </div>
                                </div>
                              )}
                              <div className="flex items-start space-x-3">
                                <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                                <div>
                                  <p className="text-sm font-medium">Fecha de Inscripción</p>
                                  <p className="text-sm text-muted-foreground">
                                    {new Date(inscripcion.created_at).toLocaleDateString('es-ES', {
                                      year: 'numeric',
                                      month: 'long',
                                      day: 'numeric'
                                    })}
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Pollas seleccionadas */}
                            {inscripcion.inscripcion_pollas && inscripcion.inscripcion_pollas.length > 0 && (
                              <div className="mt-4">
                                <p className="text-sm font-medium mb-2">Pollas Seleccionadas:</p>
                                <div className="flex gap-2 flex-wrap">
                                  {inscripcion.inscripcion_pollas.map((ip: any) => (
                                    <Badge key={ip.id} variant="secondary">
                                      {ip.pollas?.nombre} - ${(ip.aporte / 100).toLocaleString()}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Ficha de pago */}
                            {inscripcion.ficha_url && (
                              <div className="mt-4">
                                <p className="text-sm font-medium mb-2">Ficha de Pago:</p>
                                <div 
                                  className="relative w-full max-w-sm cursor-pointer rounded-lg overflow-hidden border hover:opacity-80 transition-opacity"
                                  onClick={() => setSelectedImage({ 
                                    url: inscripcion.ficha_url, 
                                    bucket: 'comprobantes', 
                                    title: 'Ficha de Pago' 
                                  })}
                                >
                                  <SignedImage
                                    path={inscripcion.ficha_url}
                                    bucket="comprobantes"
                                    alt="Ficha de pago"
                                    className="w-full h-auto"
                                  />
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">
                                  Haz clic en la imagen para verla en tamaño completo
                                </p>
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      {/* Participantes */}
                      {equipo.participantes && equipo.participantes.length > 0 && (
                        <div>
                          <h4 className="text-sm font-semibold mb-3 flex items-center">
                            <Users className="h-4 w-4 mr-2" />
                            Participantes ({equipo.participantes.length})
                          </h4>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Nombre</TableHead>
                                <TableHead>Rol</TableHead>
                                <TableHead>Reglamento</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {equipo.participantes.map((participante: any) => (
                                <TableRow key={participante.id}>
                                  <TableCell className="font-medium">{participante.nombre}</TableCell>
                                  <TableCell>{participante.rol_en_equipo}</TableCell>
                                  <TableCell>
                                    {participante.acepta_reglamento ? (
                                      <Badge variant="default" className="text-xs">Aceptado</Badge>
                                    ) : (
                                      <Badge variant="outline" className="text-xs">Pendiente</Badge>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}

                      <div className="flex items-center text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3 mr-1" />
                        Registrado el {new Date(equipo.created_at).toLocaleDateString('es-ES', { 
                          year: 'numeric', 
                          month: 'long', 
                          day: 'numeric' 
                        })}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Dialog para ver la imagen en tamaño completo */}
        <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>{selectedImage?.title || 'Imagen'}</DialogTitle>
              <DialogDescription>Vista ampliada de la imagen</DialogDescription>
            </DialogHeader>
            {selectedImage && (
              <SignedImage
                path={selectedImage.url}
                bucket={selectedImage.bucket}
                alt={selectedImage.title}
                className="w-full h-auto rounded-lg"
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default Equipos;
