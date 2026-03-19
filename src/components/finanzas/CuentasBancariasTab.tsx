 import { useState, useEffect } from "react";
 import { supabase } from "@/integrations/supabase/client";
 import { toast } from "sonner";
 import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
 import { Button } from "@/components/ui/button";
 import { Badge } from "@/components/ui/badge";
 import { Plus, Pencil, Eye, Send, RefreshCw, Building2 } from "lucide-react";
 import { CuentaBancariaForm } from "./CuentaBancariaForm";
 import { MovimientosBancariosDialog } from "./MovimientosBancariosDialog";
 import { TransferenciaSPEIForm } from "./TransferenciaSPEIForm";
 import { Switch } from "@/components/ui/switch";
 
interface CuentaBancaria {
  id: string;
  nombre: string;
  banco: string;
  clabe: string;
  tipo: string;
  saldo_actual: number | null;
  activa: boolean | null;
  ultima_sincronizacion: string | null;
}
 
 export function CuentasBancariasTab() {
   const [cuentas, setCuentas] = useState<CuentaBancaria[]>([]);
   const [loading, setLoading] = useState(true);
   const [formOpen, setFormOpen] = useState(false);
   const [editingCuenta, setEditingCuenta] = useState<CuentaBancaria | null>(null);
   const [movimientosOpen, setMovimientosOpen] = useState(false);
   const [selectedCuentaId, setSelectedCuentaId] = useState<string | null>(null);
   const [transferenciaOpen, setTransferenciaOpen] = useState(false);
   const [selectedCuentaOrigen, setSelectedCuentaOrigen] = useState<CuentaBancaria | null>(null);
   const [syncing, setSyncing] = useState<string | null>(null);
 
   useEffect(() => {
     fetchCuentas();
   }, []);
 
   const fetchCuentas = async () => {
     setLoading(true);
     try {
       const { data, error } = await supabase
         .from("cuentas_bancarias")
         .select("*")
         .order("nombre");
 
       if (error) throw error;
       setCuentas(data || []);
     } catch (error: any) {
       toast.error("Error al cargar cuentas bancarias");
     } finally {
       setLoading(false);
     }
   };
 
   const handleEdit = (cuenta: CuentaBancaria) => {
     setEditingCuenta(cuenta);
     setFormOpen(true);
   };
 
   const handleFormClose = () => {
     setFormOpen(false);
     setEditingCuenta(null);
   };
 
   const handleViewMovimientos = (cuentaId: string) => {
     setSelectedCuentaId(cuentaId);
     setMovimientosOpen(true);
   };
 
   const handleTransferencia = (cuenta: CuentaBancaria) => {
     setSelectedCuentaOrigen(cuenta);
     setTransferenciaOpen(true);
   };
 
   const handleToggleActiva = async (cuenta: CuentaBancaria) => {
     try {
       const { error } = await supabase
         .from("cuentas_bancarias")
         .update({ activa: !cuenta.activa })
         .eq("id", cuenta.id);
 
       if (error) throw error;
       toast.success(cuenta.activa ? "Cuenta desactivada" : "Cuenta activada");
       fetchCuentas();
     } catch (error: any) {
       toast.error("Error al cambiar estado de la cuenta");
     }
   };
 
  const handleSyncMovimientos = async (cuentaId: string) => {
    setSyncing(cuentaId);
    try {
      // First sync saldo
      const { error: saldoError } = await supabase.functions.invoke("stp-consulta-saldo", {
        body: { cuenta_bancaria_id: cuentaId },
      });
      if (saldoError) console.warn("Error consultando saldo STP:", saldoError);

      // Then sync movimientos
      const { data, error } = await supabase.functions.invoke("stp-consulta-movimientos", {
        body: { cuenta_bancaria_id: cuentaId },
      });
      if (error) throw error;

      toast.success(
        `Sincronización completa: ${data?.enviadas || 0} enviadas, ${data?.recibidas || 0} recibidas, ${data?.nuevos_registrados || 0} nuevos registrados`
      );
      fetchCuentas();
    } catch (error: any) {
      toast.error("Error al sincronizar con STP: " + (error?.message || "Error desconocido"));
    } finally {
      setSyncing(null);
    }
  };
 
   const formatCurrency = (amount: number | null) => {
     if (amount === null) return "$0.00";
     return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount / 100);
   };
 
   const maskCLABE = (clabe: string) => {
     return `****${clabe.slice(-4)}`;
   };
 
   const formatDate = (dateStr: string | null) => {
     if (!dateStr) return "Nunca";
     return new Date(dateStr).toLocaleDateString("es-MX", {
       day: "numeric",
       month: "short",
       hour: "2-digit",
       minute: "2-digit",
     });
   };
 
   if (loading) {
     return (
       <Card>
         <CardContent className="py-8 text-center text-muted-foreground">
           Cargando cuentas bancarias...
         </CardContent>
       </Card>
     );
   }
 
   return (
     <div className="space-y-4">
       <div className="flex justify-between items-center">
         <h2 className="text-2xl font-bold">Cuentas Bancarias</h2>
         <Button onClick={() => setFormOpen(true)}>
           <Plus className="h-4 w-4 mr-2" />
           Agregar Cuenta
         </Button>
       </div>
 
       {cuentas.length === 0 ? (
         <Card>
           <CardContent className="py-12 text-center">
             <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
             <h3 className="text-lg font-semibold mb-2">No hay cuentas bancarias</h3>
             <p className="text-muted-foreground mb-4">
               Registra tu primera cuenta bancaria para empezar a gestionar transferencias.
             </p>
             <Button onClick={() => setFormOpen(true)}>
               <Plus className="h-4 w-4 mr-2" />
               Agregar Primera Cuenta
             </Button>
           </CardContent>
         </Card>
       ) : (
         <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
           {cuentas.map((cuenta) => (
             <Card key={cuenta.id} className={!cuenta.activa ? "opacity-60" : ""}>
               <CardHeader className="pb-3">
                 <div className="flex items-start justify-between">
                   <div className="flex items-center gap-2">
                     <Building2 className="h-5 w-5 text-primary" />
                     <CardTitle className="text-lg">{cuenta.nombre}</CardTitle>
                   </div>
                   <Switch
                     checked={cuenta.activa ?? true}
                     onCheckedChange={() => handleToggleActiva(cuenta)}
                   />
                 </div>
               </CardHeader>
               <CardContent className="space-y-4">
                 <div className="space-y-2">
                   <div className="flex justify-between text-sm">
                     <span className="text-muted-foreground">Banco:</span>
                     <span className="font-medium">{cuenta.banco}</span>
                   </div>
                   <div className="flex justify-between text-sm">
                     <span className="text-muted-foreground">CLABE:</span>
                     <span className="font-mono">{maskCLABE(cuenta.clabe)}</span>
                   </div>
                   <div className="flex justify-between text-sm">
                     <span className="text-muted-foreground">Tipo:</span>
                     <Badge variant="outline">{cuenta.tipo}</Badge>
                   </div>
                   <div className="flex justify-between text-sm">
                     <span className="text-muted-foreground">Saldo:</span>
                     <span className="font-bold text-lg">{formatCurrency(cuenta.saldo_actual)}</span>
                   </div>
                   <div className="flex justify-between text-sm">
                     <span className="text-muted-foreground">Sincronizado:</span>
                     <span className="text-xs">{formatDate(cuenta.ultima_sincronizacion)}</span>
                   </div>
                 </div>
 
                 <div className="flex flex-wrap gap-2 pt-2 border-t">
                   <Button
                     variant="outline"
                     size="sm"
                     onClick={() => handleViewMovimientos(cuenta.id)}
                   >
                     <Eye className="h-3 w-3 mr-1" />
                     Movimientos
                   </Button>
                   <Button
                     variant="outline"
                     size="sm"
                     onClick={() => handleTransferencia(cuenta)}
                     disabled={!cuenta.activa}
                   >
                     <Send className="h-3 w-3 mr-1" />
                     Transferir
                   </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleSyncMovimientos(cuenta.id)}
                    disabled={!!syncing}
                  >
                    <RefreshCw className={`h-3 w-3 mr-1 ${syncing === cuenta.id ? "animate-spin" : ""}`} />
                    Sincronizar
                  </Button>
                   <Button
                     variant="ghost"
                     size="sm"
                     onClick={() => handleEdit(cuenta)}
                   >
                     <Pencil className="h-3 w-3 mr-1" />
                     Editar
                   </Button>
                 </div>
               </CardContent>
             </Card>
           ))}
         </div>
       )}
 
       <CuentaBancariaForm
         open={formOpen}
         onOpenChange={handleFormClose}
         cuenta={editingCuenta}
         onSuccess={fetchCuentas}
       />
 
       <MovimientosBancariosDialog
         open={movimientosOpen}
         onOpenChange={setMovimientosOpen}
         cuentaId={selectedCuentaId}
       />
 
       <TransferenciaSPEIForm
         open={transferenciaOpen}
         onOpenChange={setTransferenciaOpen}
         cuentaOrigen={selectedCuentaOrigen}
         onSuccess={fetchCuentas}
       />
     </div>
   );
 }