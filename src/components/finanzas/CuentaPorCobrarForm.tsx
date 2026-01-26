import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Upload } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

const formSchema = z.object({
  concepto: z.string().min(1, "El concepto es requerido"),
  monto: z.string().min(1, "El monto es requerido"),
  deudor: z.string().min(1, "El deudor es requerido"),
  fecha_programada: z.date({ required_error: "La fecha es requerida" }),
  estado: z.string().default("PENDIENTE"),
  referencia: z.string().optional(),
  notas: z.string().optional(),
});

interface CuentaPorCobrarFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  torneosActivos: any[];
  cuenta?: any;
}

export function CuentaPorCobrarForm({ open, onOpenChange, onSuccess, torneosActivos, cuenta }: CuentaPorCobrarFormProps) {
  const [uploading, setUploading] = useState(false);
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);
  const [selectedTorneoId, setSelectedTorneoId] = useState<string>(torneosActivos.length > 0 ? torneosActivos[0].id : "");

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      concepto: "",
      monto: "",
      deudor: "",
      estado: "PENDIENTE",
      referencia: "",
      notas: "",
    },
  });

  useEffect(() => {
    if (cuenta) {
      form.reset({
        concepto: cuenta.concepto || "",
        monto: cuenta.monto ? (cuenta.monto / 100).toString() : "", // Convert from cents to pesos
        deudor: cuenta.deudor || "",
        fecha_programada: cuenta.fecha_programada ? new Date(cuenta.fecha_programada) : undefined,
        estado: cuenta.estado || "PENDIENTE",
        referencia: cuenta.referencia || "",
        notas: cuenta.notas || "",
      });
      setSelectedTorneoId(cuenta.torneo_id || (torneosActivos.length > 0 ? torneosActivos[0].id : ""));
    } else {
      form.reset({
        concepto: "",
        monto: "",
        deudor: "",
        estado: "PENDIENTE",
        referencia: "",
        notas: "",
      });
      setSelectedTorneoId(torneosActivos.length > 0 ? torneosActivos[0].id : "");
    }
  }, [cuenta, form, torneosActivos]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setComprobanteFile(e.target.files[0]);
    }
  };

  const uploadComprobante = async (file: File) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError, data } = await supabase.storage
      .from('comprobantes')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabase.storage
      .from('comprobantes')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (torneosActivos.length === 0) {
      toast.error("No hay torneo activo");
      return;
    }

    const torneoId = selectedTorneoId || torneosActivos[0].id;

    try {
      setUploading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No hay usuario autenticado");

      let comprobanteUrl = cuenta?.comprobante_url || null;
      
      if (comprobanteFile) {
        comprobanteUrl = await uploadComprobante(comprobanteFile);
      }

      // Convert pesos to cents for storage
      const montoEnCentavos = Math.round(parseFloat(values.monto) * 100);

      const dataToSave = {
        torneo_id: torneoId,
        concepto: values.concepto,
        monto: montoEnCentavos,
        deudor: values.deudor,
        fecha_programada: format(values.fecha_programada, 'yyyy-MM-dd'),
        estado: values.estado,
        referencia: values.referencia || null,
        comprobante_url: comprobanteUrl,
        notas: values.notas || null,
        created_by: user.id,
        ...(cuenta?.id && cuenta.estado === 'PENDIENTE' && values.estado === 'COBRADO' ? {
          fecha_cobrado: new Date().toISOString()
        } : {})
      };

      if (cuenta) {
        const { error } = await supabase
          .from("cuentas_por_cobrar")
          .update(dataToSave)
          .eq("id", cuenta.id);
        if (error) throw error;
        toast.success("Cuenta por cobrar actualizada");
      } else {
        const { error } = await supabase
          .from("cuentas_por_cobrar")
          .insert([dataToSave]);
        if (error) throw error;
        toast.success("Cuenta por cobrar registrada");
      }

      form.reset();
      setComprobanteFile(null);
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || "Error al guardar");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{cuenta ? "Editar" : "Registrar"} Cuenta por Cobrar</DialogTitle>
        </DialogHeader>
        {torneosActivos.length === 0 ? (
          <p className="text-destructive">No hay torneo activo. Por favor, activa un torneo primero.</p>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {torneosActivos.length > 1 ? (
                <div className="space-y-2">
                  <FormLabel>Torneo</FormLabel>
                  <Select value={selectedTorneoId} onValueChange={setSelectedTorneoId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona el torneo" />
                    </SelectTrigger>
                    <SelectContent>
                      {torneosActivos.map((torneo) => (
                        <SelectItem key={torneo.id} value={torneo.id}>
                          {torneo.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="p-3 bg-muted rounded-md">
                  <p className="text-sm font-medium">Torneo: {torneosActivos[0]?.nombre}</p>
                </div>
              )}

              <FormField
                control={form.control}
                name="concepto"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Concepto</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej: Inscripción equipo X" {...field} />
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
                    <FormLabel>Monto</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="0" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="deudor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Deudor</FormLabel>
                    <FormControl>
                      <Input placeholder="Nombre del deudor" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="fecha_programada"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Fecha Programada</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant={"outline"}
                            className="w-full pl-3 text-left font-normal"
                          >
                            {field.value ? (
                              format(field.value, "PPP", { locale: es })
                            ) : (
                              <span>Selecciona una fecha</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="estado"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estado</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona estado" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="PENDIENTE">Pendiente</SelectItem>
                        <SelectItem value="COBRADO">Cobrado</SelectItem>
                        <SelectItem value="CANCELADO">Cancelado</SelectItem>
                      </SelectContent>
                    </Select>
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
                      <Input placeholder="Número de referencia" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div>
                <FormLabel>Comprobante (Opcional)</FormLabel>
                <div className="mt-2">
                  <Input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                  />
                  {cuenta?.comprobante_url && !comprobanteFile && (
                    <a href={cuenta.comprobante_url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline mt-2 inline-block">
                      Ver comprobante actual
                    </a>
                  )}
                </div>
              </div>

              <FormField
                control={form.control}
                name="notas"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notas (Opcional)</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Notas adicionales" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
                  Cancelar
                </Button>
                <Button type="submit" disabled={uploading} className="flex-1">
                  {uploading ? "Guardando..." : cuenta ? "Actualizar" : "Registrar"}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
