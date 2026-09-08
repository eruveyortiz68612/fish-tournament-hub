import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CreditCard, Building2, Upload, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { isTestMode } from "@/lib/testMode";

interface MetodoPagoSelectionProps {
  onSubmit: (metodo: "stripe" | "transferencia", comprobanteFile?: File) => void;
  onBack: () => void;
  loading: boolean;
  total: number;
}

export function MetodoPagoSelection({
  onSubmit,
  onBack,
  loading,
  total,
}: MetodoPagoSelectionProps) {
  const modoPrueba = isTestMode();
  const [metodoPago, setMetodoPago] = useState<"stripe" | "transferencia">("transferencia");
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);

  const isHeicFile = (file: File) => {
    const mime = file.type.toLowerCase();
    const name = file.name.toLowerCase();
    return (
      mime === "image/heic" ||
      mime === "image/heif" ||
      name.endsWith(".heic") ||
      name.endsWith(".heif")
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (max 10MB) — applies to original upload
    if (file.size > 10 * 1024 * 1024) {
      toast.error("El archivo no puede exceder 10MB");
      return;
    }

    let finalFile = file;

    // Convert HEIC/HEIF (iPhone photos) to JPG client-side
    if (isHeicFile(file)) {
      setConverting(true);
      const loadingToast = toast.loading("Convirtiendo imagen de iPhone… esto puede tardar unos segundos");
      try {
        const heic2any = (await import("heic2any")).default;
        const convertedBlob = await heic2any({
          blob: file,
          toType: "image/jpeg",
          quality: 0.85,
        });
        const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;

        if (blob.size > 10 * 1024 * 1024) {
          toast.dismiss(loadingToast);
          toast.error("La imagen convertida supera los 10MB. Usa una foto de menor resolución.");
          setConverting(false);
          return;
        }

        const baseName = file.name.replace(/\.(heic|heif)$/i, "") || "comprobante";
        finalFile = new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
        toast.dismiss(loadingToast);
        toast.success("Imagen convertida correctamente");
      } catch (err) {
        console.error("HEIC conversion failed:", err);
        toast.dismiss(loadingToast);
        toast.error(
          "No pudimos convertir tu imagen HEIC. Convierte a JPG desde tu iPhone (Ajustes → Cámara → Formatos → Más compatible) o usa otra foto."
        );
        setConverting(false);
        return;
      }
      setConverting(false);
    } else {
      // Validate file type for non-HEIC uploads
      const validTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
      if (!validTypes.includes(file.type)) {
        toast.error("Solo se aceptan imágenes (JPG, PNG, WEBP, HEIC) o PDF");
        return;
      }
    }

    setComprobanteFile(finalFile);

    // Create preview for images
    if (finalFile.type.startsWith("image/")) {
      const url = URL.createObjectURL(finalFile);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSubmit = () => {
    if (metodoPago === "transferencia" && !comprobanteFile) {
      toast.error("Debes subir el comprobante de la transferencia");
      return;
    }
    onSubmit(metodoPago, comprobanteFile || undefined);
  };

  const totalConComision = metodoPago === "stripe" ? Math.ceil((total + 348) / 0.95824) : total;
  const comisionStripe = totalConComision - total;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Método de Pago</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="text-center p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">Total a pagar</p>
            <p className="text-3xl font-bold text-primary">
              ${(totalConComision / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN
            </p>
            {metodoPago === "stripe" && comisionStripe > 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                Subtotal: ${(total / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} + Comisión por procesamiento: ${(comisionStripe / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            )}
        </div>

        <RadioGroup
          value={metodoPago}
          onValueChange={(value) => setMetodoPago(value as "stripe" | "transferencia")}
          className="space-y-4"
        >
          {!modoPrueba && (
            <div className={`flex items-start space-x-4 p-4 rounded-lg border-2 transition-colors cursor-pointer ${
              metodoPago === "stripe" ? "border-primary bg-primary/5" : "border-muted hover:border-muted-foreground/30"
            }`}>
              <RadioGroupItem value="stripe" id="stripe" className="mt-1" />
              <Label htmlFor="stripe" className="flex-1 cursor-pointer">
                <div className="flex items-center gap-2 mb-1">
                  <CreditCard className="h-5 w-5" />
                  <span className="font-semibold">Tarjeta de Crédito/Débito</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Pago inmediato con tarjeta. Se aplica una comisión por procesamiento (3.6% + $3 MXN + IVA).
                </p>
              </Label>
            </div>
          )}

          <div className={`flex items-start space-x-4 p-4 rounded-lg border-2 transition-colors cursor-pointer ${
            metodoPago === "transferencia" ? "border-primary bg-primary/5" : "border-muted hover:border-muted-foreground/30"
          }`}>
            <RadioGroupItem value="transferencia" id="transferencia" className="mt-1" />
            <Label htmlFor="transferencia" className="flex-1 cursor-pointer">
              <div className="flex items-center gap-2 mb-1">
                <Building2 className="h-5 w-5" />
                <span className="font-semibold">Transferencia/Depósito Bancario</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Realiza una transferencia o depósito y sube el comprobante. Tu inscripción se confirmará cuando el equipo de finanzas valide el pago.
              </p>
            </Label>
          </div>
        </RadioGroup>

        {metodoPago === "transferencia" && (
          <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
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

            <div className="space-y-3">
              <Label className="font-semibold">Datos para transferencia:</Label>
              <div className="bg-background p-4 rounded-lg border space-y-4 text-sm">
                <div className="space-y-1">
                  <p className="font-semibold text-primary">Opción 1</p>
                  <p><span className="text-muted-foreground">Banco:</span> <strong>Santander</strong></p>
                  <p><span className="text-muted-foreground">Cuenta:</span> <strong>65505535145</strong></p>
                  <p><span className="text-muted-foreground">CLABE:</span> <strong>014905655055351457</strong></p>
                </div>
                <hr className="border-border" />
                <div className="space-y-1">
                  <p className="font-semibold text-primary">Opción 2</p>
                  <p><span className="text-muted-foreground">Banco:</span> <strong>Banorte</strong></p>
                  <p><span className="text-muted-foreground">Cuenta:</span> <strong>1153291639</strong></p>
                  <p><span className="text-muted-foreground">CLABE:</span> <strong>072905011532916399</strong></p>
                </div>
                <hr className="border-border" />
                <p><span className="text-muted-foreground">Concepto:</span> <strong>Inscripción Torneo</strong></p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="comprobante" className="font-semibold">
                Comprobante de pago *
              </Label>
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Input
                    id="comprobante"
                    type="file"
                    accept="image/*,.heic,.heif,.pdf"
                    onChange={handleFileChange}
                    className="flex-1"
                    disabled={converting}
                  />
                  {converting ? (
                    <Loader2 className="h-5 w-5 text-muted-foreground animate-spin" />
                  ) : (
                    <Upload className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Formatos aceptados: JPG, PNG, WEBP, HEIC (iPhone), PDF. Máximo 10MB.
                </p>

                {previewUrl && (
                  <div className="mt-2">
                    <img
                      src={previewUrl}
                      alt="Vista previa del comprobante"
                      className="max-h-48 rounded-lg border"
                    />
                  </div>
                )}

                {comprobanteFile && !previewUrl && (
                  <div className="flex items-center gap-2 p-2 bg-background rounded border">
                    <span className="text-sm">{comprobanteFile.name}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-between pt-4">
          <Button variant="outline" onClick={onBack} disabled={loading || converting}>
            Atrás
          </Button>
          <Button onClick={handleSubmit} disabled={loading || converting}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Procesando...
              </>
            ) : metodoPago === "stripe" ? (
              "Proceder al Pago"
            ) : (
              "Enviar Inscripción"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
