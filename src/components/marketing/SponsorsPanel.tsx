import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Plus, Edit, Trash2, Users, DollarSign, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import type { Json } from "@/integrations/supabase/types";

interface Sponsor {
  id: string;
  nombre: string;
  paquete: string;
  monto_comprometido: number;
  cobrado: number;
  entregables_json: Json;
  created_at: string;
}

interface Entregable {
  tipo: string;
  descripcion: string;
  completado: boolean;
}

type EntregableJson = { tipo: string; descripcion: string; completado: boolean }[];

const PAQUETES = ["Platino", "Oro", "Plata", "Bronce", "Personalizado"];

const ENTREGABLES_DISPONIBLES = [
  { tipo: "post_facebook", descripcion: "Post en Facebook" },
  { tipo: "post_instagram", descripcion: "Post en Instagram" },
  { tipo: "story_instagram", descripcion: "Story en Instagram" },
  { tipo: "logo_playera", descripcion: "Logo en playera" },
  { tipo: "logo_banner", descripcion: "Logo en banner" },
  { tipo: "mencion_evento", descripcion: "Mención en evento" },
  { tipo: "reconocimiento", descripcion: "Reconocimiento físico" },
];

export const SponsorsPanel = () => {
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSponsor, setEditingSponsor] = useState<Sponsor | null>(null);
  const [formData, setFormData] = useState({
    nombre: "",
    paquete: "Oro",
    monto_comprometido: "",
    cobrado: "",
    entregables: [] as Entregable[],
  });

  useEffect(() => {
    fetchSponsors();
  }, []);

  const fetchSponsors = async () => {
    try {
      const { data, error } = await supabase
        .from("sponsors")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSponsors(data || []);
    } catch (error: any) {
      console.error("Error al cargar sponsors:", error);
      toast.error("Error al cargar sponsors");
    } finally {
      setLoading(false);
    }
  };

  const openCreateDialog = () => {
    setEditingSponsor(null);
    setFormData({
      nombre: "",
      paquete: "Oro",
      monto_comprometido: "",
      cobrado: "0",
      entregables: [],
    });
    setDialogOpen(true);
  };

  const openEditDialog = (sponsor: Sponsor) => {
    setEditingSponsor(sponsor);
    const entregables = (Array.isArray(sponsor.entregables_json) 
      ? sponsor.entregables_json 
      : []) as EntregableJson;
    setFormData({
      nombre: sponsor.nombre,
      paquete: sponsor.paquete,
      monto_comprometido: ((sponsor.monto_comprometido || 0) / 100).toFixed(2),
      cobrado: ((sponsor.cobrado || 0) / 100).toFixed(2),
      entregables: entregables,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.nombre || !formData.paquete || !formData.monto_comprometido) {
      toast.error("Por favor completa los campos obligatorios");
      return;
    }

    try {
      const montoComprometidoCents = Math.round(parseFloat(formData.monto_comprometido) * 100);
      const cobradoCents = Math.round(parseFloat(formData.cobrado || "0") * 100);

      const sponsorData = {
        nombre: formData.nombre,
        paquete: formData.paquete,
        monto_comprometido: montoComprometidoCents,
        cobrado: cobradoCents,
        entregables_json: formData.entregables as unknown as Json,
      };

      if (editingSponsor) {
        const { error } = await supabase
          .from("sponsors")
          .update(sponsorData)
          .eq("id", editingSponsor.id);

        if (error) throw error;
        toast.success("Sponsor actualizado");
      } else {
        const { error } = await supabase
          .from("sponsors")
          .insert(sponsorData);

        if (error) throw error;
        toast.success("Sponsor creado");
      }

      fetchSponsors();
      setDialogOpen(false);
    } catch (error: any) {
      console.error("Error al guardar sponsor:", error);
      toast.error(error.message || "Error al guardar");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Estás seguro de eliminar este sponsor?")) return;

    try {
      const { error } = await supabase
        .from("sponsors")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast.success("Sponsor eliminado");
      fetchSponsors();
    } catch (error: any) {
      console.error("Error al eliminar:", error);
      toast.error("Error al eliminar sponsor");
    }
  };

  const toggleEntregable = (tipo: string) => {
    const exists = formData.entregables.find(e => e.tipo === tipo);
    if (exists) {
      setFormData({
        ...formData,
        entregables: formData.entregables.filter(e => e.tipo !== tipo),
      });
    } else {
      const entregable = ENTREGABLES_DISPONIBLES.find(e => e.tipo === tipo);
      if (entregable) {
        setFormData({
          ...formData,
          entregables: [...formData.entregables, { ...entregable, completado: false }],
        });
      }
    }
  };

  const toggleEntregableCompletado = async (sponsor: Sponsor, tipo: string) => {
    const rawEntregables = Array.isArray(sponsor.entregables_json) 
      ? sponsor.entregables_json 
      : [];
    const entregables = [...rawEntregables] as EntregableJson;
    const idx = entregables.findIndex((e) => e.tipo === tipo);
    if (idx >= 0) {
      entregables[idx].completado = !entregables[idx].completado;
      
      try {
        const { error } = await supabase
          .from("sponsors")
          .update({ entregables_json: entregables as unknown as Json })
          .eq("id", sponsor.id);

        if (error) throw error;
        fetchSponsors();
        toast.success("Entregable actualizado");
      } catch (error) {
        toast.error("Error al actualizar");
      }
    }
  };

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(cents / 100);
  };

  const getPaqueteBadgeVariant = (paquete: string) => {
    switch (paquete) {
      case "Platino": return "default";
      case "Oro": return "secondary";
      case "Plata": return "outline";
      default: return "outline";
    }
  };

  if (loading) {
    return <div className="text-center py-8 text-muted-foreground">Cargando sponsors...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold flex items-center gap-2">
          <Users className="h-6 w-6" />
          Sponsors ({sponsors.length})
        </h2>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Nuevo Sponsor
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingSponsor ? "Editar Sponsor" : "Nuevo Sponsor"}</DialogTitle>
              <DialogDescription>
                {editingSponsor ? "Modifica los datos del sponsor" : "Registra un nuevo patrocinador"}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nombre del Sponsor *</Label>
                  <Input
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                    placeholder="Empresa XYZ"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Paquete *</Label>
                  <Select
                    value={formData.paquete}
                    onValueChange={(v) => setFormData({ ...formData, paquete: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAQUETES.map(p => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Monto Comprometido (MXN) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.monto_comprometido}
                    onChange={(e) => setFormData({ ...formData, monto_comprometido: e.target.value })}
                    placeholder="10000.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Monto Cobrado (MXN)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.cobrado}
                    onChange={(e) => setFormData({ ...formData, cobrado: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Entregables</Label>
                <div className="grid grid-cols-2 gap-2 border rounded-lg p-4">
                  {ENTREGABLES_DISPONIBLES.map((e) => (
                    <div key={e.tipo} className="flex items-center space-x-2">
                      <Checkbox
                        id={e.tipo}
                        checked={formData.entregables.some(ent => ent.tipo === e.tipo)}
                        onCheckedChange={() => toggleEntregable(e.tipo)}
                      />
                      <label htmlFor={e.tipo} className="text-sm cursor-pointer">
                        {e.descripcion}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSave}>
                {editingSponsor ? "Guardar Cambios" : "Crear Sponsor"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {sponsors.map((sponsor) => {
          const entregables = (Array.isArray(sponsor.entregables_json) 
            ? sponsor.entregables_json 
            : []) as EntregableJson;
          const progresoCobro = sponsor.monto_comprometido > 0 
            ? (sponsor.cobrado / sponsor.monto_comprometido) * 100 
            : 0;
          const entregablesCompletados = entregables.filter((e) => e.completado).length;
          const progresoEntregables = entregables.length > 0 
            ? (entregablesCompletados / entregables.length) * 100 
            : 0;

          return (
            <Card key={sponsor.id}>
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {sponsor.nombre}
                      <Badge variant={getPaqueteBadgeVariant(sponsor.paquete)}>
                        {sponsor.paquete}
                      </Badge>
                    </CardTitle>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEditDialog(sponsor)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => handleDelete(sponsor.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6">
                  {/* Progreso de Cobro */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <DollarSign className="h-4 w-4" />
                        Cobro
                      </span>
                      <span className="font-medium">
                        ${formatCurrency(sponsor.cobrado)} / ${formatCurrency(sponsor.monto_comprometido)}
                      </span>
                    </div>
                    <Progress value={progresoCobro} className="h-2" />
                    <p className="text-xs text-muted-foreground text-right">
                      {progresoCobro.toFixed(0)}% cobrado
                    </p>
                  </div>

                  {/* Progreso de Entregables */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <CheckCircle className="h-4 w-4" />
                        Entregables
                      </span>
                      <span className="font-medium">
                        {entregablesCompletados} / {entregables.length}
                      </span>
                    </div>
                    <Progress value={progresoEntregables} className="h-2" />
                    <p className="text-xs text-muted-foreground text-right">
                      {progresoEntregables.toFixed(0)}% completado
                    </p>
                  </div>
                </div>

                {/* Lista de Entregables */}
                {entregables.length > 0 && (
                  <div className="mt-4 pt-4 border-t">
                    <p className="text-sm font-medium mb-2">Entregables:</p>
                    <div className="flex flex-wrap gap-2">
                      {entregables.map((e, idx: number) => (
                        <Badge
                          key={idx}
                          variant={e.completado ? "default" : "outline"}
                          className="cursor-pointer"
                          onClick={() => toggleEntregableCompletado(sponsor, e.tipo)}
                        >
                          {e.completado && <CheckCircle className="h-3 w-3 mr-1" />}
                          {e.descripcion}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}

        {sponsors.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No hay sponsors registrados</p>
              <Button className="mt-4" onClick={openCreateDialog}>
                <Plus className="h-4 w-4 mr-2" />
                Agregar primer sponsor
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};
