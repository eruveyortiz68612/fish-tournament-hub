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
 import { Switch } from "@/components/ui/switch";
 import { toast } from "sonner";
 import { Loader2 } from "lucide-react";
 
 // Mexican Banks catalog
 export const BANCOS_MEXICANOS = [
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
   "Multiva",
   "Banbajío",
   "Bansi",
   "Compartamos",
   "Banco del Bienestar",
   "Otro",
 ];
 
 // CLABE validation with checksum verification
 const validateClabe = (clabe: string): boolean => {
   if (!/^\d{18}$/.test(clabe)) return false;
   
   const weights = [3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7];
   let sum = 0;
   
   for (let i = 0; i < 17; i++) {
     const digit = parseInt(clabe[i], 10);
     const weighted = (digit * weights[i]) % 10;
     sum += weighted;
   }
   
   const checkDigit = (10 - (sum % 10)) % 10;
   return checkDigit === parseInt(clabe[17], 10);
 };
 
 const beneficiarioSchema = z.object({
   alias: z.string().min(1, "El alias es requerido").max(50, "Máximo 50 caracteres"),
   nombre_completo: z.string().min(1, "El nombre es requerido").max(150, "Máximo 150 caracteres"),
   banco: z.string().min(1, "Selecciona un banco"),
   clabe: z.string()
     .length(18, "La CLABE debe tener exactamente 18 dígitos")
     .regex(/^\d+$/, "La CLABE solo puede contener números")
     .refine(validateClabe, "CLABE inválida (dígito verificador incorrecto)"),
   rfc: z.string().max(13, "Máximo 13 caracteres").optional().or(z.literal("")),
   email: z.string().email("Email inválido").optional().or(z.literal("")),
   telefono: z.string().max(15, "Máximo 15 caracteres").optional().or(z.literal("")),
   activo: z.boolean(),
 });
 
 type BeneficiarioFormData = z.infer<typeof beneficiarioSchema>;
 
 interface BeneficiarioFormProps {
   open: boolean;
   onOpenChange: (open: boolean) => void;
   onSuccess: () => void;
   beneficiario?: any;
 }
 
 export function BeneficiarioForm({ open, onOpenChange, onSuccess, beneficiario }: BeneficiarioFormProps) {
   const [loading, setLoading] = useState(false);
 
   const form = useForm<BeneficiarioFormData>({
     resolver: zodResolver(beneficiarioSchema),
     defaultValues: beneficiario ? {
       alias: beneficiario.alias || "",
       nombre_completo: beneficiario.nombre_completo || "",
       banco: beneficiario.banco || "",
       clabe: beneficiario.clabe || "",
       rfc: beneficiario.rfc || "",
       email: beneficiario.email || "",
       telefono: beneficiario.telefono || "",
       activo: beneficiario.activo ?? true,
     } : {
       alias: "",
       nombre_completo: "",
       banco: "",
       clabe: "",
       rfc: "",
       email: "",
       telefono: "",
       activo: true,
     },
   });
 
   useEffect(() => {
     if (open) {
       form.reset(beneficiario ? {
         alias: beneficiario.alias || "",
         nombre_completo: beneficiario.nombre_completo || "",
         banco: beneficiario.banco || "",
         clabe: beneficiario.clabe || "",
         rfc: beneficiario.rfc || "",
         email: beneficiario.email || "",
         telefono: beneficiario.telefono || "",
         activo: beneficiario.activo ?? true,
       } : {
         alias: "",
         nombre_completo: "",
         banco: "",
         clabe: "",
         rfc: "",
         email: "",
         telefono: "",
         activo: true,
       });
     }
   }, [open, beneficiario, form]);
 
   const onSubmit = async (data: BeneficiarioFormData) => {
     setLoading(true);
     try {
       const { data: { user } } = await supabase.auth.getUser();
       if (!user) throw new Error("Usuario no autenticado");
 
       if (beneficiario) {
         const { error } = await supabase
           .from("beneficiarios")
           .update({
             alias: data.alias,
             nombre_completo: data.nombre_completo,
             banco: data.banco,
             clabe: data.clabe,
             rfc: data.rfc || null,
             email: data.email || null,
             telefono: data.telefono || null,
             activo: data.activo,
           })
           .eq("id", beneficiario.id);
 
         if (error) throw error;
         toast.success("Beneficiario actualizado exitosamente");
       } else {
         const { error } = await supabase
           .from("beneficiarios")
           .insert({
             alias: data.alias,
             nombre_completo: data.nombre_completo,
             banco: data.banco,
             clabe: data.clabe,
             rfc: data.rfc || null,
             email: data.email || null,
             telefono: data.telefono || null,
             activo: data.activo,
             created_by: user.id,
           });
 
         if (error) {
           if (error.code === "23505") {
             throw new Error("Ya existe un beneficiario con ese alias");
           }
           throw error;
         }
         toast.success("Beneficiario registrado exitosamente");
       }
 
       onSuccess();
       onOpenChange(false);
     } catch (error: any) {
       console.error("Error al guardar beneficiario:", error);
       toast.error(error.message || "Error al guardar el beneficiario");
     } finally {
       setLoading(false);
     }
   };
 
   return (
     <Dialog open={open} onOpenChange={onOpenChange}>
       <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
         <DialogHeader>
           <DialogTitle>{beneficiario ? "Editar" : "Nuevo"} Beneficiario</DialogTitle>
           <DialogDescription>
             {beneficiario ? "Actualiza" : "Registra"} los datos de la cuenta bancaria del beneficiario
           </DialogDescription>
         </DialogHeader>
 
         <Form {...form}>
           <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
             <FormField
               control={form.control}
               name="alias"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Alias *</FormLabel>
                   <FormControl>
                     <Input placeholder="Nombre corto para identificar (ej: Proveedor Hielo)" {...field} maxLength={50} />
                   </FormControl>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <FormField
               control={form.control}
               name="nombre_completo"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Nombre Completo *</FormLabel>
                   <FormControl>
                     <Input placeholder="Nombre legal del beneficiario" {...field} maxLength={150} />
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
                   <FormLabel>Banco *</FormLabel>
                   <Select onValueChange={field.onChange} value={field.value}>
                     <FormControl>
                       <SelectTrigger>
                         <SelectValue placeholder="Selecciona el banco" />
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
                   <FormLabel>CLABE *</FormLabel>
                   <FormControl>
                     <Input 
                       placeholder="18 dígitos" 
                       {...field} 
                       maxLength={18}
                       onChange={(e) => {
                         const value = e.target.value.replace(/\D/g, '');
                         field.onChange(value);
                       }}
                     />
                   </FormControl>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <FormField
               control={form.control}
               name="rfc"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>RFC (Opcional)</FormLabel>
                   <FormControl>
                     <Input placeholder="RFC del beneficiario" {...field} maxLength={13} />
                   </FormControl>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <div className="grid grid-cols-2 gap-4">
               <FormField
                 control={form.control}
                 name="email"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Email (Opcional)</FormLabel>
                     <FormControl>
                       <Input type="email" placeholder="correo@ejemplo.com" {...field} />
                     </FormControl>
                     <FormMessage />
                   </FormItem>
                 )}
               />
 
               <FormField
                 control={form.control}
                 name="telefono"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Teléfono (Opcional)</FormLabel>
                     <FormControl>
                       <Input placeholder="10 dígitos" {...field} maxLength={15} />
                     </FormControl>
                     <FormMessage />
                   </FormItem>
                 )}
               />
             </div>
 
             {beneficiario && (
               <FormField
                 control={form.control}
                 name="activo"
                 render={({ field }) => (
                   <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                     <div className="space-y-0.5">
                       <FormLabel>Activo</FormLabel>
                       <p className="text-sm text-muted-foreground">
                         Desactiva para ocultar de las listas sin eliminar
                       </p>
                     </div>
                     <FormControl>
                       <Switch
                         checked={field.value}
                         onCheckedChange={field.onChange}
                       />
                     </FormControl>
                   </FormItem>
                 )}
               />
             )}
 
             <DialogFooter>
               <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
                 Cancelar
               </Button>
               <Button type="submit" disabled={loading}>
                 {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                 {beneficiario ? "Actualizar" : "Guardar"}
               </Button>
             </DialogFooter>
           </form>
         </Form>
       </DialogContent>
     </Dialog>
   );
 }