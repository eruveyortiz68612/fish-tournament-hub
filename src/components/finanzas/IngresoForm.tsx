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

const ingresoSchema = z.object({
  tipo: z.string().min(1, "El tipo es requerido").max(50, "Máximo 50 caracteres"),
  origen: z.string().min(1, "El origen es requerido").max(100, "Máximo 100 caracteres"),
  monto: z.number().min(1, "El monto debe ser mayor a 0").max(10000000, "Monto máximo excedido"),
  referencia: z.string().max(100, "Máximo 100 caracteres").optional(),
  torneo_id: z.string().uuid("Selecciona un torneo válido"),
  fecha: z.string().min(1, "La fecha es requerida"),
});

type IngresoFormData = z.infer<typeof ingresoSchema>;

interface IngresoFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  torneosActivos: any[];
  ingreso?: any;
}

export function IngresoForm({ open, onOpenChange, onSuccess, torneosActivos, ingreso }: IngresoFormProps) {
  const [loading, setLoading] = useState(false);
  const [comprobante, setComprobante] = useState<File | null>(null);
  const [comprobanteUrl, setComprobanteUrl] = useState<string | null>(ingreso?.comprobante_url || null);

  // Get first active tournament as default
  const defaultTorneoId = torneosActivos.length > 0 ? torneosActivos[0].id : "";

  const form = useForm<IngresoFormData>({
    resolver: zodResolver(ingresoSchema),
    defaultValues: ingreso ? {
      tipo: ingreso.tipo || "",
      origen: ingreso.origen || "",
      monto: (ingreso.monto || 0) / 100, // Convert from cents to pesos for display
      referencia: ingreso.referencia || "",
      torneo_id: ingreso.torneo_id || defaultTorneoId,
      fecha: ingreso.fecha ? new Date(ingreso.fecha).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    } : {
      tipo: "Inscripción",
      origen: "",
      monto: 0,
      referencia: "",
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

  const onSubmit = async (data: IngresoFormData) => {
    setLoading(true);
    try {
      let comprobanteUrlFinal = comprobanteUrl;
      if (comprobante) {
        comprobanteUrlFinal = await uploadComprobante();
      }

      // Convert pesos to cents for storage
      const montoEnCentavos = Math.round(data.monto * 100);

      if (ingreso) {
        const { error } = await supabase
          .from("ingresos")
          .update({
            tipo: data.tipo,
            origen: data.origen,
            monto: montoEnCentavos,
            referencia: data.referencia || null,
            torneo_id: data.torneo_id,
            fecha: data.fecha,
            comprobante_url: comprobanteUrlFinal,
          })
          .eq("id", ingreso.id);

        if (error) throw error;
        toast.success("Ingreso actualizado exitosamente");
      } else {
        const { error } = await supabase
          .from("ingresos")
          .insert({
            tipo: data.tipo,
            origen: data.origen,
            monto: montoEnCentavos,
            referencia: data.referencia || null,
            torneo_id: data.torneo_id,
            fecha: data.fecha,
            comprobante_url: comprobanteUrlFinal,
          });

        if (error) throw error;
        toast.success("Ingreso registrado exitosamente");
      }

      onSuccess();
      onOpenChange(false);
      form.reset();
      setComprobante(null);
      setComprobanteUrl(null);
    } catch (error: any) {
      console.error("Error al guardar ingreso:", error);
      toast.error(error.message || "Error al guardar el ingreso");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ingreso ? "Editar" : "Registrar"} Ingreso</DialogTitle>
          <DialogDescription>
            {ingreso ? "Actualiza" : "Completa"} la información del ingreso financiero
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="tipo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo de Ingreso</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona el tipo" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Inscripción">Inscripción</SelectItem>
                      <SelectItem value="Polla">Polla</SelectItem>
                      <SelectItem value="Patrocinio">Patrocinio</SelectItem>
                      <SelectItem value="Otro">Otro</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="origen"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Origen</FormLabel>
                  <FormControl>
                    <Input placeholder="Nombre del equipo o patrocinador" {...field} maxLength={100} />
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
              name="referencia"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Referencia (Opcional)</FormLabel>
                  <FormControl>
                    <Input placeholder="ID de pago, folio, etc." {...field} maxLength={100} />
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
                {ingreso ? "Actualizar" : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
