import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

type Reason = "duplicate" | "fraudulent" | "requested_by_customer";

interface RefundDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paymentIntent: string;
  inscripcionId?: string;
  equipoNombre?: string;
  monto?: number; // en centavos
  onSuccess?: () => void;
  /** Si true, indica que el PI no está vinculado a una inscripción en BD */
  manualMode?: boolean;
}

const REASON_LABELS: Record<Reason, string> = {
  duplicate: "Pago duplicado",
  fraudulent: "Pago fraudulento",
  requested_by_customer: "Solicitado por el cliente",
};

export function RefundDialog({
  open,
  onOpenChange,
  paymentIntent,
  inscripcionId,
  equipoNombre,
  monto,
  onSuccess,
  manualMode,
}: RefundDialogProps) {
  const [reason, setReason] = useState<Reason>("duplicate");
  const [motivo, setMotivo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (motivo.trim().length < 5) {
      toast.error("El motivo interno debe tener al menos 5 caracteres");
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("stripe-refund", {
        body: {
          payment_intent: paymentIntent,
          reason,
          motivo_interno: motivo.trim(),
          inscripcion_id: inscripcionId,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);

      const amt = (data as any)?.amount ?? monto ?? 0;
      toast.success(
        `Reembolso procesado: $${(amt / 100).toLocaleString("es-MX", { minimumFractionDigits: 2 })}`,
      );
      setMotivo("");
      onOpenChange(false);
      onSuccess?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error procesando reembolso";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {manualMode ? "Reembolso manual por Payment Intent" : "Reembolsar pago en Stripe"}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              <p>
                Se reembolsará el pago{" "}
                <code className="text-xs bg-muted px-1 rounded">
                  {paymentIntent}
                </code>
                {monto != null && monto > 0 && (
                  <>
                    {" "}por{" "}
                    <strong>
                      ${(monto / 100).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                    </strong>
                  </>
                )}
                {equipoNombre && (
                  <>
                    {" "}del equipo <strong>{equipoNombre}</strong>
                  </>
                )}
                .
              </p>
              {manualMode && (
                <p className="text-muted-foreground text-xs">
                  Este pago no está vinculado a una inscripción en la base de datos.
                  El reembolso quedará registrado solo en el log de auditoría.
                </p>
              )}
              <p className="text-warning text-xs">
                ⚠️ Esta acción es irreversible. El cliente recibirá el reembolso
                en 5-10 días hábiles.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Razón (Stripe)</Label>
            <Select
              value={reason}
              onValueChange={(v) => setReason(v as Reason)}
              disabled={submitting}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(REASON_LABELS) as Reason[]).map((r) => (
                  <SelectItem key={r} value={r}>
                    {REASON_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="motivo">
              Motivo interno <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="motivo"
              placeholder="Ej: Inscripción duplicada — equipo se re-inscribió 13/abr con otro email"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              disabled={submitting}
              rows={3}
            />
            <p className="text-xs text-muted-foreground">
              Quedará en el log de auditoría.
            </p>
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
            disabled={submitting || motivo.trim().length < 5}
            className="bg-destructive hover:bg-destructive/90"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Reembolsando...
              </>
            ) : (
              "Confirmar reembolso"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
