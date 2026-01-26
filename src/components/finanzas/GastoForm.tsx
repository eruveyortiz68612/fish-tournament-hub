import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, X } from "lucide-react";

const gastoSchema = z.object({
  categoria: z.string().min(1, "La categoría es requerida").max(50, "Máximo 50 caracteres"),
  proveedor: z.string().min(1, "El proveedor es requerido").max(100, "Máximo 100 caracteres"),
  monto: z.number().min(1, "El monto debe ser mayor a 0").max(10000000, "Monto máximo excedido"),
  torneo_id: z.string().uuid("Selecciona un torneo válido"),
  fecha: z.string().min(1, "La fecha es requerida"),
});

type GastoFormData = z.infer<typeof gastoSchema>;

interface GastoFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  torneosActivos: any[];
  gasto?: any;
}

export function GastoForm({ open, onOpenChange, onSuccess, torneosActivos, gasto }: GastoFormProps) {
  const [loading, setLoading] = useState(false);
  const [comprobante, setComprobante] = useState<File | null>(null);
  const [comprobanteUrl, setComprobanteUrl] = useState<string | null>(gasto?.comprobante_url || null);

  // Get first active tournament as default
  const defaultTorneoId = torneosActivos.length > 0 ? torneosActivos[0].id : "";

  const form = useForm<GastoFormData>({
    resolver: zodResolver(gastoSchema),
    defaultValues: gasto ? {
      categoria: gasto.categoria || "",
      proveedor: gasto.proveedor || "",
      monto: (gasto.monto || 0) / 100, // Convert from cents to pesos for display
      torneo_id: gasto.torneo_id || defaultTorneoId,
      fecha: gasto.fecha ? new Date(gasto.fecha).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    } : {
      categoria: "Operación",
      proveedor: "",
      monto: 0,
      torneo_id: defaultTorneoId,
      fecha: new Date().toISOString().split('T')[0],
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("El archivo no puede ser mayor a 5MB");
        return;
      }
      setComprobante(file);
    }
  };

  const uploadComprobante = async () => {
    if (!comprobante) return null;

    const fileExt = comprobante.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('comprobantes')
      .upload(filePath, comprobante);

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabase.storage
      .from('comprobantes')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const onSubmit = async (data: GastoFormData) => {
    setLoading(true);
    try {
      let comprobanteUrlFinal = comprobanteUrl;
      if (comprobante) {
        comprobanteUrlFinal = await uploadComprobante();
      }

      // Convert pesos to cents for storage
      const montoEnCentavos = Math.round(data.monto * 100);

      if (gasto) {
        const { error } = await supabase
          .from("gastos")
          .update({
            categoria: data.categoria,
            proveedor: data.proveedor,
            monto: montoEnCentavos,
            torneo_id: data.torneo_id,
            fecha: data.fecha,
            comprobante_url: comprobanteUrlFinal,
          })
          .eq("id", gasto.id);

        if (error) throw error;
        toast.success("Gasto actualizado exitosamente");
      } else {
        const { error } = await supabase
          .from("gastos")
          .insert({
            categoria: data.categoria,
            proveedor: data.proveedor,
            monto: montoEnCentavos,
            torneo_id: data.torneo_id,
            fecha: data.fecha,
            comprobante_url: comprobanteUrlFinal,
          });

        if (error) throw error;
        toast.success("Gasto registrado exitosamente");
      }

      onSuccess();
      onOpenChange(false);
      form.reset();
      setComprobante(null);
      setComprobanteUrl(null);
    } catch (error: any) {
      console.error("Error al guardar gasto:", error);
      toast.error(error.message || "Error al guardar el gasto");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{gasto ? "Editar" : "Registrar"} Gasto</DialogTitle>
          <DialogDescription>
            {gasto ? "Actualiza" : "Completa"} la información del gasto
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="categoria"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Categoría</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona la categoría" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Operación">Operación</SelectItem>
                      <SelectItem value="Marketing">Marketing</SelectItem>
                      <SelectItem value="Premios">Premios</SelectItem>
                      <SelectItem value="Logística">Logística</SelectItem>
                      <SelectItem value="Alimentación">Alimentación</SelectItem>
                      <SelectItem value="Otro">Otro</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="proveedor"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Proveedor</FormLabel>
                  <FormControl>
                    <Input placeholder="Nombre del proveedor" {...field} maxLength={100} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="monto"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Monto (MXN)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder="0.00"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="torneo_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Torneo</FormLabel>
                  {torneosActivos.length > 1 ? (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona el torneo" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {torneosActivos.map((torneo) => (
                          <SelectItem key={torneo.id} value={torneo.id}>
                            {torneo.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <div className="rounded-md bg-muted p-3">
                      <div className="text-sm text-muted-foreground">
                        {torneosActivos[0]?.nombre || "No hay torneo activo"}
                      </div>
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="fecha"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Fecha</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <FormLabel>Comprobante (Opcional)</FormLabel>
              <div className="flex items-center gap-2">
                <Input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="flex-1"
                />
                {(comprobante || comprobanteUrl) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setComprobante(null);
                      setComprobanteUrl(null);
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {comprobante && (
                <p className="text-sm text-muted-foreground">
                  Archivo seleccionado: {comprobante.name}
                </p>
              )}
              {comprobanteUrl && !comprobante && (
                <a 
                  href={comprobanteUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline"
                >
                  Ver comprobante actual
                </a>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
                Cancelar
              </Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {gasto ? "Actualizar" : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
