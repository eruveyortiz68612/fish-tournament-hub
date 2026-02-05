 import { useState, useEffect } from "react";
 import { supabase } from "@/integrations/supabase/client";
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
 import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
 import { Button } from "@/components/ui/button";
 import { Badge } from "@/components/ui/badge";
 import { Plus, Pencil, Power, PowerOff } from "lucide-react";
 import { toast } from "sonner";
 import { BeneficiarioForm } from "./BeneficiarioForm";
 
 export function BeneficiariosTab() {
   const [beneficiarios, setBeneficiarios] = useState<any[]>([]);
   const [loading, setLoading] = useState(true);
   const [dialogOpen, setDialogOpen] = useState(false);
   const [editingBeneficiario, setEditingBeneficiario] = useState<any>(null);
 
   const fetchBeneficiarios = async () => {
     setLoading(true);
     try {
       const { data, error } = await supabase
         .from("beneficiarios")
         .select("*")
         .order("alias", { ascending: true });
 
       if (error) throw error;
       setBeneficiarios(data || []);
     } catch (error: any) {
       console.error("Error fetching beneficiarios:", error);
       toast.error("Error al cargar beneficiarios");
     } finally {
       setLoading(false);
     }
   };
 
   useEffect(() => {
     fetchBeneficiarios();
   }, []);
 
   const handleEdit = (beneficiario: any) => {
     setEditingBeneficiario(beneficiario);
     setDialogOpen(true);
   };
 
   const handleNew = () => {
     setEditingBeneficiario(null);
     setDialogOpen(true);
   };
 
   const toggleActivo = async (beneficiario: any) => {
     try {
       const { error } = await supabase
         .from("beneficiarios")
         .update({ activo: !beneficiario.activo })
         .eq("id", beneficiario.id);
 
       if (error) throw error;
       toast.success(beneficiario.activo ? "Beneficiario desactivado" : "Beneficiario activado");
       fetchBeneficiarios();
     } catch (error: any) {
       toast.error("Error al actualizar estado");
     }
   };
 
   const maskClabe = (clabe: string) => {
     if (!clabe || clabe.length < 4) return clabe;
     return `****${clabe.slice(-4)}`;
   };
 
   if (loading) {
     return (
       <Card>
         <CardContent className="py-8">
           <p className="text-center text-muted-foreground">Cargando beneficiarios...</p>
         </CardContent>
       </Card>
     );
   }
 
   return (
     <>
       <Card>
         <CardHeader className="flex flex-row items-center justify-between">
           <div>
             <CardTitle>Catálogo de Beneficiarios</CardTitle>
             <CardDescription>Cuentas bancarias guardadas para pagos y transferencias</CardDescription>
           </div>
           <Button onClick={handleNew} size="sm">
             <Plus className="h-4 w-4 mr-2" />
             Nuevo Beneficiario
           </Button>
         </CardHeader>
         <CardContent>
           {beneficiarios.length === 0 ? (
             <div className="text-center py-8">
               <p className="text-muted-foreground mb-4">No hay beneficiarios registrados</p>
               <Button onClick={handleNew} variant="outline">
                 <Plus className="h-4 w-4 mr-2" />
                 Agregar primer beneficiario
               </Button>
             </div>
           ) : (
             <Table>
               <TableHeader>
                 <TableRow>
                   <TableHead>Alias</TableHead>
                   <TableHead>Nombre</TableHead>
                   <TableHead>Banco</TableHead>
                   <TableHead>CLABE</TableHead>
                   <TableHead>Estado</TableHead>
                   <TableHead className="text-right">Acciones</TableHead>
                 </TableRow>
               </TableHeader>
               <TableBody>
                 {beneficiarios.map((b) => (
                   <TableRow key={b.id} className={!b.activo ? "opacity-50" : ""}>
                     <TableCell className="font-medium">{b.alias}</TableCell>
                     <TableCell>{b.nombre_completo}</TableCell>
                     <TableCell>{b.banco}</TableCell>
                     <TableCell className="font-mono text-sm">{maskClabe(b.clabe)}</TableCell>
                     <TableCell>
                       <Badge variant={b.activo ? "default" : "secondary"}>
                         {b.activo ? "Activo" : "Inactivo"}
                       </Badge>
                     </TableCell>
                     <TableCell className="text-right">
                       <div className="flex justify-end gap-2">
                         <Button variant="ghost" size="icon" onClick={() => handleEdit(b)} title="Editar">
                           <Pencil className="h-4 w-4" />
                         </Button>
                         <Button 
                           variant="ghost" 
                           size="icon" 
                           onClick={() => toggleActivo(b)}
                           title={b.activo ? "Desactivar" : "Activar"}
                         >
                           {b.activo ? (
                             <PowerOff className="h-4 w-4 text-destructive" />
                           ) : (
                             <Power className="h-4 w-4 text-success" />
                           )}
                         </Button>
                       </div>
                     </TableCell>
                   </TableRow>
                 ))}
               </TableBody>
             </Table>
           )}
         </CardContent>
       </Card>
 
       <BeneficiarioForm
         open={dialogOpen}
         onOpenChange={setDialogOpen}
         onSuccess={fetchBeneficiarios}
         beneficiario={editingBeneficiario}
       />
     </>
   );
 }