 import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
 import { Loader2, Upload, X, UserPlus } from "lucide-react";
 import { BANCOS_MEXICANOS } from "./BeneficiarioForm";

const pagoSchema = z.object({
  concepto: z.string().min(1, "El concepto es requerido").max(200, "Máximo 200 caracteres"),
  monto: z.number().min(1, "El monto debe ser mayor a 0").max(10000000, "Monto máximo excedido"),
  beneficiario: z.string().min(1, "El beneficiario es requerido").max(100, "Máximo 100 caracteres"),
  cuenta_destino: z.string().max(50, "Máximo 50 caracteres").optional(),
  referencia: z.string().max(100, "Máximo 100 caracteres").optional(),
  torneo_id: z.string().uuid("Selecciona un torneo válido"),
  fecha_programada: z.string().min(1, "La fecha es requerida"),
  notas: z.string().max(500, "Máximo 500 caracteres").optional(),
 });
 
 interface Beneficiario {
   id: string;
   alias: string;
   nombre_completo: string;
   banco: string;
   clabe: string;
   activo: boolean;
 }
 
 const maskClabe = (clabe: string) => {
   if (!clabe || clabe.length < 4) return clabe;
   return `****${clabe.slice(-4)}`;
 };

type PagoFormData = z.infer<typeof pagoSchema>;

interface PagoFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  torneosActivos: any[];
  pago?: any;
}

export function PagoForm({ open, onOpenChange, onSuccess, torneosActivos, pago }: PagoFormProps) {
  const [loading, setLoading] = useState(false);
  const [comprobante, setComprobante] = useState<File | null>(null);
  const [comprobanteUrl, setComprobanteUrl] = useState<string | null>(pago?.comprobante_url || null);
   const [beneficiarios, setBeneficiarios] = useState<Beneficiario[]>([]);
   const [selectedBeneficiarioId, setSelectedBeneficiarioId] = useState<string>("");

  // Get first active tournament as default
  const defaultTorneoId = torneosActivos.length > 0 ? torneosActivos[0].id : "";

  const form = useForm<PagoFormData>({
    resolver: zodResolver(pagoSchema),
    defaultValues: pago ? {
      concepto: pago.concepto || "",
      monto: (pago.monto || 0) / 100, // Convert from cents to pesos for display
      beneficiario: pago.beneficiario || "",
      cuenta_destino: pago.cuenta_destino || "",
      referencia: pago.referencia || "",
      torneo_id: pago.torneo_id || defaultTorneoId,
      fecha_programada: pago.fecha_programada || new Date().toISOString().split('T')[0],
      notas: pago.notas || "",
    } : {
      concepto: "",
      monto: 0,
      beneficiario: "",
      cuenta_destino: "",
      referencia: "",
      torneo_id: defaultTorneoId,
      fecha_programada: new Date().toISOString().split('T')[0],
      notas: "",
    },
  });
 
   // Fetch beneficiarios when dialog opens
   useEffect(() => {
     if (open) {
       fetchBeneficiarios();
       setSelectedBeneficiarioId("");
     }
   }, [open]);
 
   const fetchBeneficiarios = async () => {
     try {
       const { data, error } = await supabase
         .from("beneficiarios")
         .select("id, alias, nombre_completo, banco, clabe, activo")
         .eq("activo", true)
         .order("alias", { ascending: true });
 
       if (error) throw error;
       setBeneficiarios(data || []);
     } catch (error) {
       console.error("Error fetching beneficiarios:", error);
     }
   };
 
   const handleBeneficiarioSelect = (beneficiarioId: string) => {
     setSelectedBeneficiarioId(beneficiarioId);
     if (beneficiarioId === "manual") {
       form.setValue("beneficiario", "");
       form.setValue("cuenta_destino", "");
       return;
     }
     
     const beneficiario = beneficiarios.find(b => b.id === beneficiarioId);
     if (beneficiario) {
       form.setValue("beneficiario", beneficiario.nombre_completo);
       form.setValue("cuenta_destino", beneficiario.clabe);
     }
   };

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

  const onSubmit = async (data: PagoFormData) => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuario no autenticado");

      let comprobanteUrlFinal = comprobanteUrl;
      if (comprobante) {
        comprobanteUrlFinal = await uploadComprobante();
      }

      // Convert pesos to cents for storage
      const montoEnCentavos = Math.round(data.monto * 100);

      if (pago) {
        const { error } = await supabase
          .from("pagos")
          .update({
            concepto: data.concepto,
            monto: montoEnCentavos,
            beneficiario: data.beneficiario,
            cuenta_destino: data.cuenta_destino || null,
            referencia: data.referencia || null,
            torneo_id: data.torneo_id,
            fecha_programada: data.fecha_programada,
            notas: data.notas || null,
            comprobante_url: comprobanteUrlFinal,
          })
          .eq("id", pago.id);

        if (error) throw error;
        toast.success("Pago actualizado exitosamente");
      } else {
        const { error } = await supabase
          .from("pagos")
          .insert({
            concepto: data.concepto,
            monto: montoEnCentavos,
            beneficiario: data.beneficiario,
            cuenta_destino: data.cuenta_destino || null,
            referencia: data.referencia || null,
            torneo_id: data.torneo_id,
            fecha_programada: data.fecha_programada,
            notas: data.notas || null,
            comprobante_url: comprobanteUrlFinal,
            created_by: user.id,
            estado: 'PENDIENTE',
          });

        if (error) throw error;
        toast.success("Pago registrado exitosamente");
      }

      onSuccess();
      onOpenChange(false);
      form.reset();
      setComprobante(null);
      setComprobanteUrl(null);
    } catch (error: any) {
      console.error("Error al guardar pago:", error);
      toast.error(error.message || "Error al guardar el pago");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{pago ? "Editar" : "Registrar"} Pago</DialogTitle>
          <DialogDescription>
            {pago ? "Actualiza" : "Completa"} la información del pago a realizar
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
             {/* Beneficiario Selector */}
             {beneficiarios.length > 0 && (
               <div className="space-y-2">
                 <FormLabel>Beneficiario Guardado</FormLabel>
                 <Select value={selectedBeneficiarioId} onValueChange={handleBeneficiarioSelect}>
                   <SelectTrigger>
                     <SelectValue placeholder="Selecciona un beneficiario guardado o captura manualmente" />
                   </SelectTrigger>
                   <SelectContent>
                     <SelectItem value="manual">
                       <span className="flex items-center gap-2">
                         <UserPlus className="h-4 w-4" />
                         Capturar manualmente
                       </span>
                     </SelectItem>
                     {beneficiarios.map((b) => (
                       <SelectItem key={b.id} value={b.id}>
                         <span className="flex items-center gap-2">
                           🏦 {b.alias} - {b.banco} {maskClabe(b.clabe)}
                         </span>
                       </SelectItem>
                     ))}
                   </SelectContent>
                 </Select>
                 <p className="text-xs text-muted-foreground">
                   Al seleccionar se autocompletan los campos de beneficiario y cuenta destino
                 </p>
               </div>
             )}
 
            <FormField
              control={form.control}
              name="concepto"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Concepto</FormLabel>
                  <FormControl>
                    <Input placeholder="Pago a proveedor, premio, etc." {...field} maxLength={200} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="beneficiario"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Beneficiario</FormLabel>
                  <FormControl>
                    <Input placeholder="Nombre del beneficiario" {...field} maxLength={100} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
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
                name="fecha_programada"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha Programada</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="cuenta_destino"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cuenta Destino (Opcional)</FormLabel>
                  <FormControl>
                    <Input placeholder="CLABE o número de cuenta" {...field} maxLength={50} />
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
                    <Input placeholder="Folio, número de factura, etc." {...field} maxLength={100} />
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
              name="notas"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notas (Opcional)</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Información adicional sobre el pago" 
                      {...field} 
                      maxLength={500}
                      rows={3}
                    />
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
                {pago ? "Actualizar" : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
