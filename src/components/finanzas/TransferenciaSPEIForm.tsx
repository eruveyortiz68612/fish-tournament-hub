 import { useState, useEffect } from "react";
 import { useForm } from "react-hook-form";
 import { zodResolver } from "@hookform/resolvers/zod";
 import * as z from "zod";
 import { supabase } from "@/integrations/supabase/client";
 import { toast } from "sonner";
 import { Button } from "@/components/ui/button";
 import { Input } from "@/components/ui/input";
 import { Textarea } from "@/components/ui/textarea";
 import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
 import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
 import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
 import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
 import { Building2, Send, AlertTriangle } from "lucide-react";
 
 interface Beneficiario {
   id: string;
   alias: string;
   nombre_completo: string;
   banco: string;
   clabe: string;
 }
 
 interface CuentaBancaria {
   id: string;
   nombre: string;
   banco: string;
   clabe: string;
   saldo_actual: number | null;
   belvo_link_id?: string | null;
 }
 
 const formSchema = z.object({
   beneficiario_id: z.string().min(1, "Selecciona un beneficiario"),
   monto: z.number().min(1, "El monto debe ser mayor a 0"),
   concepto: z.string().min(3, "Mínimo 3 caracteres").max(40, "Máximo 40 caracteres"),
   referencia_numerica: z.string().max(7, "Máximo 7 dígitos").optional(),
 });
 
 type FormValues = z.infer<typeof formSchema>;
 
 interface TransferenciaSPEIFormProps {
   open: boolean;
   onOpenChange: (open: boolean) => void;
   cuentaOrigen: CuentaBancaria | null;
   onSuccess: () => void;
 }
 
 export function TransferenciaSPEIForm({ open, onOpenChange, cuentaOrigen, onSuccess }: TransferenciaSPEIFormProps) {
   const [loading, setLoading] = useState(false);
   const [beneficiarios, setBeneficiarios] = useState<Beneficiario[]>([]);
   const [selectedBeneficiario, setSelectedBeneficiario] = useState<Beneficiario | null>(null);
   const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
   const [formData, setFormData] = useState<FormValues | null>(null);
 
   const form = useForm<FormValues>({
     resolver: zodResolver(formSchema),
     defaultValues: {
       beneficiario_id: "",
       monto: 0,
       concepto: "",
       referencia_numerica: "",
     },
   });
 
   useEffect(() => {
     if (open) {
       fetchBeneficiarios();
       form.reset();
       setSelectedBeneficiario(null);
     }
   }, [open]);
 
   const fetchBeneficiarios = async () => {
     try {
       const { data, error } = await supabase
         .from("beneficiarios")
         .select("id, alias, nombre_completo, banco, clabe")
         .eq("activo", true)
         .order("alias");
 
       if (error) throw error;
       setBeneficiarios(data || []);
     } catch (error: any) {
       toast.error("Error al cargar beneficiarios");
     }
   };
 
   const handleBeneficiarioChange = (beneficiarioId: string) => {
     const ben = beneficiarios.find((b) => b.id === beneficiarioId);
     setSelectedBeneficiario(ben || null);
     form.setValue("beneficiario_id", beneficiarioId);
   };
 
   const onSubmit = (values: FormValues) => {
     setFormData(values);
     setConfirmDialogOpen(true);
   };
 
   const executeTransfer = async () => {
     if (!formData || !cuentaOrigen || !selectedBeneficiario) return;
 
     setLoading(true);
     try {
       const { data: { user } } = await supabase.auth.getUser();
       if (!user) throw new Error("No autenticado");
 
       // Create transfer record
       const { data: transferencia, error: insertError } = await supabase
         .from("transferencias_spei")
         .insert({
           cuenta_origen_id: cuentaOrigen.id,
           beneficiario_nombre: selectedBeneficiario.nombre_completo,
           beneficiario_clabe: selectedBeneficiario.clabe,
           monto: Math.round(formData.monto * 100),
           concepto: formData.concepto,
           referencia_numerica: formData.referencia_numerica || null,
           created_by: user.id,
           estado: "PENDIENTE",
         })
         .select()
         .single();
 
       if (insertError) throw insertError;
 
       // Try to execute via Belvo (if integration is active)
       if (cuentaOrigen.belvo_link_id) {
         try {
           const { error: funcError } = await supabase.functions.invoke("belvo-create-transfer", {
             body: { transferencia_id: transferencia.id },
           });
 
           if (funcError) {
             toast.warning("Transferencia guardada pero no ejecutada automáticamente. Ejecuta manualmente.");
           } else {
             toast.success("Transferencia SPEI ejecutada correctamente");
           }
         } catch {
           toast.warning("Transferencia guardada. Pendiente de ejecución manual.");
         }
       } else {
         toast.success("Transferencia registrada (sin conexión Belvo, ejecución manual requerida)");
       }
 
       onSuccess();
       onOpenChange(false);
       form.reset();
       setSelectedBeneficiario(null);
     } catch (error: any) {
       toast.error(error.message || "Error al crear transferencia");
     } finally {
       setLoading(false);
       setConfirmDialogOpen(false);
     }
   };
 
   const formatCurrency = (amount: number) => {
     return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);
   };
 
   const maskCLABE = (clabe: string) => `****${clabe.slice(-4)}`;
 
   return (
     <>
       <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent className="max-w-lg">
           <DialogHeader>
             <DialogTitle className="flex items-center gap-2">
               <Send className="h-5 w-5" />
               Nueva Transferencia SPEI
             </DialogTitle>
             {cuentaOrigen && (
               <DialogDescription>
                 Desde: {cuentaOrigen.nombre} ({cuentaOrigen.banco}) - Saldo: {formatCurrency((cuentaOrigen.saldo_actual || 0) / 100)}
               </DialogDescription>
             )}
           </DialogHeader>
 
           <Form {...form}>
             <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
               <FormField
                 control={form.control}
                 name="beneficiario_id"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Beneficiario</FormLabel>
                     <Select onValueChange={handleBeneficiarioChange} value={field.value}>
                       <FormControl>
                         <SelectTrigger>
                           <SelectValue placeholder="Seleccionar beneficiario" />
                         </SelectTrigger>
                       </FormControl>
                       <SelectContent>
                         {beneficiarios.map((ben) => (
                           <SelectItem key={ben.id} value={ben.id}>
                             <div className="flex items-center gap-2">
                               <Building2 className="h-4 w-4" />
                               <span>{ben.alias}</span>
                               <span className="text-muted-foreground text-xs">
                                 - {ben.banco} {maskCLABE(ben.clabe)}
                               </span>
                             </div>
                           </SelectItem>
                         ))}
                       </SelectContent>
                     </Select>
                     <FormMessage />
                   </FormItem>
                 )}
               />
 
               {selectedBeneficiario && (
                 <div className="bg-muted p-3 rounded-md text-sm space-y-1">
                   <p><strong>Nombre:</strong> {selectedBeneficiario.nombre_completo}</p>
                   <p><strong>Banco:</strong> {selectedBeneficiario.banco}</p>
                   <p><strong>CLABE:</strong> {selectedBeneficiario.clabe}</p>
                 </div>
               )}
 
               <FormField
                 control={form.control}
                 name="monto"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Monto (MXN)</FormLabel>
                     <FormControl>
                       <Input
                         type="number"
                         step="0.01"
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
                 name="concepto"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Concepto</FormLabel>
                     <FormControl>
                       <Textarea
                         placeholder="Descripción del pago"
                         maxLength={40}
                         {...field}
                       />
                     </FormControl>
                     <FormMessage />
                   </FormItem>
                 )}
               />
 
               <FormField
                 control={form.control}
                 name="referencia_numerica"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Referencia Numérica (opcional)</FormLabel>
                     <FormControl>
                       <Input
                         type="text"
                         maxLength={7}
                         placeholder="1234567"
                         {...field}
                       />
                     </FormControl>
                     <FormMessage />
                   </FormItem>
                 )}
               />
 
               <DialogFooter>
                 <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                   Cancelar
                 </Button>
                 <Button type="submit" disabled={loading}>
                   Revisar Transferencia
                 </Button>
               </DialogFooter>
             </form>
           </Form>
         </DialogContent>
       </Dialog>
 
       <AlertDialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
         <AlertDialogContent>
           <AlertDialogHeader>
             <AlertDialogTitle className="flex items-center gap-2">
               <AlertTriangle className="h-5 w-5 text-warning" />
               Confirmar Transferencia SPEI
             </AlertDialogTitle>
             <AlertDialogDescription asChild>
               <div className="space-y-3">
                 <p>Estás a punto de realizar la siguiente transferencia:</p>
                 <div className="bg-muted p-3 rounded-md space-y-2 text-sm">
                   <p><strong>De:</strong> {cuentaOrigen?.nombre}</p>
                   <p><strong>A:</strong> {selectedBeneficiario?.nombre_completo}</p>
                   <p><strong>CLABE:</strong> {selectedBeneficiario?.clabe}</p>
                   <p><strong>Monto:</strong> <span className="text-lg font-bold">{formatCurrency(formData?.monto || 0)}</span></p>
                   <p><strong>Concepto:</strong> {formData?.concepto}</p>
                 </div>
                 <p className="text-destructive font-semibold">
                   Esta acción no se puede deshacer.
                 </p>
               </div>
             </AlertDialogDescription>
           </AlertDialogHeader>
           <AlertDialogFooter>
             <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
             <AlertDialogAction onClick={executeTransfer} disabled={loading}>
               {loading ? "Procesando..." : "Confirmar y Ejecutar"}
             </AlertDialogAction>
           </AlertDialogFooter>
         </AlertDialogContent>
       </AlertDialog>
     </>
   );
 }