import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Shield, Trash2, Plus, Trophy, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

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
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [newRoleUserId, setNewRoleUserId] = useState<string>("");
  const [newRole, setNewRole] = useState<AppRole>("JUEZ");
  const [torneos, setTorneos] = useState<any[]>([]);
  const [selectedTorneo, setSelectedTorneo] = useState<string | null>(null);
  const [alertDialogOpen, setAlertDialogOpen] = useState(false);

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
      const [profilesRes, rolesRes, torneosRes] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("*"),
        supabase.from("torneos").select("*").order("created_at", { ascending: false })
      ]);

      if (profilesRes.error) throw profilesRes.error;
      if (rolesRes.error) throw rolesRes.error;
      if (torneosRes.error) throw torneosRes.error;

      setProfiles(profilesRes.data || []);
      setUserRoles(rolesRes.data || []);
      setTorneos(torneosRes.data || []);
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Usuarios Registrados ({profiles.length})
            </CardTitle>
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
                          {roleRecords.length === 0 ? (
                            <Badge variant="outline" className="text-xs">Sin roles</Badge>
                          ) : (
                            roleRecords.map((roleRecord) => (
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
                            ))
                          )}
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
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Gestión de Torneos ({torneos.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Torneo</TableHead>
                  <TableHead>Sede</TableHead>
                  <TableHead>Fechas</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {torneos.map((torneo) => (
                  <TableRow key={torneo.id}>
                    <TableCell className="font-medium">{torneo.nombre}</TableCell>
                    <TableCell>{torneo.sede}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{torneo.fechas}</TableCell>
                    <TableCell>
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
                    </TableCell>
                    <TableCell>
                      {!torneo.finalizado ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleFinalizarTorneo(torneo.id)}
                        >
                          <AlertTriangle className="h-4 w-4 mr-2" />
                          Finalizar Torneo
                        </Button>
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
    </Layout>
  );
};

export default Admin;
