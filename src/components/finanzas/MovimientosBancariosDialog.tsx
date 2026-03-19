import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, ArrowDownLeft, Check, X, RefreshCw } from "lucide-react";
 
 interface Movimiento {
   id: string;
   fecha: string;
   concepto: string;
   referencia: string | null;
   monto: number;
   saldo: number | null;
   conciliado: boolean | null;
   registro_conciliado_tipo: string | null;
 }
 
 interface MovimientosBancariosDialogProps {
   open: boolean;
   onOpenChange: (open: boolean) => void;
   cuentaId: string | null;
 }
 
 export function MovimientosBancariosDialog({ open, onOpenChange, cuentaId }: MovimientosBancariosDialogProps) {
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [cuentaNombre, setCuentaNombre] = useState("");
 
   useEffect(() => {
     if (open && cuentaId) {
       fetchMovimientos();
     }
   }, [open, cuentaId]);
 
   const fetchMovimientos = async () => {
     if (!cuentaId) return;
     
     setLoading(true);
     try {
       // Fetch cuenta name
       const { data: cuentaData } = await supabase
         .from("cuentas_bancarias")
         .select("nombre")
         .eq("id", cuentaId)
         .single();
       
       if (cuentaData) {
         setCuentaNombre(cuentaData.nombre);
       }
 
       // Fetch movimientos
       const { data, error } = await supabase
         .from("movimientos_bancarios")
         .select("*")
         .eq("cuenta_bancaria_id", cuentaId)
         .order("fecha", { ascending: false })
         .limit(100);
 
       if (error) throw error;
       setMovimientos(data || []);
     } catch (error: any) {
       toast.error("Error al cargar movimientos");
     } finally {
       setLoading(false);
     }
   };
 
   const formatCurrency = (amount: number) => {
     return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount / 100);
   };
 
   const formatDate = (dateStr: string) => {
     return new Date(dateStr).toLocaleDateString("es-MX", {
       day: "numeric",
       month: "short",
       year: "numeric",
     });
   };
 
  const handleSyncFromSTP = async () => {
    if (!cuentaId) return;
    setSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke("stp-consulta-movimientos", {
        body: { cuenta_bancaria_id: cuentaId },
      });
      if (error) throw error;
      toast.success(`${data?.nuevos_registrados || 0} nuevos movimientos sincronizados`);
      fetchMovimientos();
    } catch {
      toast.error("Error al sincronizar movimientos desde STP");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Movimientos Bancarios - {cuentaNombre}</DialogTitle>
            <Button variant="outline" size="sm" onClick={handleSyncFromSTP} disabled={syncing}>
              <RefreshCw className={`h-3 w-3 mr-1 ${syncing ? "animate-spin" : ""}`} />
              Sincronizar STP
            </Button>
          </div>
        </DialogHeader>
 
         <div className="overflow-auto flex-1">
           {loading ? (
             <div className="py-8 text-center text-muted-foreground">
               Cargando movimientos...
             </div>
           ) : movimientos.length === 0 ? (
             <div className="py-8 text-center text-muted-foreground">
               No hay movimientos registrados para esta cuenta.
             </div>
           ) : (
             <Table>
               <TableHeader>
                 <TableRow>
                   <TableHead>Fecha</TableHead>
                   <TableHead>Concepto</TableHead>
                   <TableHead>Referencia</TableHead>
                   <TableHead className="text-right">Monto</TableHead>
                   <TableHead className="text-right">Saldo</TableHead>
                   <TableHead className="text-center">Conciliado</TableHead>
                 </TableRow>
               </TableHeader>
               <TableBody>
                 {movimientos.map((mov) => (
                   <TableRow key={mov.id}>
                     <TableCell className="whitespace-nowrap">
                       {formatDate(mov.fecha)}
                     </TableCell>
                     <TableCell className="max-w-[200px] truncate">
                       {mov.concepto}
                     </TableCell>
                     <TableCell className="text-muted-foreground text-sm">
                       {mov.referencia || "-"}
                     </TableCell>
                     <TableCell className="text-right whitespace-nowrap">
                       <div className="flex items-center justify-end gap-1">
                         {mov.monto > 0 ? (
                           <ArrowDownLeft className="h-4 w-4 text-success" />
                         ) : (
                           <ArrowUpRight className="h-4 w-4 text-destructive" />
                         )}
                         <span className={mov.monto > 0 ? "text-success" : "text-destructive"}>
                           {formatCurrency(Math.abs(mov.monto))}
                         </span>
                       </div>
                     </TableCell>
                     <TableCell className="text-right whitespace-nowrap font-medium">
                       {mov.saldo !== null ? formatCurrency(mov.saldo) : "-"}
                     </TableCell>
                     <TableCell className="text-center">
                       {mov.conciliado ? (
                         <Badge variant="default" className="bg-success">
                           <Check className="h-3 w-3 mr-1" />
                           {mov.registro_conciliado_tipo || "Sí"}
                         </Badge>
                       ) : (
                         <Badge variant="outline">
                           <X className="h-3 w-3 mr-1" />
                           No
                         </Badge>
                       )}
                     </TableCell>
                   </TableRow>
                 ))}
               </TableBody>
             </Table>
           )}
         </div>
       </DialogContent>
     </Dialog>
   );
 }