import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, History, Plus, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { RefundDialog } from "./RefundDialog";

interface Reembolso {
  id: string;
  payment_intent: string;
  refund_id: string;
  monto: number;
  inscripcion_id: string | null;
  equipo_nombre: string | null;
  motivo: string;
  reason_stripe: string;
  procesado_por: string | null;
  created_at: string;
  status: string;
}

const REASON_LABELS: Record<string, string> = {
  duplicate: "Duplicado",
  fraudulent: "Fraudulento",
  requested_by_customer: "Solicitud cliente",
};

export function ReembolsosHistorial() {
  const [items, setItems] = useState<Reembolso[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualPi, setManualPi] = useState("");
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "stripe-refund-sync",
        { body: {} },
      );
      if (error) throw error;
      const updated = (data as any)?.updated ?? 0;
      const checked = (data as any)?.checked ?? 0;
      toast.success(
        updated > 0
          ? `Sincronizado: ${updated} de ${checked} reembolsos actualizados`
          : `Sin cambios (${checked} revisados)`,
      );
      await fetchData();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error sincronizando";
      toast.error(msg);
    } finally {
      setSyncing(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("reembolsos_log")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setItems(data || []);

      const userIds = Array.from(
        new Set((data || []).map((r) => r.procesado_por).filter(Boolean)),
      ) as string[];
      if (userIds.length > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("user_id, nombre, email")
          .in("user_id", userIds);
        const map: Record<string, string> = {};
        (profs || []).forEach((p: any) => {
          map[p.user_id] = p.nombre || p.email || p.user_id;
        });
        setProfilesMap(map);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error cargando reembolsos";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleStartManual = () => {
    const pi = manualPi.trim();
    if (!pi.startsWith("pi_")) {
      toast.error("El Payment Intent debe comenzar con 'pi_'");
      return;
    }
    setManualOpen(false);
    setRefundDialogOpen(true);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Historial de Reembolsos
            </CardTitle>
            <CardDescription>
              Registro auditable de todos los reembolsos procesados desde la app.
            </CardDescription>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSync}
              disabled={syncing || loading}
            >
              <RefreshCw className={`h-4 w-4 mr-1 ${syncing ? "animate-spin" : ""}`} />
              Sincronizar con Stripe
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setManualPi("");
                setManualOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-1" />
              Reembolsar por Payment Intent
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            No hay reembolsos registrados.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Equipo</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Razón</TableHead>
                  <TableHead>Motivo interno</TableHead>
                  <TableHead>Refund ID</TableHead>
                  <TableHead>Procesado por</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {new Date(r.created_at).toLocaleString("es-MX", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </TableCell>
                    <TableCell className="font-medium">
                      {r.equipo_nombre || "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      $
                      {(r.monto / 100).toLocaleString("es-MX", {
                        minimumFractionDigits: 2,
                      })}
                    </TableCell>
                    <TableCell>
                      {r.status === "succeeded" ? (
                        <Badge className="bg-success text-success-foreground text-xs">
                          Completado
                        </Badge>
                      ) : r.status === "failed" ? (
                        <Badge variant="destructive" className="text-xs">
                          Falló
                        </Badge>
                      ) : r.status === "canceled" ? (
                        <Badge variant="outline" className="text-xs">
                          Cancelado
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-warning text-warning text-xs">
                          Pendiente
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {REASON_LABELS[r.reason_stripe] || r.reason_stripe}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <span className="text-xs text-muted-foreground line-clamp-2">
                        {r.motivo}
                      </span>
                    </TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-1 rounded">
                        {r.refund_id}
                      </code>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.procesado_por
                        ? profilesMap[r.procesado_por] || "—"
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reembolsar por Payment Intent</DialogTitle>
            <DialogDescription>
              Ingresa el ID del Payment Intent de Stripe (formato{" "}
              <code className="text-xs">pi_xxx</code>). Útil para pagos
              huérfanos no vinculados a una inscripción.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="pi-input">Payment Intent ID</Label>
            <Input
              id="pi-input"
              placeholder="pi_3TLAXk..."
              value={manualPi}
              onChange={(e) => setManualPi(e.target.value)}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setManualOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleStartManual}>Continuar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {refundDialogOpen && (
        <RefundDialog
          open={refundDialogOpen}
          onOpenChange={setRefundDialogOpen}
          paymentIntent={manualPi.trim()}
          manualMode
          onSuccess={() => {
            setRefundDialogOpen(false);
            fetchData();
          }}
        />
      )}
    </Card>
  );
}
