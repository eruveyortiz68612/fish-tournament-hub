import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MetodoPagoSelection } from "@/components/inscripcion/MetodoPagoSelection";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";

interface AgregarParticipanteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipoId: string;
  torneoId: string;
  costoInscripcion: number; // centavos
  onSuccess: () => void;
}

type Step = "datos" | "pago";

export function AgregarParticipanteModal({
  open,
  onOpenChange,
  equipoId,
  torneoId,
  costoInscripcion,
  onSuccess,
}: AgregarParticipanteModalProps) {
  const [step, setStep] = useState<Step>("datos");
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState("");
  const [fechaNacimiento, setFechaNacimiento] = useState("");

  const reset = () => {
    setStep("datos");
    setNombre("");
    setFechaNacimiento("");
    setLoading(false);
  };

  const handleClose = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleDatosNext = () => {
    if (!nombre.trim()) {
      toast.error("Ingresa el nombre del participante");
      return;
    }
    setStep("pago");
  };

  const handlePago = async (metodo: "stripe" | "transferencia", comprobanteFile?: File) => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const subtotal = costoInscripcion;
      const total = metodo === "stripe" ? Math.ceil((subtotal + 348) / 0.95824) : subtotal;
      const comisionStripe = total - subtotal;

      // Subir comprobante si transferencia
      let comprobanteUrl: string | null = null;
      if (metodo === "transferencia" && comprobanteFile) {
        const fileExt = comprobanteFile.name.split('.').pop();
        const fileName = `${user.id}-${Date.now()}.${fileExt}`;
        const { error: upErr } = await supabase.storage
          .from('comprobantes')
          .upload(fileName, comprobanteFile);
        if (upErr) throw new Error("Error subiendo comprobante: " + upErr.message);
        comprobanteUrl = fileName;
      }

      // 1. Crear inscripción extra
      const { data: insc, error: inscErr } = await supabase
        .from("inscripciones")
        .insert({
          equipo_id: equipoId,
          torneo_id: torneoId,
          total,
          metodo_pago: metodo,
          estado_pago: metodo === "stripe" ? "PENDIENTE_PAGO" : "EN_REVISION",
          ficha_url: comprobanteUrl,
          agregado_post_inscripcion: true,
        } as any)
        .select()
        .single();
      if (inscErr) throw inscErr;

      // 2. Crear participante PENDIENTE
      const { error: partErr } = await supabase
        .from("participantes")
        .insert({
          equipo_id: equipoId,
          nombre: nombre.trim(),
          rol_en_equipo: "Participante",
          acepta_reglamento: true,
          inscripcion_id: insc.id,
          estado_pago: "PENDIENTE",
          agregado_post_inscripcion: true,
          fecha_nacimiento: fechaNacimiento || null,
        } as any);
      if (partErr) throw partErr;

      // 3. Procesar pago
      if (metodo === "stripe") {
        const lineItems: any[] = [
          {
            price_data: {
              currency: 'mxn',
              product_data: { name: `Inscripción extra: ${nombre.trim()}` },
              unit_amount: subtotal,
            },
            quantity: 1,
          },
        ];
        if (comisionStripe > 0) {
          lineItems.push({
            price_data: {
              currency: 'mxn',
              product_data: { name: 'Comisión por procesamiento de pago' },
              unit_amount: comisionStripe,
            },
            quantity: 1,
          });
        }
        const { data: chk, error: chkErr } = await supabase.functions.invoke("create-checkout", {
          body: { inscripcionId: insc.id, line_items: lineItems },
        });
        if (chkErr) throw new Error(chkErr.message || "Error al crear pago");
        if (!chk?.url) throw new Error("No se recibió URL de pago");
        toast.success("Abriendo página de pago. El participante se activará al confirmar el pago.");
        window.location.assign(chk.url);
        return;
      } else {
        toast.success("Participante registrado. Tu comprobante está en revisión.");
      }

      onSuccess();
      handleClose(false);
    } catch (e: any) {
      console.error("Error agregando participante:", e);
      toast.error(e.message || "Error al agregar participante");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Agregar participante
          </DialogTitle>
          <DialogDescription>
            Inscribe a un participante adicional. Pagas su inscripción y se activa cuando el pago se confirma.
          </DialogDescription>
        </DialogHeader>

        {step === "datos" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ap-nombre">Nombre completo *</Label>
              <Input
                id="ap-nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Nombre del nuevo participante"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ap-fecha">Fecha de nacimiento (opcional)</Label>
              <Input
                id="ap-fecha"
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
              />
            </div>
            <div className="bg-muted/50 p-3 rounded-lg text-sm">
              <p className="text-muted-foreground">
                Costo: <strong className="text-foreground">${(costoInscripcion / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN</strong> (más comisión si pagas con tarjeta)
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => handleClose(false)}>Cancelar</Button>
              <Button onClick={handleDatosNext}>Continuar al pago</Button>
            </div>
          </div>
        )}

        {step === "pago" && (
          <MetodoPagoSelection
            total={costoInscripcion}
            loading={loading}
            onBack={() => setStep("datos")}
            onSubmit={handlePago}
          />
        )}

        {loading && (
          <div className="absolute inset-0 bg-background/80 flex items-center justify-center rounded">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
