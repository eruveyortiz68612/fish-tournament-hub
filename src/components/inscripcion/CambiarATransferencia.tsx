import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { trackInvoke } from "@/lib/telemetry";
import { DatosTransferencia } from "@/components/DatosTransferencia";

interface CambiarATransferenciaProps {
  inscripcionId: string;
  /** Total sin comisión de tarjeta, en centavos */
  nuevoTotal: number;
  onBack: () => void;
  onSuccess: () => void;
}

const MAX_FILES = 5;
const MAX_SIZE = 10 * 1024 * 1024;

export function CambiarATransferencia({
  inscripcionId,
  nuevoTotal,
  onBack,
  onSuccess,
}: CambiarATransferenciaProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];
    const nuevos: File[] = [];

    for (const file of selected) {
      if (file.size > MAX_SIZE) {
        toast.error(`${file.name} excede los 10MB`);
        continue;
      }
      const name = file.name.toLowerCase();
      const isHeic = name.endsWith(".heic") || name.endsWith(".heif");
      if (!validTypes.includes(file.type) && !isHeic) {
        toast.error(`${file.name}: formato no permitido`);
        continue;
      }
      nuevos.push(file);
    }

    const total = [...files, ...nuevos].slice(0, MAX_FILES);
    if (files.length + nuevos.length > MAX_FILES) {
      toast.warning(`Máximo ${MAX_FILES} comprobantes`);
    }
    setFiles(total);
    e.target.value = "";
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (files.length === 0) {
      toast.error("Sube al menos un comprobante de la transferencia");
      return;
    }
    setLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      if (!userId) {
        throw new Error("Tu sesión expiró. Vuelve a iniciar sesión e intenta de nuevo.");
      }

      const ts = Date.now();
      const rutas: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
        const path = `${userId}-${ts}-${i}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("comprobantes")
          .upload(path, file);
        if (upErr) {
          console.error("Error subiendo comprobante:", upErr);
          throw new Error(
            "No se pudo guardar el comprobante. Verifica tu conexión e intenta de nuevo."
          );
        }
        rutas.push(path);
      }

      const { data: cambioData, error: cambioError } = await trackInvoke(
        "cambiar-inscripcion-transferencia",
        () => supabase.functions.invoke("cambiar-inscripcion-transferencia", { body: { inscripcionId, rutas } }),
        { area: "dinero", detalle: { inscripcion_id: inscripcionId, comprobantes: rutas.length } },
      );

      if (cambioError) {
        let message = "No se pudo actualizar el pago. Intenta de nuevo.";
        try {
          const body = await (cambioError as any)?.context?.json?.();
          if (body?.error) message = body.error;
        } catch {
          // La respuesta no contenía un cuerpo JSON legible.
        }
        throw new Error(message);
      }
      if (!cambioData?.ok) {
        throw new Error(cambioData?.error || "No se pudo actualizar el pago. Intenta de nuevo.");
      }

      toast.success("Comprobante enviado. Tu inscripción quedó en revisión.");
      onSuccess();
    } catch (e: any) {
      console.error("Error cambiando a transferencia:", e);
      toast.error(e?.message || "No se pudo enviar el comprobante");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 p-4 bg-muted/30 rounded-lg text-left">
      <div className="text-center p-3 bg-background rounded-lg border">
        <p className="text-sm text-muted-foreground">Total a transferir (sin comisión de tarjeta)</p>
        <p className="text-2xl font-bold text-primary">
          ${(nuevoTotal / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })} MXN
        </p>
      </div>

      <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
        <AlertCircle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-medium text-amber-600">Importante</p>
          <p className="text-muted-foreground">
            Tu inscripción quedará pendiente hasta que el equipo de finanzas valide tu comprobante.
            Recibirás una notificación cuando se confirme.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="font-semibold">Datos para transferencia:</Label>
        <DatosTransferencia concepto="Inscripción Torneo" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="comprobantes-transferencia" className="font-semibold">
          Comprobantes de pago * (hasta {MAX_FILES})
        </Label>
        <div className="flex items-center gap-2">
          <Input
            id="comprobantes-transferencia"
            type="file"
            multiple
            accept="image/*,.heic,.heif,.pdf"
            onChange={handleFileChange}
            className="flex-1"
            disabled={loading}
          />
          <Upload className="h-5 w-5 text-muted-foreground" />
        </div>
        <p className="text-xs text-muted-foreground">
          Formatos aceptados: JPG, PNG, WEBP, HEIC (iPhone), PDF. Máximo 10MB por archivo.
        </p>

        {files.length > 0 && (
          <ul className="space-y-2">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 p-2 bg-background rounded border">
                <span className="text-sm truncate">{f.name}</span>
                <Button variant="ghost" size="sm" onClick={() => removeFile(i)} disabled={loading}>
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col sm:flex-row justify-between gap-3 pt-2">
        <Button variant="outline" onClick={onBack} disabled={loading}>
          Atrás
        </Button>
        <Button onClick={handleSubmit} disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Enviando...
            </>
          ) : (
            "Enviar comprobante"
          )}
        </Button>
      </div>
    </div>
  );
}
