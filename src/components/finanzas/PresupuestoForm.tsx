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

const presupuestoSchema = z.object({
  rubro: z.string().min(1, "El rubro es requerido").max(50, "Máximo 50 caracteres"),
  monto_planeado: z.number().min(1, "El monto debe ser mayor a 0").max(10000000, "Monto máximo excedido"),
  torneo_id: z.string().uuid("Selecciona un torneo válido"),
});

type PresupuestoFormData = z.infer<typeof presupuestoSchema>;

interface PresupuestoFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  torneos: Array<{ id: string; nombre: string }>;
  presupuesto?: any;
}

export function PresupuestoForm({ open, onOpenChange, onSuccess, torneos, presupuesto }: PresupuestoFormProps) {
  const [loading, setLoading] = useState(false);

  const form = useForm<PresupuestoFormData>({
    resolver: zodResolver(presupuestoSchema),
    defaultValues: presupuesto ? {
      rubro: presupuesto.rubro || "",
      monto_planeado: presupuesto.monto_planeado || 0,
      torneo_id: presupuesto.torneo_id || "",
    } : {
      rubro: "Operación",
      monto_planeado: 0,
      torneo_id: "",
    },
  });

  const onSubmit = async (data: PresupuestoFormData) => {
    setLoading(true);
    try {
      if (presupuesto) {
        const { error } = await supabase
          .from("presupuestos")
          .update({
            rubro: data.rubro,
            monto_planeado: data.monto_planeado,
            torneo_id: data.torneo_id,
          })
          .eq("id", presupuesto.id);

        if (error) throw error;
        toast.success("Presupuesto actualizado exitosamente");
      } else {
        const { error } = await supabase
          .from("presupuestos")
          .insert({
            rubro: data.rubro,
            monto_planeado: data.monto_planeado,
            torneo_id: data.torneo_id,
          });

        if (error) throw error;
        toast.success("Presupuesto creado exitosamente");
      }

      onSuccess();
      onOpenChange(false);
      form.reset();
    } catch (error: any) {
      console.error("Error al guardar presupuesto:", error);
      toast.error(error.message || "Error al guardar el presupuesto");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{presupuesto ? "Editar" : "Crear"} Presupuesto</DialogTitle>
          <DialogDescription>
            {presupuesto ? "Actualiza" : "Define"} el presupuesto para un rubro específico
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="rubro"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rubro</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona el rubro" />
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
              name="monto_planeado"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Monto Planeado (MXN)</FormLabel>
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

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
                Cancelar
              </Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {presupuesto ? "Actualizar" : "Crear"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
