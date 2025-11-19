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
import { Loader2, Fish } from "lucide-react";

export default function RegistrarCaptura() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [torneoActivo, setTorneoActivo] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    especie: "",
    peso_lb: "",
    tag: false,
    tipo: "PESAJE" as "PESAJE" | "LIBERACION",
    longitud_in: "",
  });

  useEffect(() => {
    checkAuth();
    fetchTorneoActivo();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Debes iniciar sesión para registrar capturas");
      navigate("/auth");
      return;
    }
    setUser(session.user);
    await fetchUserEquipo(session.user.id);
  };

  const fetchUserEquipo = async (userId: string) => {
    // Primero buscar si el usuario está directamente vinculado en participantes
    const { data: participante } = await supabase
      .from("participantes")
      .select("equipo_id, equipos(*)")
      .eq("user_id", userId)
      .maybeSingle();

    if (participante) {
      setEquipoId(participante.equipo_id);
      return;
    }

    // Si no tiene user_id, buscar por nombre del perfil
    const { data: profile } = await supabase
      .from("profiles")
      .select("nombre, email")
      .eq("user_id", userId)
      .single();

    if (profile) {
      // Buscar participante por nombre o email
      const { data: participanteByName } = await supabase
        .from("participantes")
        .select("equipo_id, equipos(*)")
        .or(`nombre.eq.${profile.nombre},nombre.eq.${profile.email}`)
        .maybeSingle();

      if (participanteByName) {
        setEquipoId(participanteByName.equipo_id);
        return;
      }
    }

    // Si no encuentra ninguna asociación, mostrar error
    toast.error("No estás asociado a ningún equipo. Por favor contacta al administrador o inscribe tu equipo.");
    navigate("/inscripcion");
  };

  const fetchTorneoActivo = async () => {
    const { data } = await supabase
      .from("torneos")
      .select("*")
      .eq("activo", true)
      .order("created_at", { ascending: false })
      .limit(1);
    
    if (data && data.length > 0) {
      setTorneoActivo(data[0]);
    } else {
      toast.error("No hay torneos activos en este momento");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!equipoId || !torneoActivo) {
      toast.error("No se puede registrar la captura. Verifica tu equipo y el torneo activo.");
      return;
    }

    if (!formData.especie || !formData.peso_lb) {
      toast.error("Por favor completa todos los campos requeridos");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("capturas")
        .insert({
          equipo_id: equipoId,
          torneo_id: torneoActivo.id,
          especie: formData.especie,
          peso_lb: parseInt(formData.peso_lb),
          tag: formData.tag,
          tipo: formData.tipo,
          longitud_in: formData.longitud_in ? parseInt(formData.longitud_in) : null,
          estado: "REPORTADO",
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
      
      // Opcional: redirigir al leaderboard
      setTimeout(() => navigate("/leaderboard"), 2000);
    } catch (error: any) {
      console.error("Error al registrar captura:", error);
      toast.error(error.message || "Error al registrar la captura");
    } finally {
      setLoading(false);
    }
  };

  if (!torneoActivo) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Card>
            <CardHeader>
              <CardTitle>No hay torneos activos</CardTitle>
              <CardDescription>
                Actualmente no hay torneos en curso. Vuelve más tarde.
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
        <Card className="max-w-2xl mx-auto">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Fish className="h-6 w-6 text-primary" />
              <CardTitle>Registrar Captura</CardTitle>
            </div>
            <CardDescription>
              Registra tu captura para el torneo: {torneoActivo.nombre}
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

              <div className="space-y-2">
                <Label htmlFor="peso">Peso (libras) *</Label>
                <Input
                  id="peso"
                  type="number"
                  placeholder="Ej: 50"
                  value={formData.peso_lb}
                  onChange={(e) =>
                    setFormData({ ...formData, peso_lb: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="longitud">Longitud (pulgadas)</Label>
                <Input
                  id="longitud"
                  type="number"
                  placeholder="Ej: 48"
                  value={formData.longitud_in}
                  onChange={(e) =>
                    setFormData({ ...formData, longitud_in: e.target.value })
                  }
                />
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

              <div className="flex gap-4 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/leaderboard")}
                  className="flex-1"
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={loading} className="flex-1">
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Registrando...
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
    </Layout>
  );
}
