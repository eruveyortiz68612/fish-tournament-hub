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
import { Loader2 } from "lucide-react";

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
  torneos: Array<{ id: string; nombre: string }>;
  ingreso?: any;
}

export function IngresoForm({ open, onOpenChange, onSuccess, torneos, ingreso }: IngresoFormProps) {
  const [loading, setLoading] = useState(false);

  const form = useForm<IngresoFormData>({
    resolver: zodResolver(ingresoSchema),
    defaultValues: ingreso ? {
      tipo: ingreso.tipo || "",
      origen: ingreso.origen || "",
      monto: ingreso.monto || 0,
      referencia: ingreso.referencia || "",
      torneo_id: ingreso.torneo_id || "",
      fecha: ingreso.fecha ? new Date(ingreso.fecha).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    } : {
      tipo: "Inscripción",
      origen: "",
      monto: 0,
      referencia: "",
      torneo_id: "",
      fecha: new Date().toISOString().split('T')[0],
    },
  });

  const onSubmit = async (data: IngresoFormData) => {
    setLoading(true);
    try {
      if (ingreso) {
        const { error } = await supabase
          .from("ingresos")
          .update({
            tipo: data.tipo,
            origen: data.origen,
            monto: data.monto,
            referencia: data.referencia || null,
            torneo_id: data.torneo_id,
            fecha: data.fecha,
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
            monto: data.monto,
            referencia: data.referencia || null,
            torneo_id: data.torneo_id,
            fecha: data.fecha,
          });

        if (error) throw error;
        toast.success("Ingreso registrado exitosamente");
      }

      onSuccess();
      onOpenChange(false);
      form.reset();
    } catch (error: any) {
      console.error("Error al guardar ingreso:", error);
      toast.error(error.message || "Error al guardar el ingreso");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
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
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona un torneo" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {torneos.map((torneo) => (
                        <SelectItem key={torneo.id} value={torneo.id}>
                          {torneo.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
