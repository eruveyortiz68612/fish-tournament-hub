 import { useState, useEffect } from "react";
 import { supabase } from "@/integrations/supabase/client";
 import { toast } from "sonner";
 import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
 import { Button } from "@/components/ui/button";
 import { Badge } from "@/components/ui/badge";
 import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
 import { Check, X, ArrowRightLeft, Search, RefreshCw } from "lucide-react";
 import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
 
 interface Movimiento {
   id: string;
   fecha: string;
   concepto: string;
   referencia: string | null;
   monto: number;
   conciliado: boolean | null;
   cuenta_bancaria_id: string;
 }
 
 interface RegistroInterno {
   id: string;
   tipo: "ingreso" | "gasto";
   fecha: string;
   monto: number;
   concepto: string;
   referencia: string | null;
 }
 
 interface SugerenciaConciliacion {
   movimiento: Movimiento;
   registro: RegistroInterno;
   score: number;
 }
 
 interface CuentaBancaria {
   id: string;
   nombre: string;
 }
 
interface ConciliacionAutomaticaTabProps {
  torneoId?: string;
}

export function ConciliacionAutomaticaTab({ torneoId }: ConciliacionAutomaticaTabProps) {
   const [cuentas, setCuentas] = useState<CuentaBancaria[]>([]);
   const [selectedCuenta, setSelectedCuenta] = useState<string>("");
   const [sugerencias, setSugerencias] = useState<SugerenciaConciliacion[]>([]);
   const [loading, setLoading] = useState(false);
   const [processing, setProcessing] = useState<string | null>(null);
 
   useEffect(() => {
     fetchCuentas();
   }, []);
 
   const fetchCuentas = async () => {
     try {
       const { data, error } = await supabase
         .from("cuentas_bancarias")
         .select("id, nombre")
         .eq("activa", true)
         .order("nombre");
 
       if (error) throw error;
       setCuentas(data || []);
     } catch (error: any) {
       toast.error("Error al cargar cuentas");
     }
   };
 
   const buscarSugerencias = async () => {
     if (!selectedCuenta) {
       toast.error("Selecciona una cuenta bancaria");
       return;
     }
 
     setLoading(true);
     setSugerencias([]);
 
     try {
       // Fetch movimientos no conciliados
       const { data: movimientos, error: movError } = await supabase
         .from("movimientos_bancarios")
         .select("*")
         .eq("cuenta_bancaria_id", selectedCuenta)
         .eq("conciliado", false)
         .order("fecha", { ascending: false })
         .limit(50);
 
       if (movError) throw movError;
 
       // Fetch ingresos y gastos recientes
        let ingQ = supabase.from("ingresos").select("*").order("fecha", { ascending: false }).limit(100);
        let gasQ = supabase.from("gastos").select("*").order("fecha", { ascending: false }).limit(100);

        if (torneoId && torneoId !== "todos") {
          ingQ = ingQ.eq("torneo_id", torneoId);
          gasQ = gasQ.eq("torneo_id", torneoId);
        }

        const [ingresosRes, gastosRes] = await Promise.all([ingQ, gasQ]);
 
       const ingresos: RegistroInterno[] = (ingresosRes.data || []).map((i) => ({
         id: i.id,
         tipo: "ingreso" as const,
         fecha: i.fecha,
         monto: i.monto,
         concepto: i.origen,
         referencia: i.referencia,
       }));
 
       const gastos: RegistroInterno[] = (gastosRes.data || []).map((g) => ({
         id: g.id,
         tipo: "gasto" as const,
         fecha: g.fecha,
         monto: -g.monto, // Negative for expenses
         concepto: g.proveedor,
         referencia: null,
       }));
 
       const registros = [...ingresos, ...gastos];
 
       // Find matches
       const matches: SugerenciaConciliacion[] = [];
 
       for (const mov of movimientos || []) {
         for (const reg of registros) {
           const score = calculateMatchScore(mov, reg);
           if (score > 0.5) {
             matches.push({ movimiento: mov, registro: reg, score });
           }
         }
       }
 
       // Sort by score and keep best matches
       matches.sort((a, b) => b.score - a.score);
       
       // Remove duplicates (same movimiento or same registro)
       const seenMovimientos = new Set<string>();
       const seenRegistros = new Set<string>();
       const uniqueMatches = matches.filter((m) => {
         if (seenMovimientos.has(m.movimiento.id) || seenRegistros.has(m.registro.id)) {
           return false;
         }
         seenMovimientos.add(m.movimiento.id);
         seenRegistros.add(m.registro.id);
         return true;
       });
 
       setSugerencias(uniqueMatches.slice(0, 20));
 
       if (uniqueMatches.length === 0) {
         toast.info("No se encontraron coincidencias para conciliar");
       }
     } catch (error: any) {
       toast.error("Error al buscar coincidencias");
     } finally {
       setLoading(false);
     }
   };
 
   const calculateMatchScore = (mov: Movimiento, reg: RegistroInterno): number => {
     let score = 0;
 
     // Exact amount match (most important)
     if (Math.abs(mov.monto) === Math.abs(reg.monto)) {
       score += 0.5;
     } else if (Math.abs(Math.abs(mov.monto) - Math.abs(reg.monto)) < 100) {
       // Within $1 tolerance
       score += 0.3;
     }
 
     // Date proximity (±3 days)
     const movDate = new Date(mov.fecha);
     const regDate = new Date(reg.fecha);
     const daysDiff = Math.abs((movDate.getTime() - regDate.getTime()) / (1000 * 60 * 60 * 24));
     if (daysDiff <= 3) {
       score += 0.3 * (1 - daysDiff / 3);
     }
 
     // Reference match
     if (mov.referencia && reg.referencia) {
       const movRef = mov.referencia.toLowerCase();
       const regRef = reg.referencia.toLowerCase();
       if (movRef === regRef) {
         score += 0.2;
       } else if (movRef.includes(regRef) || regRef.includes(movRef)) {
         score += 0.1;
       }
     }
 
     // Sign match (income vs expense)
     if ((mov.monto > 0 && reg.monto > 0) || (mov.monto < 0 && reg.monto < 0)) {
       score += 0.1;
     }
 
     return score;
   };
 
   const aprobarConciliacion = async (sugerencia: SugerenciaConciliacion) => {
     setProcessing(sugerencia.movimiento.id);
     try {
       const { error } = await supabase
         .from("movimientos_bancarios")
         .update({
           conciliado: true,
           registro_conciliado_id: sugerencia.registro.id,
           registro_conciliado_tipo: sugerencia.registro.tipo,
         })
         .eq("id", sugerencia.movimiento.id);
 
       if (error) throw error;
 
       toast.success("Conciliación aprobada");
       setSugerencias((prev) => prev.filter((s) => s.movimiento.id !== sugerencia.movimiento.id));
     } catch (error: any) {
       toast.error("Error al aprobar conciliación");
     } finally {
       setProcessing(null);
     }
   };
 
   const rechazarSugerencia = (movimientoId: string) => {
     setSugerencias((prev) => prev.filter((s) => s.movimiento.id !== movimientoId));
   };
 
   const formatCurrency = (amount: number) => {
     return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Math.abs(amount) / 100);
   };
 
   const formatDate = (dateStr: string) => {
     return new Date(dateStr).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
   };
 
   return (
     <div className="space-y-4">
       <Card>
         <CardHeader>
           <CardTitle className="flex items-center gap-2">
             <ArrowRightLeft className="h-5 w-5" />
             Conciliación Automática
           </CardTitle>
           <CardDescription>
             Cruza los movimientos bancarios con los registros internos del sistema
           </CardDescription>
         </CardHeader>
         <CardContent className="space-y-4">
           <div className="flex gap-4 items-end">
             <div className="flex-1">
               <label className="text-sm font-medium mb-2 block">Cuenta Bancaria</label>
               <Select value={selectedCuenta} onValueChange={setSelectedCuenta}>
                 <SelectTrigger>
                   <SelectValue placeholder="Seleccionar cuenta" />
                 </SelectTrigger>
                 <SelectContent>
                   {cuentas.map((cuenta) => (
                     <SelectItem key={cuenta.id} value={cuenta.id}>
                       {cuenta.nombre}
                     </SelectItem>
                   ))}
                 </SelectContent>
               </Select>
             </div>
             <Button onClick={buscarSugerencias} disabled={loading || !selectedCuenta}>
               {loading ? (
                 <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
               ) : (
                 <Search className="h-4 w-4 mr-2" />
               )}
               Buscar Coincidencias
             </Button>
           </div>
         </CardContent>
       </Card>
 
       {sugerencias.length > 0 && (
         <Card>
           <CardHeader>
             <CardTitle>Sugerencias de Conciliación</CardTitle>
             <CardDescription>
               {sugerencias.length} coincidencias encontradas. Revisa y aprueba o rechaza cada una.
             </CardDescription>
           </CardHeader>
           <CardContent>
             <Table>
               <TableHeader>
                 <TableRow>
                   <TableHead>Movimiento Banco</TableHead>
                   <TableHead>Registro Sistema</TableHead>
                   <TableHead className="text-center">Confianza</TableHead>
                   <TableHead className="text-right">Acciones</TableHead>
                 </TableRow>
               </TableHeader>
               <TableBody>
                 {sugerencias.map((sug) => (
                   <TableRow key={sug.movimiento.id}>
                     <TableCell>
                       <div className="space-y-1">
                         <p className="font-medium">{formatDate(sug.movimiento.fecha)}</p>
                         <p className="text-sm text-muted-foreground truncate max-w-[200px]">
                           {sug.movimiento.concepto}
                         </p>
                         <p className={sug.movimiento.monto > 0 ? "text-success" : "text-destructive"}>
                           {sug.movimiento.monto > 0 ? "+" : "-"}{formatCurrency(sug.movimiento.monto)}
                         </p>
                       </div>
                     </TableCell>
                     <TableCell>
                       <div className="space-y-1">
                         <p className="font-medium">{formatDate(sug.registro.fecha)}</p>
                         <Badge variant={sug.registro.tipo === "ingreso" ? "default" : "secondary"}>
                           {sug.registro.tipo === "ingreso" ? "Ingreso" : "Gasto"}
                         </Badge>
                         <p className="text-sm text-muted-foreground truncate max-w-[200px]">
                           {sug.registro.concepto}
                         </p>
                         <p>{formatCurrency(sug.registro.monto)}</p>
                       </div>
                     </TableCell>
                     <TableCell className="text-center">
                       <Badge
                         variant={sug.score > 0.8 ? "default" : sug.score > 0.6 ? "secondary" : "outline"}
                       >
                         {Math.round(sug.score * 100)}%
                       </Badge>
                     </TableCell>
                     <TableCell className="text-right">
                       <div className="flex justify-end gap-2">
                         <Button
                           size="sm"
                           variant="default"
                           onClick={() => aprobarConciliacion(sug)}
                           disabled={processing === sug.movimiento.id}
                         >
                           <Check className="h-4 w-4" />
                         </Button>
                         <Button
                           size="sm"
                           variant="outline"
                           onClick={() => rechazarSugerencia(sug.movimiento.id)}
                         >
                           <X className="h-4 w-4" />
                         </Button>
                       </div>
                     </TableCell>
                   </TableRow>
                 ))}
               </TableBody>
             </Table>
           </CardContent>
         </Card>
       )}
     </div>
   );
 }