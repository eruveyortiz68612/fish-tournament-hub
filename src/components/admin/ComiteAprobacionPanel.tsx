import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, Plus, Trash2, Vote } from "lucide-react";
import { toast } from "sonner";

interface Profile {
  user_id: string;
  nombre: string;
  email: string;
}

interface ComiteMember {
  id: string;
  user_id: string;
  created_at: string;
}

export const ComiteAprobacionPanel = () => {
  const [members, setMembers] = useState<ComiteMember[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [memberProfiles, setMemberProfiles] = useState<Map<string, Profile>>(new Map());
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [membersRes, profilesRes] = await Promise.all([
        supabase.from("comite_aprobacion").select("*").order("created_at", { ascending: true }),
        supabase.from("profiles").select("user_id, nombre, email"),
      ]);

      if (membersRes.error) throw membersRes.error;
      if (profilesRes.error) throw profilesRes.error;

      const membersData = (membersRes.data || []) as ComiteMember[];
      const profilesData = profilesRes.data || [];

      setMembers(membersData);
      setProfiles(profilesData);

      const profileMap = new Map<string, Profile>();
      profilesData.forEach((p: Profile) => profileMap.set(p.user_id, p));
      setMemberProfiles(profileMap);
    } catch (error) {
      console.error("Error fetching comité data:", error);
      toast.error("Error al cargar datos del comité");
    } finally {
      setLoading(false);
    }
  };

  const addMember = async () => {
    if (!selectedUserId) return;

    try {
      const { error } = await supabase
        .from("comite_aprobacion")
        .insert({ user_id: selectedUserId });

      if (error) throw error;

      toast.success("Miembro agregado al comité de aprobación");
      setSelectedUserId("");
      fetchData();
    } catch (error: any) {
      console.error("Error adding member:", error);
      toast.error(error.message?.includes("duplicate") 
        ? "Este usuario ya es miembro del comité" 
        : "Error al agregar miembro");
    }
  };

  const removeMember = async (id: string) => {
    try {
      const { error } = await supabase
        .from("comite_aprobacion")
        .delete()
        .eq("id", id);

      if (error) throw error;

      toast.success("Miembro eliminado del comité");
      fetchData();
    } catch (error) {
      console.error("Error removing member:", error);
      toast.error("Error al eliminar miembro");
    }
  };

  const memberUserIds = new Set(members.map(m => m.user_id));
  const availableProfiles = profiles.filter(p => !memberUserIds.has(p.user_id));

  if (loading) {
    return (
      <Card>
        <CardContent className="py-6 text-center text-muted-foreground">
          Cargando...
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Vote className="h-5 w-5" />
          Comité de Aprobación de Posts ({members.length})
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Solo estos usuarios podrán votar para aprobar o rechazar posts de marketing. 
          Se requiere 60% de aprobación del comité para publicar.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add member */}
        <div className="flex items-center gap-2">
          <Select value={selectedUserId} onValueChange={setSelectedUserId}>
            <SelectTrigger className="flex-1">
              <SelectValue placeholder="Seleccionar usuario para agregar..." />
            </SelectTrigger>
            <SelectContent>
              {availableProfiles.map((profile) => (
                <SelectItem key={profile.user_id} value={profile.user_id}>
                  {profile.nombre || profile.email} — {profile.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={addMember} disabled={!selectedUserId}>
            <Plus className="h-4 w-4 mr-2" />
            Agregar
          </Button>
        </div>

        {/* Members list */}
        {members.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground border rounded-lg">
            <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No hay miembros en el comité</p>
            <p className="text-xs">Agrega usuarios para habilitar la votación de posts</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="w-[80px]">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => {
                const profile = memberProfiles.get(member.user_id);
                return (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">
                      {profile?.nombre || "Sin nombre"}
                    </TableCell>
                    <TableCell>{profile?.email || "—"}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => removeMember(member.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};
