import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CreditCard, Building2, Upload, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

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
  const [metodoPago, setMetodoPago] = useState<"stripe" | "transferencia">("transferencia");
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast.error("El archivo no puede exceder 10MB");
        return;
      }

      // Validate file type
      const validTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
      if (!validTypes.includes(file.type)) {
        toast.error("Solo se aceptan imágenes (JPG, PNG, WEBP) o PDF");
        return;
      }

      setComprobanteFile(file);
      
      // Create preview for images
      if (file.type.startsWith("image/")) {
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
      } else {
        setPreviewUrl(null);
      }
    }
  };

  const handleSubmit = () => {
    if (metodoPago === "transferencia" && !comprobanteFile) {
      toast.error("Debes subir el comprobante de la transferencia");
      return;
    }
    onSubmit(metodoPago, comprobanteFile || undefined);
  };

  // Comisión de Stripe: 3.6% + $3 MXN (300 centavos)
  const comisionStripe = Math.round((total * 0.036) + 300);
  const totalConComision = metodoPago === "stripe" ? total + comisionStripe : total;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Método de Pago</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="text-center p-4 bg-muted/50 rounded-lg">
          {metodoPago === "stripe" ? (
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Subtotal</p>
              <p className="text-xl font-semibold">${(total / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN</p>
              <p className="text-sm text-muted-foreground">
                Comisión por procesamiento (3.6% + $3.00): <span className="font-medium">${(comisionStripe / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN</span>
              </p>
              <p className="text-3xl font-bold text-primary">
                ${(totalConComision / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN
              </p>
              <p className="text-xs text-muted-foreground">Total con comisión</p>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">Total a pagar</p>
              <p className="text-3xl font-bold text-primary">
                ${(total / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN
              </p>
            </>
          )}
        </div>

        <RadioGroup
          value={metodoPago}
          onValueChange={(value) => setMetodoPago(value as "stripe" | "transferencia")}
          className="space-y-4"
        >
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
                Pago seguro con Stripe. Tu inscripción se confirma inmediatamente.
              </p>
            </Label>
          </div>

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
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    className="flex-1"
                  />
                  <Upload className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-xs text-muted-foreground">
                  Formatos aceptados: JPG, PNG, WEBP, PDF. Máximo 10MB.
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
          <Button variant="outline" onClick={onBack} disabled={loading}>
            Atrás
          </Button>
          <Button onClick={handleSubmit} disabled={loading}>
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
