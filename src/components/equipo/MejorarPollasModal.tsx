import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Loader2, TrendingUp, Plus, CreditCard } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Polla {
  id: string;
  nombre: string;
  descripcion: string | null;
  monto: number;
  stripe_price_id: string | null;
  activa: boolean | null;
}

interface InscripcionPolla {
  id: string;
  polla_id: string;
  aporte: number;
  estado: string;
}

interface MejorarPollasModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inscripcionId: string;
  pollasActuales: InscripcionPolla[];
  onSuccess: () => void;
}

export function MejorarPollasModal({
  open,
  onOpenChange,
  inscripcionId,
  pollasActuales,
  onSuccess,
}: MejorarPollasModalProps) {
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [pollasDisponibles, setPollasDisponibles] = useState<Polla[]>([]);
  const [selectedPollas, setSelectedPollas] = useState<string[]>([]);

  // IDs de pollas que el usuario ya tiene pagadas
  const pollasYaPagadasIds = pollasActuales.map(p => p.polla_id);

  useEffect(() => {
    if (open) {
      fetchPollas();
      setSelectedPollas([]);
    }
  }, [open]);

  const fetchPollas = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("pollas")
        .select("*")
        .eq("activa", true)
        .order("monto", { ascending: true });

      if (error) throw error;
      setPollasDisponibles(data || []);
    } catch (error) {
      console.error("Error fetching pollas:", error);
      toast.error("Error al cargar las pollas disponibles");
    } finally {
      setLoading(false);
    }
  };

  const togglePolla = (pollaId: string) => {
    setSelectedPollas(prev => 
      prev.includes(pollaId) 
        ? prev.filter(id => id !== pollaId)
        : [...prev, pollaId]
    );
  };

  // Pollas disponibles para agregar (no las que ya tiene)
  const pollasParaAgregar = pollasDisponibles.filter(
    p => !pollasYaPagadasIds.includes(p.id)
  );

  const pollasSeleccionadas = pollasDisponibles.filter(p => selectedPollas.includes(p.id));
  const totalAPagar = pollasSeleccionadas.reduce((sum, p) => sum + p.monto, 0);

  const handlePagar = async () => {
    if (selectedPollas.length === 0) {
      toast.error("Selecciona al menos una polla para agregar");
      return;
    }

    // Verificar que todas las pollas tienen stripe_price_id
    const pollaSinStripe = pollasSeleccionadas.find(p => !p.stripe_price_id);
    if (pollaSinStripe) {
      toast.error(`La polla "${pollaSinStripe.nombre}" no está configurada para pagos. Contacta al administrador.`);
      return;
    }

    setProcessing(true);
    try {
      // Crear line_items para Stripe
      const line_items = pollasSeleccionadas.map(p => ({
        price: p.stripe_price_id,
        quantity: 1,
      }));

      // Llamar a la edge function para crear checkout de upgrade
      const { data, error } = await supabase.functions.invoke("upgrade-pollas-checkout", {
        body: {
          inscripcionId,
          pollaIds: selectedPollas,
          line_items,
        },
      });

      if (error) throw error;

      if (data?.url) {
        window.open(data.url, "_blank");
        onOpenChange(false);
        toast.success("Redirigiendo al pago...");
      } else {
        throw new Error("No se recibió URL de pago");
      }
    } catch (error) {
      console.error("Error al procesar pago:", error);
      toast.error("Error al procesar el pago. Intenta de nuevo.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Mejorar o Agregar Pollas
          </DialogTitle>
          <DialogDescription>
            Selecciona las pollas que quieres agregar a tu inscripción. Pagarás el precio completo de cada polla seleccionada.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Pollas actuales */}
            {pollasActuales.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">
                  Tus pollas actuales
                </h4>
                <div className="space-y-2">
                  {pollasActuales.map(ip => {
                    const polla = pollasDisponibles.find(p => p.id === ip.polla_id);
                    return (
                      <Card key={ip.id} className="bg-muted/50">
                        <CardContent className="p-3 flex items-center justify-between">
                          <div>
                            <p className="font-medium">{polla?.nombre || "Polla"}</p>
                            <p className="text-sm text-muted-foreground">
                              ${(ip.aporte / 100).toLocaleString('es-MX')} MXN
                            </p>
                          </div>
                          <Badge variant="secondary">Pagada</Badge>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {pollasActuales.length > 0 && pollasParaAgregar.length > 0 && (
              <Separator />
            )}

            {/* Pollas disponibles para agregar */}
            {pollasParaAgregar.length > 0 ? (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-1">
                  <Plus className="h-4 w-4" />
                  Pollas disponibles para agregar
                </h4>
                <div className="space-y-2">
                  {pollasParaAgregar.map(polla => (
                    <Card 
                      key={polla.id} 
                      className={`cursor-pointer transition-colors ${
                        selectedPollas.includes(polla.id) 
                          ? "border-primary bg-primary/5" 
                          : "hover:border-muted-foreground/50"
                      }`}
                      onClick={() => togglePolla(polla.id)}
                    >
                      <CardContent className="p-3 flex items-center gap-3">
                        <Checkbox 
                          checked={selectedPollas.includes(polla.id)}
                          onCheckedChange={() => togglePolla(polla.id)}
                        />
                        <div className="flex-1">
                          <p className="font-medium">{polla.nombre}</p>
                          {polla.descripcion && (
                            <p className="text-sm text-muted-foreground">{polla.descripcion}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-primary">
                            ${(polla.monto / 100).toLocaleString('es-MX')}
                          </p>
                          <p className="text-xs text-muted-foreground">MXN</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-6 text-muted-foreground">
                <p>Ya tienes todas las pollas disponibles.</p>
              </div>
            )}

            {/* Total y botón de pago */}
            {selectedPollas.length > 0 && (
              <>
                <Separator />
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Total a pagar:</span>
                    <span className="text-2xl font-bold text-primary">
                      ${(totalAPagar / 100).toLocaleString('es-MX')} MXN
                    </span>
                  </div>
                  <Button 
                    className="w-full" 
                    size="lg"
                    onClick={handlePagar}
                    disabled={processing}
                  >
                    {processing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Procesando...
                      </>
                    ) : (
                      <>
                        <CreditCard className="mr-2 h-4 w-4" />
                        Pagar con Stripe
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
