import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, Loader2, CalendarDays, DollarSign, Tag } from "lucide-react";
import { toast } from "sonner";

interface PrecioEscalonado {
  id: string;
  torneo_id: string;
  nombre: string;
  monto: number;
  fecha_inicio: string;
  fecha_fin: string;
  stripe_price_id: string | null;
  activo: boolean;
  created_at: string;
}

interface Props {
  torneoId: string;
  torneoNombre: string;
  onPreciosChange?: () => void;
}

export function PreciosEscalonadosManager({ torneoId, torneoNombre, onPreciosChange }: Props) {
  const [precios, setPrecios] = useState<PrecioEscalonado[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newPrecio, setNewPrecio] = useState({
    nombre: "",
    monto: "",
    fechaInicio: "",
    horaInicio: "00:00",
    fechaFin: "",
    horaFin: "23:59",
  });

  useEffect(() => {
    fetchPrecios();
  }, [torneoId]);

  const fetchPrecios = async () => {
    try {
      const { data, error } = await supabase
        .from("precios_inscripcion")
        .select("*")
        .eq("torneo_id", torneoId)
        .order("fecha_inicio", { ascending: true });

      if (error) throw error;
      setPrecios(data || []);
    } catch (error) {
      console.error("Error fetching precios:", error);
      toast.error("Error al cargar precios");
    } finally {
      setLoading(false);
    }
  };

  const createStripePrice = async (productName: string, amount: number): Promise<string | null> => {
    try {
      const { data, error } = await supabase.functions.invoke('create-stripe-price', {
        body: {
          productName,
          amount,
          description: `Precio escalonado - ${torneoNombre}`
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      return data.priceId;
    } catch (error) {
      console.error("Error creating Stripe price:", error);
      throw error;
    }
  };

  const addPrecio = async () => {
    if (!newPrecio.nombre || !newPrecio.monto || !newPrecio.fechaInicio || !newPrecio.fechaFin) {
      toast.error("Completa todos los campos");
      return;
    }

    const montoCents = Math.round(parseFloat(newPrecio.monto) * 100);
    if (isNaN(montoCents) || montoCents <= 0) {
      toast.error("El monto debe ser un número válido");
      return;
    }

    const fechaInicio = new Date(`${newPrecio.fechaInicio}T${newPrecio.horaInicio}:00`);
    const fechaFin = new Date(`${newPrecio.fechaFin}T${newPrecio.horaFin}:00`);

    if (fechaFin <= fechaInicio) {
      toast.error("La fecha de fin debe ser posterior a la fecha de inicio");
      return;
    }

    setSaving(true);
    try {
      // Create Stripe price
      toast.info("Creando precio en Stripe...");
      const stripePriceId = await createStripePrice(
        `${newPrecio.nombre} - ${torneoNombre}`,
        montoCents
      );

      // Insert into database
      const { error } = await supabase
        .from("precios_inscripcion")
        .insert({
          torneo_id: torneoId,
          nombre: newPrecio.nombre,
          monto: montoCents,
          fecha_inicio: fechaInicio.toISOString(),
          fecha_fin: fechaFin.toISOString(),
          stripe_price_id: stripePriceId,
          activo: true,
        });

      if (error) throw error;

      toast.success("Precio agregado exitosamente");
      setNewPrecio({
        nombre: "",
        monto: "",
        fechaInicio: "",
        horaInicio: "00:00",
        fechaFin: "",
        horaFin: "23:59",
      });
      fetchPrecios();
      onPreciosChange?.();
    } catch (error: any) {
      console.error("Error adding precio:", error);
      toast.error(error.message || "Error al agregar precio");
    } finally {
      setSaving(false);
    }
  };

  const deletePrecio = async (id: string) => {
    try {
      const { error } = await supabase
        .from("precios_inscripcion")
        .delete()
        .eq("id", id);

      if (error) throw error;

      toast.success("Precio eliminado");
      fetchPrecios();
      onPreciosChange?.();
    } catch (error: any) {
      console.error("Error deleting precio:", error);
      toast.error("Error al eliminar precio");
    }
  };

  const toggleActivo = async (id: string, activo: boolean) => {
    try {
      const { error } = await supabase
        .from("precios_inscripcion")
        .update({ activo: !activo })
        .eq("id", id);

      if (error) throw error;

      toast.success(activo ? "Precio desactivado" : "Precio activado");
      fetchPrecios();
      onPreciosChange?.();
    } catch (error: any) {
      console.error("Error toggling precio:", error);
      toast.error("Error al actualizar precio");
    }
  };

  const getPrecioStatus = (precio: PrecioEscalonado) => {
    const now = new Date();
    const inicio = new Date(precio.fecha_inicio);
    const fin = new Date(precio.fecha_fin);

    if (!precio.activo) {
      return { label: "Inactivo", variant: "secondary" as const, color: "text-muted-foreground" };
    }
    if (now < inicio) {
      return { label: "Programado", variant: "outline" as const, color: "text-blue-500" };
    }
    if (now >= inicio && now <= fin) {
      return { label: "Vigente", variant: "default" as const, color: "text-green-500" };
    }
    return { label: "Expirado", variant: "outline" as const, color: "text-red-500" };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <CalendarDays className="h-4 w-4" />
        <span>Configura precios especiales por pronta inscripción (early bird)</span>
      </div>

      {/* Lista de precios existentes */}
      {precios.length > 0 && (
        <div className="space-y-2">
          {precios.map((precio) => {
            const status = getPrecioStatus(precio);
            return (
              <Card key={precio.id} className="overflow-hidden">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Tag className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="font-medium truncate">{precio.nombre}</span>
                        <Badge variant={status.variant} className="text-xs shrink-0">
                          {status.label}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <DollarSign className="h-3 w-3" />
                          ${(precio.monto / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN
                        </span>
                        <span className="text-xs">
                          {new Date(precio.fecha_inicio).toLocaleDateString('es-MX', { 
                            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' 
                          })} → {new Date(precio.fecha_fin).toLocaleDateString('es-MX', { 
                            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' 
                          })}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleActivo(precio.id, precio.activo)}
                        className="text-xs"
                      >
                        {precio.activo ? "Desactivar" : "Activar"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deletePrecio(precio.id)}
                        className="h-8 w-8 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Formulario para agregar nuevo precio */}
      <Card className="border-dashed">
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Plus className="h-4 w-4" />
            Agregar nuevo precio escalonado
          </div>
          
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="precio-nombre">Nombre del precio</Label>
              <Input
                id="precio-nombre"
                placeholder="Ej: Early Bird, Pronto Pago"
                value={newPrecio.nombre}
                onChange={(e) => setNewPrecio({ ...newPrecio, nombre: e.target.value })}
                disabled={saving}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="precio-monto">Monto ($MXN)</Label>
              <Input
                id="precio-monto"
                type="text"
                inputMode="decimal"
                placeholder="1500.00"
                value={newPrecio.monto}
                onChange={(e) => {
                  const value = e.target.value.replace(/[^0-9.]/g, '');
                  setNewPrecio({ ...newPrecio, monto: value });
                }}
                disabled={saving}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Fecha y hora de inicio</Label>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={newPrecio.fechaInicio}
                  onChange={(e) => setNewPrecio({ ...newPrecio, fechaInicio: e.target.value })}
                  disabled={saving}
                  className="flex-1"
                />
                <Input
                  type="time"
                  value={newPrecio.horaInicio}
                  onChange={(e) => setNewPrecio({ ...newPrecio, horaInicio: e.target.value })}
                  disabled={saving}
                  className="w-24"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Fecha y hora de fin</Label>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={newPrecio.fechaFin}
                  onChange={(e) => setNewPrecio({ ...newPrecio, fechaFin: e.target.value })}
                  disabled={saving}
                  className="flex-1"
                />
                <Input
                  type="time"
                  value={newPrecio.horaFin}
                  onChange={(e) => setNewPrecio({ ...newPrecio, horaFin: e.target.value })}
                  disabled={saving}
                  className="w-24"
                />
              </div>
            </div>
          </div>

          <Button 
            onClick={addPrecio} 
            disabled={saving || !newPrecio.nombre || !newPrecio.monto || !newPrecio.fechaInicio || !newPrecio.fechaFin}
            className="w-full"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creando precio...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 mr-2" />
                Agregar Precio Escalonado
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {precios.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-2">
          No hay precios escalonados configurados. Se usará el precio base del torneo.
        </p>
      )}
    </div>
  );
}
