 import { useState } from "react";
 import { useForm } from "react-hook-form";
 import { zodResolver } from "@hookform/resolvers/zod";
 import * as z from "zod";
 import { supabase } from "@/integrations/supabase/client";
 import { toast } from "sonner";
 import { Button } from "@/components/ui/button";
 import { Input } from "@/components/ui/input";
 import { Label } from "@/components/ui/label";
 import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
 import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
 import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
 
 const BANCOS_MEXICANOS = [
   "BBVA México",
   "Banorte",
   "Santander",
   "Citibanamex",
   "HSBC",
   "Scotiabank",
   "Banco Azteca",
   "Inbursa",
   "Afirme",
   "Banregio",
   "BanCoppel",
   "Banco del Bajío",
   "Bancomext",
   "Banjército",
   "CI Banco",
   "Multiva",
   "Otro",
 ];
 
 // CLABE validation function with checksum
 const validateCLABE = (clabe: string): boolean => {
   if (!/^\d{18}$/.test(clabe)) return false;
   
   const weights = [3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7];
   let sum = 0;
   
   for (let i = 0; i < 17; i++) {
     const digit = parseInt(clabe[i], 10);
     const product = (digit * weights[i]) % 10;
     sum += product;
   }
   
   const checkDigit = (10 - (sum % 10)) % 10;
   return checkDigit === parseInt(clabe[17], 10);
 };
 
 const formSchema = z.object({
   nombre: z.string().min(3, "Mínimo 3 caracteres").max(100, "Máximo 100 caracteres"),
   banco: z.string().min(1, "Selecciona un banco"),
   clabe: z.string()
     .length(18, "La CLABE debe tener 18 dígitos")
     .regex(/^\d+$/, "Solo números")
     .refine(validateCLABE, "CLABE inválida (dígito verificador incorrecto)"),
   tipo: z.enum(["CHEQUES", "AHORRO"]),
   saldo_actual: z.number().optional(),
 });
 
 type FormValues = z.infer<typeof formSchema>;
 
 interface CuentaBancariaFormProps {
   open: boolean;
   onOpenChange: (open: boolean) => void;
   cuenta?: any;
   onSuccess: () => void;
 }
 
 export function CuentaBancariaForm({ open, onOpenChange, cuenta, onSuccess }: CuentaBancariaFormProps) {
   const [loading, setLoading] = useState(false);
 
   const form = useForm<FormValues>({
     resolver: zodResolver(formSchema),
     defaultValues: {
       nombre: cuenta?.nombre || "",
       banco: cuenta?.banco || "",
       clabe: cuenta?.clabe || "",
       tipo: cuenta?.tipo || "CHEQUES",
       saldo_actual: cuenta?.saldo_actual ? cuenta.saldo_actual / 100 : 0,
     },
   });
 
   const onSubmit = async (values: FormValues) => {
     setLoading(true);
     try {
       const dataToSave = {
         nombre: values.nombre,
         banco: values.banco,
         clabe: values.clabe,
         tipo: values.tipo,
         saldo_actual: Math.round((values.saldo_actual || 0) * 100),
       };
 
       if (cuenta?.id) {
         const { error } = await supabase
           .from("cuentas_bancarias")
           .update(dataToSave)
           .eq("id", cuenta.id);
         if (error) throw error;
         toast.success("Cuenta bancaria actualizada");
       } else {
         const { error } = await supabase
           .from("cuentas_bancarias")
           .insert(dataToSave);
         if (error) throw error;
         toast.success("Cuenta bancaria registrada");
       }
 
       onSuccess();
       onOpenChange(false);
       form.reset();
     } catch (error: any) {
       toast.error(error.message || "Error al guardar cuenta bancaria");
     } finally {
       setLoading(false);
     }
   };
 
   return (
     <Dialog open={open} onOpenChange={onOpenChange}>
       <DialogContent className="max-w-md">
         <DialogHeader>
           <DialogTitle>{cuenta ? "Editar Cuenta Bancaria" : "Nueva Cuenta Bancaria"}</DialogTitle>
         </DialogHeader>
         
         <Form {...form}>
           <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
             <FormField
               control={form.control}
               name="nombre"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Nombre / Alias de la Cuenta</FormLabel>
                   <FormControl>
                     <Input placeholder="Ej: Cuenta Principal BBVA" {...field} />
                   </FormControl>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <FormField
               control={form.control}
               name="banco"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Banco</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                     <FormControl>
                       <SelectTrigger>
                         <SelectValue placeholder="Seleccionar banco" />
                       </SelectTrigger>
                     </FormControl>
                     <SelectContent>
                       {BANCOS_MEXICANOS.map((banco) => (
                         <SelectItem key={banco} value={banco}>
                           {banco}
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
               name="clabe"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>CLABE Interbancaria</FormLabel>
                   <FormControl>
                     <Input 
                       placeholder="18 dígitos" 
                       maxLength={18}
                       {...field} 
                     />
                   </FormControl>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <FormField
               control={form.control}
               name="tipo"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Tipo de Cuenta</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                     <FormControl>
                       <SelectTrigger>
                         <SelectValue placeholder="Tipo de cuenta" />
                       </SelectTrigger>
                     </FormControl>
                     <SelectContent>
                       <SelectItem value="CHEQUES">Cheques</SelectItem>
                       <SelectItem value="AHORRO">Ahorro</SelectItem>
                     </SelectContent>
                   </Select>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <FormField
               control={form.control}
               name="saldo_actual"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Saldo Actual (MXN)</FormLabel>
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
 
             <DialogFooter>
               <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                 Cancelar
               </Button>
               <Button type="submit" disabled={loading}>
                 {loading ? "Guardando..." : cuenta ? "Actualizar" : "Guardar"}
               </Button>
             </DialogFooter>
           </form>
         </Form>
       </DialogContent>
     </Dialog>
   );
 }