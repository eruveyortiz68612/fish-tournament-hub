import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Shield, Trash2, Plus, Trophy, AlertTriangle, Loader2, Edit, DollarSign, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ResumenEjecutivo } from "@/components/admin/ResumenEjecutivo";
import { TestingPanel } from "@/components/admin/TestingPanel";
import { StripeReconcilePanel } from "@/components/admin/StripeReconcilePanel";
import { AppMonitorPanel } from "@/components/admin/AppMonitorPanel";
import { ReembolsosHistorial } from "@/components/admin/ReembolsosHistorial";
import { PreciosEscalonadosManager } from "@/components/admin/PreciosEscalonadosManager";
import { CreateStaffUserDialog } from "@/components/admin/CreateStaffUserDialog";
import { ParticipantesHistorial } from "@/components/admin/ParticipantesHistorial";
import { ComiteAprobacionPanel } from "@/components/admin/ComiteAprobacionPanel";
import { EditarTorneoDialog } from "@/components/admin/EditarTorneoDialog";
import { getModalidadLabel, getModalidadColor } from "@/lib/torneoConfig";

type AppRole = 'ADMIN' | 'JUEZ' | 'FINANZAS' | 'MARKETING' | 'OPERACIONES' | 'PUBLICO';

interface UserProfile {
  id: string;
  user_id: string;
  nombre: string;
  email: string;
  created_at: string;
}

interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
}

const Admin = () => {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [participantUserIds, setParticipantUserIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [newRoleUserId, setNewRoleUserId] = useState<string>("");
  const [newRole, setNewRole] = useState<AppRole>("JUEZ");
  const [torneos, setTorneos] = useState<any[]>([]);
  const [selectedTorneo, setSelectedTorneo] = useState<string | null>(null);
  const [alertDialogOpen, setAlertDialogOpen] = useState(false);
  const [cerrarCapturasDialogOpen, setCerrarCapturasDialogOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [pollas, setPollas] = useState<any[]>([]);
  const [creatingTorneo, setCreatingTorneo] = useState(false);
  const [editCostosDialogOpen, setEditCostosDialogOpen] = useState(false);
  const [editingTorneo, setEditingTorneo] = useState<any>(null);
  const [deleteUserDialogOpen, setDeleteUserDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [editedCostoInscripcion, setEditedCostoInscripcion] = useState<string>("0.00");
  const [editedPollas, setEditedPollas] = useState<any[]>([]);
  const [cierreDialogOpen, setCierreDialogOpen] = useState(false);
  const [cierreTorneo, setCierreTorneo] = useState<any>(null);
  const [cierreFecha, setCierreFecha] = useState("");
  const [cierreHora, setCierreHora] = useState("");
  const [savingCierre, setSavingCierre] = useState(false);
  const [savingCostos, setSavingCostos] = useState(false);
  const [createUserDialogOpen, setCreateUserDialogOpen] = useState(false);
  const [editTorneoDialogOpen, setEditTorneoDialogOpen] = useState(false);
  const [torneoToEdit, setTorneoToEdit] = useState<any | null>(null);
  const [newTorneo, setNewTorneo] = useState({
    nombre: "",
    sede: "",
    fechas: "",
    descripcion: "",
    costo_inscripcion: 2000,
    modalidad: "MARLIN" as "MARLIN" | "JUNIOR" | "SABALO",
    fecha_inicio_dia: "",
    fecha_inicio_mes: "",
    fecha_inicio_anio: "",
    fecha_fin_dia: "",
    fecha_fin_mes: "",
    fecha_fin_anio: ""
  });

  const availableRoles: AppRole[] = ['ADMIN', 'JUEZ', 'FINANZAS', 'MARKETING', 'OPERACIONES', 'PUBLICO'];

  useEffect(() => {
    checkAdminAccess();
  }, []);

  const checkAdminAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast.error("Debes iniciar sesión");
        navigate("/auth");
        return;
      }

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      const hasAdminRole = roles?.some(r => r.role === 'ADMIN');
      
      if (!hasAdminRole) {
        toast.error("No tienes permisos de administrador");
        navigate("/");
        return;
      }

      setIsAdmin(true);
      fetchData();
    } catch (error) {
      console.error("Error al verificar acceso:", error);
      navigate("/");
    }
  };

  const fetchData = async () => {
    try {
      const [profilesRes, rolesRes, torneosRes, pollasRes, participantesRes] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("*"),
        supabase.from("torneos").select("*").order("created_at", { ascending: false }),
        supabase.from("pollas").select("*").order("created_at", { ascending: true }),
        supabase
          .from("participantes")
          .select("user_id, inscripciones!inner(estado_pago)")
          .not("user_id", "is", null)
          .eq("inscripciones.estado_pago", "PAGADO")
      ]);

      if (profilesRes.error) throw profilesRes.error;
      if (rolesRes.error) throw rolesRes.error;
      if (torneosRes.error) throw torneosRes.error;
      if (pollasRes.error) throw pollasRes.error;

      setProfiles(profilesRes.data || []);
      setUserRoles(rolesRes.data || []);
      setTorneos(torneosRes.data || []);
      setPollas(pollasRes.data || []);
      const ids = new Set<string>();
      (participantesRes.data || []).forEach((p: any) => {
        if (p.user_id) ids.add(p.user_id);
      });
      setParticipantUserIds(ids);
    } catch (error: any) {
      console.error("Error al cargar datos:", error);
      toast.error("Error al cargar datos");
    } finally {
      setLoading(false);
    }
  };

  const getUserRoles = (userId: string): AppRole[] => {
    return userRoles
      .filter(ur => ur.user_id === userId)
      .map(ur => ur.role);
  };

  const addRole = async (userId: string, role: AppRole) => {
    try {
      const { error } = await supabase
        .from("user_roles")
        .insert({ user_id: userId, role });

      if (error) throw error;

      toast.success("Rol agregado exitosamente");
      fetchData();
    } catch (error: any) {
      console.error("Error al agregar rol:", error);
      toast.error(error.message || "Error al agregar rol");
    }
  };

  const removeRole = async (roleId: string) => {
    try {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("id", roleId);

      if (error) throw error;

      toast.success("Rol eliminado exitosamente");
      fetchData();
    } catch (error: any) {
      console.error("Error al eliminar rol:", error);
      toast.error("Error al eliminar rol");
    }
  };

  const handleDeleteUser = (profile: UserProfile) => {
    setUserToDelete(profile);
    setDeleteUserDialogOpen(true);
  };

  const deleteUser = async () => {
    if (!userToDelete) return;

    setDeletingUser(true);
    try {
      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { userId: userToDelete.user_id }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      toast.success("Usuario eliminado exitosamente");
      fetchData();
      setDeleteUserDialogOpen(false);
      setUserToDelete(null);
    } catch (error: any) {
      console.error("Error al eliminar usuario:", error);
      toast.error(error.message || "Error al eliminar el usuario");
    } finally {
      setDeletingUser(false);
    }
  };

  const getRoleBadgeVariant = (role: AppRole) => {
    switch (role) {
      case 'ADMIN': return 'default';
      case 'JUEZ': return 'secondary';
      default: return 'outline';
    }
  };

  const handleFinalizarTorneo = (torneoId: string) => {
    setSelectedTorneo(torneoId);
    setAlertDialogOpen(true);
  };

  const handleCerrarCapturas = (torneoId: string) => {
    setSelectedTorneo(torneoId);
    setCerrarCapturasDialogOpen(true);
  };

  const finalizarTorneo = async () => {
    if (!selectedTorneo) return;

    try {
      const { error } = await supabase
        .from("torneos")
        .update({ finalizado: true })
        .eq("id", selectedTorneo);

      if (error) throw error;

      toast.success("Torneo finalizado exitosamente");
      fetchData();
      setAlertDialogOpen(false);
      setSelectedTorneo(null);
    } catch (error: any) {
      console.error("Error al finalizar torneo:", error);
      toast.error("Error al finalizar el torneo");
    }
  };

  const toggleCerrarCapturas = async () => {
    if (!selectedTorneo) return;

    try {
      const torneo = torneos.find(t => t.id === selectedTorneo);
      if (!torneo) return;

      const { error } = await supabase
        .from("torneos")
        .update({ cerrado_capturas: !torneo.cerrado_capturas })
        .eq("id", selectedTorneo);

      if (error) throw error;

      toast.success(torneo.cerrado_capturas ? "Registro de capturas abierto" : "Registro de capturas cerrado");
      fetchData();
      setCerrarCapturasDialogOpen(false);
      setSelectedTorneo(null);
    } catch (error: any) {
      console.error("Error al cambiar estado de capturas:", error);
      toast.error("Error al cambiar el estado");
    }
  };

  const createStripePrice = async (productName: string, amount: number, description?: string): Promise<string | null> => {
    try {
      const { data, error } = await supabase.functions.invoke('create-stripe-price', {
        body: {
          productName,
          amount,
          description
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      return data.priceId;
    } catch (error) {
      console.error("Error al crear precio en Stripe:", error);
      throw error;
    }
  };

  const createTorneo = async () => {
    if (!newTorneo.nombre || !newTorneo.sede) {
      toast.error("Por favor completa todos los campos obligatorios");
      return;
    }

    // Validar y construir la cadena de fechas
    const fechaInicio = `${newTorneo.fecha_inicio_dia}/${newTorneo.fecha_inicio_mes}/${newTorneo.fecha_inicio_anio}`;
    const fechaFin = `${newTorneo.fecha_fin_dia}/${newTorneo.fecha_fin_mes}/${newTorneo.fecha_fin_anio}`;
    
    if (!newTorneo.fecha_inicio_dia || !newTorneo.fecha_inicio_mes || !newTorneo.fecha_inicio_anio ||
        !newTorneo.fecha_fin_dia || !newTorneo.fecha_fin_mes || !newTorneo.fecha_fin_anio) {
      toast.error("Por favor completa todas las fechas");
      return;
    }

    const fechasFormateadas = `${fechaInicio} - ${fechaFin}`;

    setCreatingTorneo(true);

    try {
      // 1. Crear precio de Stripe para el torneo
      toast.info("Creando precio en Stripe para el torneo...");
      // NOTA: costo_inscripcion se guarda en BD en centavos (integer), pero en UI se captura en MXN.
      const torneoAmountCents = Math.round((newTorneo.costo_inscripcion || 0) * 100);
      const torneoPriceId = await createStripePrice(
        `Inscripción - ${newTorneo.nombre}`,
        torneoAmountCents,
        `Inscripción al torneo ${newTorneo.nombre} en ${newTorneo.sede}`
      );

      if (!torneoPriceId) {
        throw new Error("No se pudo crear el precio del torneo en Stripe");
      }

      // 2. Crear precios de Stripe para las pollas que cambiaron
      toast.info("Actualizando precios de pollas en Stripe...");
      const pollaUpdatePromises = pollas.map(async (polla) => {
        // Skip pollas with no amount (can't create a $0 price in Stripe)
        if (!polla.monto || polla.monto <= 0) {
          return supabase
            .from("pollas")
            .update({ monto: polla.monto })
            .eq("id", polla.id);
        }

        // Create new Stripe price for polla
        const pollaPriceId = await createStripePrice(
          `Polla - ${polla.nombre}`,
          polla.monto, // Already in centavos
          polla.descripcion || `Polla ${polla.nombre}`
        );

        // Update polla in database with new price
        return supabase
          .from("pollas")
          .update({ 
            monto: polla.monto,
            stripe_price_id: pollaPriceId 
          })
          .eq("id", polla.id);
      });

      await Promise.all(pollaUpdatePromises);

      // 3. Crear el torneo con el stripe_price_id
      // Build fecha_inicio y fecha_fin as proper dates
      const fechaInicioDate = `${newTorneo.fecha_inicio_anio}-${newTorneo.fecha_inicio_mes.padStart(2, '0')}-${newTorneo.fecha_inicio_dia.padStart(2, '0')}`;
      const fechaFinDate = `${newTorneo.fecha_fin_anio}-${newTorneo.fecha_fin_mes.padStart(2, '0')}-${newTorneo.fecha_fin_dia.padStart(2, '0')}`;

      const { error } = await supabase
        .from("torneos")
        .insert({
          nombre: newTorneo.nombre,
          sede: newTorneo.sede,
          fechas: fechasFormateadas,
          descripcion: newTorneo.descripcion || null,
          costo_inscripcion: torneoAmountCents,
          stripe_price_id: torneoPriceId,
          modalidad: newTorneo.modalidad,
          fecha_inicio: fechaInicioDate,
          fecha_fin: fechaFinDate,
        } as any);

      if (error) throw error;

      toast.success("Torneo creado exitosamente con precios de Stripe configurados");
      fetchData();
      setCreateDialogOpen(false);
      setNewTorneo({
        nombre: "",
        sede: "",
        fechas: "",
        descripcion: "",
        costo_inscripcion: 2000,
        modalidad: "MARLIN",
        fecha_inicio_dia: "",
        fecha_inicio_mes: "",
        fecha_inicio_anio: "",
        fecha_fin_dia: "",
        fecha_fin_mes: "",
        fecha_fin_anio: ""
      });
    } catch (error: any) {
      console.error("Error al crear torneo:", error);
      toast.error(error.message || "Error al crear el torneo");
    } finally {
      setCreatingTorneo(false);
    }
  };

  const updatePollaMonto = (pollaId: string, newMonto: number) => {
    setPollas(pollas.map(p => 
      p.id === pollaId ? { ...p, monto: newMonto } : p
    ));
  };

  const openEditCostosDialog = (torneo: any) => {
    setEditingTorneo(torneo);
    // costo_inscripcion en BD está en centavos
    setEditedCostoInscripcion(((torneo.costo_inscripcion || 0) / 100).toFixed(2));
    setEditedPollas(pollas.map(p => ({ ...p, montoStr: (p.monto / 100).toFixed(2) })));
    setEditCostosDialogOpen(true);
  };

  const updateEditedPollaMonto = (pollaId: string, newMontoStr: string) => {
    setEditedPollas(editedPollas.map(p => 
      p.id === pollaId ? { ...p, montoStr: newMontoStr } : p
    ));
  };

  const saveCostos = async () => {
    if (!editingTorneo) return;
    
    setSavingCostos(true);
    
    try {
      // 1. Update tournament cost if changed
      const newCostoInscripcionMXN = parseFloat(editedCostoInscripcion) || 0;
      const newCostoInscripcionCents = Math.round(newCostoInscripcionMXN * 100);

      if (newCostoInscripcionCents !== editingTorneo.costo_inscripcion) {
        toast.info("Creando nuevo precio de inscripción en Stripe...");
        const newTorneoPriceId = await createStripePrice(
          `Inscripción - ${editingTorneo.nombre}`,
          newCostoInscripcionCents,
          `Inscripción al torneo ${editingTorneo.nombre}`
        );

        if (!newTorneoPriceId) {
          throw new Error("No se pudo crear el nuevo precio del torneo en Stripe");
        }

        const { error: torneoError } = await supabase
          .from("torneos")
          .update({ 
            // Guardar en centavos
            costo_inscripcion: newCostoInscripcionCents,
            stripe_price_id: newTorneoPriceId 
          })
          .eq("id", editingTorneo.id);

        if (torneoError) throw torneoError;
      }

      // 2. Update pollas costs if changed
      const changedPollas = editedPollas.filter(editedPolla => {
        const originalPolla = pollas.find(p => p.id === editedPolla.id);
        const newMontoCents = Math.round((parseFloat(editedPolla.montoStr) || 0) * 100);
        return originalPolla && originalPolla.monto !== newMontoCents;
      });

      if (changedPollas.length > 0) {
        toast.info(`Actualizando ${changedPollas.length} polla(s) en Stripe...`);
        
        for (const polla of changedPollas) {
          const pollaMontoCents = Math.round((parseFloat(polla.montoStr) || 0) * 100);
          const newPollaPriceId = await createStripePrice(
            `Polla - ${polla.nombre}`,
            pollaMontoCents,
            polla.descripcion || `Polla ${polla.nombre}`
          );

          const { error: pollaError } = await supabase
            .from("pollas")
            .update({ 
              monto: pollaMontoCents,
              stripe_price_id: newPollaPriceId 
            })
            .eq("id", polla.id);

          if (pollaError) throw pollaError;
        }
      }

      toast.success("Costos actualizados exitosamente");
      fetchData();
      setEditCostosDialogOpen(false);
      setEditingTorneo(null);
    } catch (error: any) {
      console.error("Error al actualizar costos:", error);
      toast.error(error.message || "Error al actualizar costos");
    } finally {
      setSavingCostos(false);
    }
  };

  const openCierreDialog = (torneo: any) => {
    setCierreTorneo(torneo);
    if (torneo.cierre_inscripciones) {
      const fecha = new Date(torneo.cierre_inscripciones);
      setCierreFecha(fecha.toISOString().split('T')[0]);
      setCierreHora(fecha.toTimeString().slice(0, 5));
    } else {
      setCierreFecha("");
      setCierreHora("");
    }
    setCierreDialogOpen(true);
  };

  const saveCierreInscripciones = async () => {
    if (!cierreTorneo) return;

    setSavingCierre(true);
    try {
      let cierreTimestamp: string | null = null;
      
      if (cierreFecha && cierreHora) {
        const fechaHora = new Date(`${cierreFecha}T${cierreHora}:00`);
        cierreTimestamp = fechaHora.toISOString();
      }

      const { error } = await supabase
        .from("torneos")
        .update({ cierre_inscripciones: cierreTimestamp })
        .eq("id", cierreTorneo.id);

      if (error) throw error;

      toast.success(cierreTimestamp 
        ? "Cierre de inscripciones programado" 
        : "Cierre de inscripciones eliminado"
      );
      fetchData();
      setCierreDialogOpen(false);
      setCierreTorneo(null);
    } catch (error: any) {
      console.error("Error al guardar cierre:", error);
      toast.error("Error al guardar la configuración");
    } finally {
      setSavingCierre(false);
    }
  };

  const removeCierreInscripciones = async () => {
    if (!cierreTorneo) return;

    setSavingCierre(true);
    try {
      const { error } = await supabase
        .from("torneos")
        .update({ cierre_inscripciones: null })
        .eq("id", cierreTorneo.id);

      if (error) throw error;

      toast.success("Cierre de inscripciones eliminado");
      fetchData();
      setCierreDialogOpen(false);
      setCierreTorneo(null);
    } catch (error: any) {
      console.error("Error al eliminar cierre:", error);
      toast.error("Error al eliminar la configuración");
    } finally {
      setSavingCierre(false);
    }
  };

  // createStaffUser moved to CreateStaffUserDialog component

  if (loading || !isAdmin) {
    return (
      <Layout>
        <div className="container py-12 text-center">
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 flex items-center gap-2">
            <Shield className="h-8 w-8" />
            Panel de Administración
          </h1>
          <p className="text-muted-foreground">
            Gestiona usuarios y asigna roles del sistema
          </p>
        </div>

        {/* Rendimiento e incidentes de la app */}
        <div className="mb-6">
          <AppMonitorPanel />
        </div>

        {/* Panel de Pruebas */}
        <div className="mb-6">
          <TestingPanel />
        </div>

        {/* Reconciliación de Pagos Stripe + Detección de duplicados */}
        <div className="mb-6">
          <StripeReconcilePanel />
        </div>

        {/* Historial de Reembolsos */}
        <div className="mb-6">
          <ReembolsosHistorial />
        </div>

        {/* Resumen Ejecutivo con IA y Alertas */}
        <div className="mb-6">
          <ResumenEjecutivo />
        </div>

        {/* Comité de Aprobación de Posts */}
        <div className="mb-6">
          <ComiteAprobacionPanel />
        </div>

        <Card className="mb-6">
          <CardContent className="pt-6 flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">Módulo de Avisos</p>
              <p className="text-sm text-muted-foreground">Publica anuncios y envía notificaciones push a los usuarios.</p>
            </div>
            <Button onClick={() => navigate("/admin/avisos")}>Administrar avisos</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Usuarios Registrados ({profiles.length})
              </CardTitle>
              <Button onClick={() => setCreateUserDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Agregar Usuario
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Agregar Rol</TableHead>
                  <TableHead>Fecha Registro</TableHead>
                  <TableHead className="w-[80px]">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profiles.map((profile) => {
                  const roles = getUserRoles(profile.user_id);
                  const roleRecords = userRoles.filter(ur => ur.user_id === profile.user_id);
                  
                  return (
                    <TableRow key={profile.id}>
                      <TableCell className="font-medium">{profile.nombre || "Sin nombre"}</TableCell>
                      <TableCell>{profile.email}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          {roleRecords.map((roleRecord) => (
                            <div key={roleRecord.id} className="flex items-center gap-1">
                              <Badge variant={getRoleBadgeVariant(roleRecord.role)} className="text-xs">
                                {roleRecord.role}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5"
                                onClick={() => removeRole(roleRecord.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                          {participantUserIds.has(profile.user_id) ? (
                            <Badge className="text-xs bg-blue-100 text-blue-800 hover:bg-blue-100 border-transparent">
                              Participante
                            </Badge>
                          ) : roleRecords.length === 0 ? (
                            <Badge variant="outline" className="text-xs">Invitado</Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Select
                            value={newRoleUserId === profile.user_id ? newRole : ""}
                            onValueChange={(value) => {
                              setNewRole(value as AppRole);
                              setNewRoleUserId(profile.user_id);
                            }}
                          >
                            <SelectTrigger className="w-[140px] h-8">
                              <SelectValue placeholder="Seleccionar" />
                            </SelectTrigger>
                            <SelectContent>
                              {availableRoles
                                .filter(role => !roles.includes(role))
                                .map(role => (
                                  <SelectItem key={role} value={role}>
                                    {role}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                          <Button
                            size="icon"
                            className="h-8 w-8"
                            disabled={newRoleUserId !== profile.user_id}
                            onClick={() => {
                              if (newRoleUserId === profile.user_id) {
                                addRole(profile.user_id, newRole);
                                setNewRoleUserId("");
                              }
                            }}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(profile.created_at).toLocaleDateString('es-ES')}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDeleteUser(profile)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Historial de Participantes */}
        <ParticipantesHistorial />

        <Card className="mt-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5" />
                Gestión de Torneos ({torneos.length})
              </CardTitle>
              <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Crear Torneo
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[500px]">
                  <DialogHeader>
                    <DialogTitle>Crear Nuevo Torneo</DialogTitle>
                    <DialogDescription>
                      Ingresa los detalles del nuevo torneo. Los precios de Stripe se crearán automáticamente.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="nombre">Nombre del Torneo *</Label>
                      <Input
                        id="nombre"
                        value={newTorneo.nombre}
                        onChange={(e) => setNewTorneo({...newTorneo, nombre: e.target.value})}
                        placeholder="Ej: Torneo de Pesca 2025"
                        disabled={creatingTorneo}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="sede">Sede *</Label>
                      <Input
                        id="sede"
                        value={newTorneo.sede}
                        onChange={(e) => setNewTorneo({...newTorneo, sede: e.target.value})}
                        placeholder="Ej: Marina Los Cabos"
                        disabled={creatingTorneo}
                      />
                    </div>
                    <div className="grid gap-4">
                      <Label className="text-base font-medium">Fechas del Torneo *</Label>
                      
                      <div className="grid gap-3">
                        <Label className="text-sm">Fecha de Inicio</Label>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <Label htmlFor="inicio-dia" className="text-xs text-muted-foreground">Día</Label>
                            <Input
                              id="inicio-dia"
                              type="number"
                              min="1"
                              max="31"
                              value={newTorneo.fecha_inicio_dia}
                              onChange={(e) => setNewTorneo({...newTorneo, fecha_inicio_dia: e.target.value})}
                              placeholder="15"
                              disabled={creatingTorneo}
                            />
                          </div>
                          <div>
                            <Label htmlFor="inicio-mes" className="text-xs text-muted-foreground">Mes</Label>
                            <Input
                              id="inicio-mes"
                              type="number"
                              min="1"
                              max="12"
                              value={newTorneo.fecha_inicio_mes}
                              onChange={(e) => setNewTorneo({...newTorneo, fecha_inicio_mes: e.target.value})}
                              placeholder="3"
                              disabled={creatingTorneo}
                            />
                          </div>
                          <div>
                            <Label htmlFor="inicio-anio" className="text-xs text-muted-foreground">Año</Label>
                            <Input
                              id="inicio-anio"
                              type="number"
                              min="2024"
                              max="2100"
                              value={newTorneo.fecha_inicio_anio}
                              onChange={(e) => setNewTorneo({...newTorneo, fecha_inicio_anio: e.target.value})}
                              placeholder="2025"
                              disabled={creatingTorneo}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-3">
                        <Label className="text-sm">Fecha de Fin</Label>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <Label htmlFor="fin-dia" className="text-xs text-muted-foreground">Día</Label>
                            <Input
                              id="fin-dia"
                              type="number"
                              min="1"
                              max="31"
                              value={newTorneo.fecha_fin_dia}
                              onChange={(e) => setNewTorneo({...newTorneo, fecha_fin_dia: e.target.value})}
                              placeholder="17"
                              disabled={creatingTorneo}
                            />
                          </div>
                          <div>
                            <Label htmlFor="fin-mes" className="text-xs text-muted-foreground">Mes</Label>
                            <Input
                              id="fin-mes"
                              type="number"
                              min="1"
                              max="12"
                              value={newTorneo.fecha_fin_mes}
                              onChange={(e) => setNewTorneo({...newTorneo, fecha_fin_mes: e.target.value})}
                              placeholder="3"
                              disabled={creatingTorneo}
                            />
                          </div>
                          <div>
                            <Label htmlFor="fin-anio" className="text-xs text-muted-foreground">Año</Label>
                            <Input
                              id="fin-anio"
                              type="number"
                              min="2024"
                              max="2100"
                              value={newTorneo.fecha_fin_anio}
                              onChange={(e) => setNewTorneo({...newTorneo, fecha_fin_anio: e.target.value})}
                              placeholder="2025"
                              disabled={creatingTorneo}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="descripcion">Descripción</Label>
                      <Textarea
                        id="descripcion"
                        value={newTorneo.descripcion}
                        onChange={(e) => setNewTorneo({...newTorneo, descripcion: e.target.value})}
                        placeholder="Descripción opcional del torneo"
                        disabled={creatingTorneo}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="modalidad">Modalidad del Torneo *</Label>
                      <Select
                        value={newTorneo.modalidad}
                        onValueChange={(value: "MARLIN" | "JUNIOR" | "SABALO") => setNewTorneo({...newTorneo, modalidad: value})}
                        disabled={creatingTorneo}
                      >
                        <SelectTrigger id="modalidad">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="MARLIN">Marlín</SelectItem>
                          <SelectItem value="JUNIOR">Junior</SelectItem>
                          <SelectItem value="SABALO">Sábalo</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Determina las reglas, especies y sistema de puntuación
                      </p>
                    </div>
                    <div className="grid gap-2">
                      <Input
                        id="costo"
                        type="number"
                        value={newTorneo.costo_inscripcion}
                        onChange={(e) => setNewTorneo({...newTorneo, costo_inscripcion: parseInt(e.target.value) || 0})}
                        placeholder="2000"
                        disabled={creatingTorneo}
                      />
                    </div>
                    
                    <div className="border-t pt-4">
                      <Label className="text-base font-semibold mb-3 block">Costos de Pollas (en centavos)</Label>
                      <div className="grid gap-3">
                        {pollas.map((polla) => (
                          <div key={polla.id} className="grid gap-2">
                            <Label htmlFor={`polla-${polla.id}`} className="text-sm font-normal">
                              {polla.nombre}
                            </Label>
                            <Input
                              id={`polla-${polla.id}`}
                              type="number"
                              value={polla.monto}
                              onChange={(e) => updatePollaMonto(polla.id, parseInt(e.target.value) || 0)}
                              placeholder="Monto en centavos"
                              className="text-sm"
                              disabled={creatingTorneo}
                            />
                            <p className="text-xs text-muted-foreground">
                              = ${(polla.monto / 100).toFixed(2)} MXN
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setCreateDialogOpen(false)} disabled={creatingTorneo}>
                      Cancelar
                    </Button>
                    <Button onClick={createTorneo} disabled={creatingTorneo}>
                      {creatingTorneo ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Creando...
                        </>
                      ) : (
                        "Crear Torneo"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Torneo</TableHead>
                  <TableHead>Sede</TableHead>
                  <TableHead>Fechas</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Costo Inscripción</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {torneos.map((torneo) => (
                  <TableRow key={torneo.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {torneo.nombre}
                        {torneo.modalidad && torneo.modalidad !== 'MARLIN' && (
                          <Badge className={`${getModalidadColor(torneo.modalidad)} text-white text-xs`}>
                            {getModalidadLabel(torneo.modalidad)}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{torneo.sede}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{torneo.fechas}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-2">
                        <div className="flex gap-2">
                          <Badge variant={torneo.activo ? "default" : "secondary"}>
                            {torneo.activo ? "Activo" : "Inactivo"}
                          </Badge>
                          {torneo.finalizado && (
                            <Badge variant="outline" className="border-destructive text-destructive">
                              Finalizado
                            </Badge>
                          )}
                        </div>
                        {torneo.cerrado_capturas && !torneo.finalizado && (
                          <Badge variant="outline" className="border-orange-500 text-orange-500">
                            Capturas Cerradas
                          </Badge>
                        )}
                        {torneo.cierre_inscripciones && !torneo.finalizado && (
                          <Badge 
                            variant="outline" 
                            className={new Date(torneo.cierre_inscripciones) <= new Date() 
                              ? "border-red-500 text-red-500" 
                              : "border-blue-500 text-blue-500"
                            }
                          >
                            <CalendarClock className="h-3 w-3 mr-1" />
                            {new Date(torneo.cierre_inscripciones) <= new Date() 
                              ? "Inscripciones Cerradas" 
                              : `Cierre: ${new Date(torneo.cierre_inscripciones).toLocaleString('es-MX', { 
                                  day: '2-digit', 
                                  month: 'short', 
                                  hour: '2-digit', 
                                  minute: '2-digit' 
                                })}`
                            }
                          </Badge>
                        )}
                        {torneo.stripe_price_id ? (
                          <Badge variant="outline" className="border-green-500 text-green-500 text-xs">
                            Stripe ✓
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-yellow-500 text-yellow-500 text-xs">
                            Sin Stripe
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      ${(torneo.costo_inscripcion / 100).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} MXN
                    </TableCell>
                    <TableCell>
                      {!torneo.finalizado ? (
                        <div className="flex flex-col gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { setTorneoToEdit(torneo); setEditTorneoDialogOpen(true); }}
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            Editar Torneo
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditCostosDialog(torneo)}
                          >
                            <DollarSign className="h-4 w-4 mr-2" />
                            Editar Costos
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openCierreDialog(torneo)}
                          >
                            <CalendarClock className="h-4 w-4 mr-2" />
                            Cierre Inscripciones
                          </Button>
                          <Button
                            variant={torneo.cerrado_capturas ? "default" : "secondary"}
                            size="sm"
                            onClick={() => handleCerrarCapturas(torneo.id)}
                          >
                            {torneo.cerrado_capturas ? "Abrir Capturas" : "Cerrar Capturas"}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleFinalizarTorneo(torneo.id)}
                          >
                            <AlertTriangle className="h-4 w-4 mr-2" />
                            Finalizar Torneo
                          </Button>
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">Torneo cerrado</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={alertDialogOpen} onOpenChange={setAlertDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Finalizar Torneo?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción cerrará permanentemente el torneo. No se podrán:
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>Registrar nuevas capturas</li>
                <li>Editar o validar capturas existentes</li>
                <li>Modificar el leaderboard</li>
              </ul>
              <p className="mt-3 font-semibold">Esta acción no se puede deshacer.</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={finalizarTorneo} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Finalizar Torneo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={cerrarCapturasDialogOpen} onOpenChange={setCerrarCapturasDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedTorneo && torneos.find(t => t.id === selectedTorneo)?.cerrado_capturas 
                ? "¿Abrir Registro de Capturas?" 
                : "¿Cerrar Registro de Capturas?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedTorneo && torneos.find(t => t.id === selectedTorneo)?.cerrado_capturas ? (
                <>
                  <p>Esto permitirá que los equipos vuelvan a registrar capturas.</p>
                  <p className="mt-2">Los jueces deberán validar las nuevas capturas registradas.</p>
                </>
              ) : (
                <>
                  <p>Esto evitará que se registren nuevas capturas.</p>
                  <p className="mt-2">Los jueces podrán revisar y validar las capturas existentes antes de finalizar el torneo.</p>
                  <p className="mt-2 font-semibold">Puedes revertir esta acción si es necesario.</p>
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={toggleCerrarCapturas}>
              {selectedTorneo && torneos.find(t => t.id === selectedTorneo)?.cerrado_capturas 
                ? "Abrir Capturas" 
                : "Cerrar Capturas"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog para editar costos */}
      <Dialog open={editCostosDialogOpen} onOpenChange={setEditCostosDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Editar Costos - {editingTorneo?.nombre}
            </DialogTitle>
            <DialogDescription>
              Configura el precio base, precios especiales por fecha y costos de pollas.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] pr-4">
            <div className="grid gap-6 py-4">
              {/* Precio Base */}
              <div className="grid gap-2">
                <Label htmlFor="edit-costo" className="text-base font-semibold">
                  Precio Base de Inscripción ($MXN)
                </Label>
                <Input
                  id="edit-costo"
                  type="text"
                  inputMode="decimal"
                  value={editedCostoInscripcion}
                  onChange={(e) => {
                    const value = e.target.value.replace(/[^0-9.]/g, '');
                    setEditedCostoInscripcion(value);
                  }}
                  placeholder="2000.00"
                  disabled={savingCostos}
                />
                <p className="text-xs text-muted-foreground">
                  Este es el precio por defecto cuando no hay precios escalonados vigentes. 
                  Precio actual: ${((editingTorneo?.costo_inscripcion || 0) / 100).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} MXN
                </p>
              </div>
              
              {/* Precios Escalonados (Early Bird) */}
              <div className="border-t pt-4">
                <Label className="text-base font-semibold mb-3 block">
                  Precios Escalonados (Early Bird)
                </Label>
                {editingTorneo && (
                  <PreciosEscalonadosManager 
                    torneoId={editingTorneo.id} 
                    torneoNombre={editingTorneo.nombre}
                    onPreciosChange={() => fetchData()}
                  />
                )}
              </div>

              {/* Costos de Pollas */}
              <div className="border-t pt-4">
                <Label className="text-base font-semibold mb-3 block">Costos de Pollas ($MXN)</Label>
                <div className="grid gap-3">
                  {editedPollas.map((polla) => {
                    const originalPolla = pollas.find(p => p.id === polla.id);
                    const newMontoCents = Math.round((parseFloat(polla.montoStr) || 0) * 100);
                    const hasChanged = originalPolla && originalPolla.monto !== newMontoCents;
                    
                    return (
                      <div key={polla.id} className="grid gap-2">
                        <Label htmlFor={`edit-polla-${polla.id}`} className="text-sm font-normal flex items-center gap-2">
                          {polla.nombre}
                          {hasChanged && (
                            <Badge variant="outline" className="text-xs text-orange-500 border-orange-500">
                              Modificado
                            </Badge>
                          )}
                        </Label>
                        <Input
                          id={`edit-polla-${polla.id}`}
                          type="text"
                          inputMode="decimal"
                          value={polla.montoStr}
                          onChange={(e) => {
                            const value = e.target.value.replace(/[^0-9.]/g, '');
                            updateEditedPollaMonto(polla.id, value);
                          }}
                          placeholder="Monto en MXN"
                          className="text-sm"
                          disabled={savingCostos}
                        />
                        <p className="text-xs text-muted-foreground">
                          {originalPolla && `Original: $${(originalPolla.monto / 100).toFixed(2)} MXN`}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditCostosDialogOpen(false)} disabled={savingCostos}>
              Cancelar
            </Button>
            <Button onClick={saveCostos} disabled={savingCostos}>
              {savingCostos ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Guardando...
                </>
              ) : (
                "Guardar Precio Base y Pollas"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para confirmar eliminación de usuario */}
      <AlertDialog open={deleteUserDialogOpen} onOpenChange={setDeleteUserDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar usuario?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará permanentemente al usuario <strong>{userToDelete?.nombre || userToDelete?.email}</strong> y todos sus datos asociados. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingUser}>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={deleteUser} 
              disabled={deletingUser}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingUser ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Eliminando...
                </>
              ) : (
                "Eliminar"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog para programar cierre de inscripciones */}
      <Dialog open={cierreDialogOpen} onOpenChange={setCierreDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5" />
              Cierre de Inscripciones
            </DialogTitle>
            <DialogDescription>
              Programa la fecha y hora límite para inscribirse y comprar pollas en {cierreTorneo?.nombre}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="cierre-fecha">Fecha de Cierre</Label>
              <Input
                id="cierre-fecha"
                type="date"
                value={cierreFecha}
                onChange={(e) => setCierreFecha(e.target.value)}
                disabled={savingCierre}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cierre-hora">Hora de Cierre</Label>
              <Input
                id="cierre-hora"
                type="time"
                value={cierreHora}
                onChange={(e) => setCierreHora(e.target.value)}
                disabled={savingCierre}
              />
            </div>
            {cierreTorneo?.cierre_inscripciones && (
              <div className="bg-muted/50 p-3 rounded-lg text-sm">
                <p className="text-muted-foreground">
                  Cierre actual: {new Date(cierreTorneo.cierre_inscripciones).toLocaleString('es-MX', {
                    dateStyle: 'full',
                    timeStyle: 'short'
                  })}
                </p>
                {new Date(cierreTorneo.cierre_inscripciones) <= new Date() && (
                  <p className="text-red-500 font-medium mt-1">
                    ⚠️ Las inscripciones ya están cerradas
                  </p>
                )}
              </div>
            )}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            {cierreTorneo?.cierre_inscripciones && (
              <Button 
                variant="outline" 
                onClick={removeCierreInscripciones} 
                disabled={savingCierre}
                className="text-destructive hover:text-destructive"
              >
                Eliminar Cierre
              </Button>
            )}
            <div className="flex gap-2 ml-auto">
              <Button variant="outline" onClick={() => setCierreDialogOpen(false)} disabled={savingCierre}>
                Cancelar
              </Button>
              <Button 
                onClick={saveCierreInscripciones} 
                disabled={savingCierre || !cierreFecha || !cierreHora}
              >
                {savingCierre ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  "Guardar"
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Dialog para crear usuario de staff */}
      <CreateStaffUserDialog
        open={createUserDialogOpen}
        onOpenChange={setCreateUserDialogOpen}
        onUserCreated={fetchData}
      />
      <EditarTorneoDialog
        torneo={torneoToEdit}
        open={editTorneoDialogOpen}
        onOpenChange={setEditTorneoDialogOpen}
        onSaved={fetchData}
      />
    </Layout>
  );
};

export default Admin;
