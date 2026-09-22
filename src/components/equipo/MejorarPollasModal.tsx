import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, TrendingUp, Plus, CreditCard, Building2, Upload, ArrowLeft, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { trackInvoke } from "@/lib/telemetry";
import { toast } from "sonner";
import { fetchTorneoVigente, isTestMode } from "@/lib/testMode";
import { DatosTransferencia } from "@/components/DatosTransferencia";

interface Polla {
  id: string;
  nombre: string;
  descripcion: string | null;
  monto: number;
  stripe_price_id: string | null;
  activa: boolean | null;
  requiere_id: string | null;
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
  pollaPreseleccionadaId?: string;
}

type PaymentMethod = "stripe" | "transferencia" | null;
type Step = "selection" | "payment-method" | "transferencia-upload";

export function MejorarPollasModal({
  open,
  onOpenChange,
  inscripcionId,
  pollasActuales,
  onSuccess,
  pollaPreseleccionadaId,
}: MejorarPollasModalProps) {
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [pollasDisponibles, setPollasDisponibles] = useState<Polla[]>([]);
  const [selectedPollas, setSelectedPollas] = useState<string[]>([]);
  const [step, setStep] = useState<Step>("selection");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(null);
  const [comprobanteFiles, setComprobanteFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [inscripcionesCerradas, setInscripcionesCerradas] = useState(false);
  const [torneoActivo, setTorneoActivo] = useState<{ id: string; nombre: string; modalidad: string; cierre_inscripciones: string | null } | null>(null);

  // IDs de pollas que el usuario ya tiene (puede cambiar si el estado local está desactualizado)
  const [pollasYaPagadasIds, setPollasYaPagadasIds] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setPollasYaPagadasIds(pollasActuales.map(p => p.polla_id));
      (async () => {
        const torneo = await checkTorneoStatus();
        await fetchPollas(torneo?.modalidad);
      })();
      refreshPollasActualesIds();
      setStep("selection");
      setPaymentMethod(null);
      setComprobanteFiles([]);
    }
  }, [open]);

  // Pre-seleccionar polla (con sus prerrequisitos faltantes) cuando se carguen las disponibles
  useEffect(() => {
    if (open && pollaPreseleccionadaId && pollasDisponibles.some(p => p.id === pollaPreseleccionadaId)) {
      setSelectedPollas(prev =>
        prev.includes(pollaPreseleccionadaId)
          ? prev
          : Array.from(new Set([...prev, ...prerequisitosFaltantes(pollaPreseleccionadaId), pollaPreseleccionadaId]))
      );
    } else if (open && !pollaPreseleccionadaId) {
      setSelectedPollas([]);
    }
  }, [open, pollaPreseleccionadaId, pollasDisponibles, pollasYaPagadasIds]);


  const checkTorneoStatus = async () => {
    try {
      const torneo = await fetchTorneoVigente("id, nombre, modalidad, cierre_inscripciones");

      if (torneo) {
        setTorneoActivo(torneo as any);
        const cerrado = torneo.cierre_inscripciones &&
          new Date(torneo.cierre_inscripciones) <= new Date();
        setInscripcionesCerradas(!!cerrado);
        return torneo as any;
      }
    } catch (error) {
      console.error("Error checking torneo status:", error);
    }
    return null;
  };

  useEffect(() => {
    // Si el padre refresca pollasActuales mientras el modal está abierto
    setPollasYaPagadasIds(pollasActuales.map(p => p.polla_id));
  }, [pollasActuales]);

  const fetchPollas = async (modalidad?: string) => {
    setLoading(true);
    try {
      let query = supabase
        .from("pollas")
        .select("*")
        .eq("activa", true)
        .order("monto", { ascending: true });

      if (modalidad) {
        query = query.eq("modalidad", modalidad);
      }

      const { data, error } = await query;

      if (error) throw error;
      setPollasDisponibles(data || []);
    } catch (error) {
      console.error("Error fetching pollas:", error);
      toast.error("Error al cargar las pollas disponibles");
    } finally {
      setLoading(false);
    }
  };


  const refreshPollasActualesIds = async () => {
    try {
      const { data, error } = await supabase
        .from("inscripcion_pollas")
        .select("polla_id")
        .eq("inscripcion_id", inscripcionId);

      if (error) throw error;
      setPollasYaPagadasIds((data || []).map((r: any) => r.polla_id));
    } catch (e) {
      // No bloquea el flujo: solo evita estado desactualizado
      console.warn("No se pudo refrescar inscripcion_pollas:", e);
    }
  };

  // Verificar si el usuario tiene (ya pagada o seleccionada) una polla específica
  const tienePolla = (pollaId: string): boolean => {
    return pollasYaPagadasIds.includes(pollaId) || selectedPollas.includes(pollaId);
  };

  // Verificar si una polla cumple con todos sus prerrequisitos
  const cumplePrerequisitos = (polla: Polla): boolean => {
    if (!polla.requiere_id) return true;
    
    // Verificar recursivamente los prerrequisitos
    const pollaRequerida = pollasDisponibles.find(p => p.id === polla.requiere_id);
    if (!pollaRequerida) return true;
    
    // Debe tener la polla requerida Y esa polla también debe cumplir sus prerrequisitos
    return tienePolla(pollaRequerida.id) && cumplePrerequisitos(pollaRequerida);
  };

  // Devuelve la cadena de prerrequisitos que faltan (no pagados) para una polla
  const prerequisitosFaltantes = (pollaId: string): string[] => {
    const faltantes: string[] = [];
    let actual = pollasDisponibles.find(p => p.id === pollaId);
    const visitados = new Set<string>([pollaId]);
    while (actual?.requiere_id && !visitados.has(actual.requiere_id)) {
      const req = pollasDisponibles.find(p => p.id === actual!.requiere_id);
      if (!req) break;
      visitados.add(req.id);
      if (!pollasYaPagadasIds.includes(req.id)) faltantes.unshift(req.id);
      actual = req;
    }
    return faltantes;
  };

  const togglePolla = (pollaId: string) => {
    const polla = pollasDisponibles.find(p => p.id === pollaId);
    if (!polla) return;

    // Si está seleccionando, agregar automáticamente los prerrequisitos faltantes
    if (!selectedPollas.includes(pollaId)) {
      const faltantes = prerequisitosFaltantes(pollaId).filter(id => !selectedPollas.includes(id));
      if (faltantes.length > 0) {
        const nombres = faltantes
          .map(id => pollasDisponibles.find(p => p.id === id)?.nombre)
          .filter(Boolean)
          .join(", ");
        toast.info(`Se agregó también: ${nombres} (requisito de "${polla.nombre}")`);
      }
      setSelectedPollas(prev => Array.from(new Set([...prev, ...faltantes, pollaId])));
      return;
    }

    // Al deseleccionar, quitar también las pollas seleccionadas que dependan de esta
    const dependientes = pollasDisponibles
      .filter(p => selectedPollas.includes(p.id) && prerequisitosFaltantes(p.id).includes(pollaId))
      .map(p => p.id);

    if (dependientes.length > 0) {
      const nombres = dependientes
        .map(id => pollasDisponibles.find(p => p.id === id)?.nombre)
        .filter(Boolean)
        .join(", ");
      toast.info(`Se quitó también: ${nombres} (requiere "${polla.nombre}")`);
    }

    setSelectedPollas(prev => prev.filter(id => id !== pollaId && !dependientes.includes(id)));
  };


  // Pollas disponibles para agregar (no las que ya tiene)
  const pollasParaAgregar = pollasDisponibles.filter(
    p => !pollasYaPagadasIds.includes(p.id)
  );

  const pollasSeleccionadas = pollasDisponibles.filter(p => selectedPollas.includes(p.id));
  const totalAPagar = pollasSeleccionadas.reduce((sum, p) => sum + p.monto, 0);
  const totalConComision = Math.ceil((totalAPagar + 348) / 0.95824);
  const comisionStripeMonto = totalConComision - totalAPagar;

  const handleContinueToPayment = () => {
    if (selectedPollas.length === 0) {
      toast.error("Selecciona al menos una polla para agregar");
      return;
    }
    setStep("payment-method");
  };

  const handleSelectPaymentMethod = (method: PaymentMethod) => {
    setPaymentMethod(method);
    if (method === "stripe") {
      handlePayStripe();
    } else if (method === "transferencia") {
      setStep("transferencia-upload");
    }
  };

  const handlePayStripe = async () => {
    // Verificar que todas las pollas tienen stripe_price_id
    const pollaSinStripe = pollasSeleccionadas.find(p => !p.stripe_price_id);
    if (pollaSinStripe) {
      toast.error(`La polla "${pollaSinStripe.nombre}" no está configurada para pagos con tarjeta. Usa transferencia bancaria.`);
      return;
    }

    setProcessing(true);
    try {
      // Guard: sincronizar pollas actuales y quitar duplicados de la selección
      const { data: existing, error: existingError } = await supabase
        .from("inscripcion_pollas")
        .select("polla_id")
        .eq("inscripcion_id", inscripcionId);

      if (!existingError) {
        const existingIds = (existing || []).map((r: any) => r.polla_id);
        const duplicates = selectedPollas.filter(id => existingIds.includes(id));
        
        if (duplicates.length > 0) {
          // Actualizar estado: mover duplicados a "ya pagadas" y quitarlos de selección
          setPollasYaPagadasIds(existingIds);
          setSelectedPollas(prev => prev.filter(id => !existingIds.includes(id)));
          
          const nombresMovidos = pollasDisponibles
            .filter(p => duplicates.includes(p.id))
            .map(p => p.nombre)
            .join(", ");
          
          toast.info(`${nombresMovidos} ya estaba(n) pagada(s). Se actualizó la lista.`);
          
          // Si no quedan pollas por pagar, volver a selección
          const remaining = selectedPollas.filter(id => !existingIds.includes(id));
          if (remaining.length === 0) {
            setStep("selection");
            setProcessing(false);
            return;
          }
        }
      }

      const line_items: any[] = pollasSeleccionadas.map(p => ({
        price_data: {
          currency: 'mxn',
          product_data: { name: `Polla: ${p.nombre}` },
          unit_amount: p.monto,
        },
        quantity: 1,
      }));

      // Agregar comisión de Stripe (3.6% + $3 MXN + IVA)
      const subtotalPollas = pollasSeleccionadas.reduce((sum, p) => sum + p.monto, 0);
      const comisionStripe = Math.ceil((subtotalPollas + 348) / 0.95824) - subtotalPollas;
      if (comisionStripe > 0) {
        line_items.push({
          price_data: {
            currency: 'mxn',
            product_data: {
              name: 'Comisión por procesamiento de pago',
            },
            unit_amount: comisionStripe,
          },
          quantity: 1,
        });
      }

      const { data, error } = await trackInvoke(
        "upgrade-pollas-checkout",
        () => supabase.functions.invoke("upgrade-pollas-checkout", {
          body: {
            inscripcionId,
            pollaIds: Array.from(new Set(selectedPollas)),
            line_items,
          },
        }),
        { area: "dinero", detalle: { inscripcion_id: inscripcionId, pollas: selectedPollas.length } },
      );

      if (error) {
        let message = "Error al procesar el pago. Intenta de nuevo.";
        try {
          const body = await (error as any)?.context?.json?.();
          if (body?.error) message = body.error;
        } catch {
          // ignore
        }
        toast.error(message);
        if (message.includes("Ya tienes")) {
          await refreshPollasActualesIds();
        }
        return;
      }

      if (data?.url) {
        setCheckoutUrl(data.url);
        toast.success("Abriendo página de pago...");
        window.location.assign(data.url);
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

  const MAX_COMPROBANTES = 5;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validos = files.filter((f) => {
      if (f.size > 10 * 1024 * 1024) {
        toast.error(`"${f.name}" es muy grande (máximo 10MB)`);
        return false;
      }
      return true;
    });

    setComprobanteFiles((prev) => {
      const combinados = [...prev, ...validos];
      if (combinados.length > MAX_COMPROBANTES) {
        toast.error(`Puedes subir máximo ${MAX_COMPROBANTES} comprobantes`);
      }
      return combinados.slice(0, MAX_COMPROBANTES);
    });

    e.target.value = "";
  };

  const removeComprobante = (index: number) => {
    setComprobanteFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleTransferenciaSubmit = async () => {
    if (comprobanteFiles.length === 0) {
      toast.error("Por favor sube el comprobante de pago");
      return;
    }

    if (pollasSeleccionadas.length === 0) {
      toast.error("No hay pollas seleccionadas. Regresa y elige al menos una.");
      return;
    }

    setUploading(true);
    const fileNames: string[] = [];

    try {
      // 1) Sesión válida (si caducó, nada se puede guardar)
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData?.session?.user) {
        toast.error("Tu sesión expiró. Vuelve a iniciar sesión e intenta de nuevo.");
        return;
      }

      // 2) Subida de comprobantes
      const baseTs = Date.now();
      for (let i = 0; i < comprobanteFiles.length; i++) {
        const file = comprobanteFiles[i];
        const fileExt = (file.name.split(".").pop() || "jpg").toLowerCase();
        const fileName = `upgrade_${inscripcionId}_${baseTs}_${i}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("comprobantes")
          .upload(fileName, file);

        if (uploadError) {
          console.error("[pollas-transferencia] error al subir comprobante", {
            inscripcionId,
            fileName,
            message: uploadError.message,
          });
          toast.error(`No se pudo subir el comprobante "${file.name}": ${uploadError.message}`);
          if (fileNames.length > 0) {
            await supabase.storage.from("comprobantes").remove(fileNames);
          }
          return;
        }
        fileNames.push(fileName);
      }

      // 3) Registro de las pollas pendientes de revisión
      const pollasToInsert = pollasSeleccionadas.map((polla) => ({
        inscripcion_id: inscripcionId,
        polla_id: polla.id,
        aporte: polla.monto,
        estado: "pendiente_revision",
        comprobante_url: fileNames.join(","), // rutas separadas por coma
      }));

      const { data: inserted, error: insertError } = await supabase
        .from("inscripcion_pollas")
        .insert(pollasToInsert)
        .select("id");

      if (insertError || !inserted || inserted.length === 0) {
        console.error("[pollas-transferencia] error al registrar pollas", {
          inscripcionId,
          pollas: pollasSeleccionadas.map((p) => p.nombre),
          message: insertError?.message,
        });
        // No dejar comprobantes huérfanos
        await supabase.storage.from("comprobantes").remove(fileNames);
        toast.error(
          `No se pudieron registrar tus pollas: ${insertError?.message || "el registro no se guardó"}. Tu comprobante NO quedó enviado, intenta de nuevo.`
        );
        return;
      }

      // 4) Confirmación solo cuando realmente quedó guardado
      const nombres = pollasSeleccionadas.map((p) => p.nombre).join(", ");
      toast.success(
        `Comprobante enviado (${fileNames.length} archivo${fileNames.length > 1 ? "s" : ""}). Pollas en revisión: ${nombres}.`
      );
      onOpenChange(false);
      onSuccess();

      // Redirigir a página de inscripción pendiente
      window.location.href = "/inscripcion-pendiente";
    } catch (error: any) {
      console.error("[pollas-transferencia] error inesperado", { inscripcionId, error });
      if (fileNames.length > 0) {
        await supabase.storage.from("comprobantes").remove(fileNames);
      }
      toast.error(`Error al enviar el comprobante: ${error?.message || "intenta de nuevo"}`);
    } finally {
      setUploading(false);
    }
  };

  const handleBack = () => {
    if (step === "payment-method") {
      setStep("selection");
      setPaymentMethod(null);
    } else if (step === "transferencia-upload") {
      setStep("payment-method");
      setComprobanteFiles([]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step !== "selection" && (
              <Button variant="ghost" size="icon" className="h-6 w-6 mr-1" onClick={handleBack}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <TrendingUp className="h-5 w-5 text-primary" />
            {step === "selection" && "Mejorar o Agregar Pollas"}
            {step === "payment-method" && "Método de Pago"}
            {step === "transferencia-upload" && "Subir Comprobante"}
          </DialogTitle>
          <DialogDescription>
            {step === "selection" && "Selecciona las pollas que quieres agregar a tu inscripción."}
            {step === "payment-method" && "Elige cómo deseas pagar las pollas seleccionadas."}
            {step === "transferencia-upload" && "Sube la foto del comprobante de transferencia o depósito."}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : inscripcionesCerradas ? (
          <div className="text-center py-8 space-y-4">
            <Clock className="h-12 w-12 mx-auto text-red-500" />
            <div>
              <h3 className="text-lg font-semibold text-red-600">Inscripciones Cerradas</h3>
              <p className="text-sm text-muted-foreground mt-2">
                El período para agregar pollas ha finalizado.
              </p>
              {torneoActivo?.cierre_inscripciones && (
                <p className="text-xs text-muted-foreground mt-1">
                  Cerró el {new Date(torneoActivo.cierre_inscripciones).toLocaleString('es-MX', {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                  })}
                </p>
              )}
            </div>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Step 1: Selection */}
            {step === "selection" && (
              <>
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
                      {pollasParaAgregar.map(polla => {
                        const cumple = cumplePrerequisitos(polla);
                        const pollaRequerida = polla.requiere_id 
                          ? pollasDisponibles.find(p => p.id === polla.requiere_id) 
                          : null;
                        
                        return (
                          <Card 
                            key={polla.id} 
                            className={`transition-colors cursor-pointer ${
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
                                {!cumple && pollaRequerida && (
                                  <p className="text-xs text-muted-foreground mt-1">
                                    Incluye: {pollaRequerida.nombre}
                                  </p>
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
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground">
                    <p>Ya tienes todas las pollas disponibles.</p>
                  </div>
                )}

                {/* Total y botón continuar */}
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
                        onClick={handleContinueToPayment}
                      >
                        Continuar al Pago
                      </Button>
                    </div>
                  </>
                )}
              </>
            )}

            {/* Step 2: Payment Method */}
            {step === "payment-method" && (
              <div className="space-y-4">
                {checkoutUrl && (
                  <a
                    href={checkoutUrl}
                    rel="noopener noreferrer"
                    className="flex items-center justify-center w-full px-6 py-3 rounded-md bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                  >
                    <CreditCard className="h-4 w-4 mr-2" />
                    Abrir página de pago
                  </a>
                )}
                <div className="bg-muted/50 rounded-lg p-4 mb-4">
                  <p className="text-sm text-muted-foreground">Pollas seleccionadas: {selectedPollas.length}</p>
                  <p className="text-lg font-medium">
                    Total: ${(totalAPagar / 100).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                  </p>
                </div>

                <Card 
                  className="cursor-pointer hover:border-primary transition-colors"
                  onClick={() => handleSelectPaymentMethod("stripe")}
                >
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="p-3 bg-primary/10 rounded-full">
                      <CreditCard className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">Tarjeta de Crédito/Débito</p>
                      <p className="text-sm text-muted-foreground">
                        Pago inmediato. Comisión: ${(comisionStripeMonto / 100).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Total con comisión: ${(totalConComision / 100).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card 
                  className="cursor-pointer hover:border-primary transition-colors"
                  onClick={() => handleSelectPaymentMethod("transferencia")}
                >
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="p-3 bg-secondary/10 rounded-full">
                      <Building2 className="h-6 w-6 text-secondary" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">Transferencia / Depósito Bancario</p>
                      <p className="text-sm text-muted-foreground">Sube tu comprobante para revisión</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Step 3: Transferencia Upload */}
            {step === "transferencia-upload" && (
              <div className="space-y-4">
                <div className="bg-muted/50 rounded-lg p-4">
                  <p className="text-sm font-medium mb-2">Datos para transferencia:</p>
                  <DatosTransferencia concepto="Pollas Torneo" />
                  <Separator className="my-3" />
                  <p className="text-sm font-medium">
                    Monto a depositar: <span className="text-primary">${(totalAPagar / 100).toLocaleString('es-MX')} MXN</span>
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="comprobante">Comprobantes de pago</Label>
                  <div className="border-2 border-dashed rounded-lg p-6 text-center space-y-3">
                    {comprobanteFiles.length > 0 && (
                      <div className="space-y-2 text-left">
                        {comprobanteFiles.map((file, index) => (
                          <div
                            key={`${file.name}-${index}`}
                            className="flex items-center justify-between gap-2 rounded-md border px-3 py-2"
                          >
                            <span className="text-sm font-medium text-primary truncate">{file.name}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeComprobante(index)}
                            >
                              Quitar
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}

                    {comprobanteFiles.length < MAX_COMPROBANTES && (
                      <label htmlFor="comprobante" className="cursor-pointer block">
                        <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">
                          {comprobanteFiles.length === 0
                            ? "Haz clic o arrastra tus comprobantes aquí"
                            : "Agregar otro comprobante"}
                        </p>
                        <Input
                          id="comprobante"
                          type="file"
                          accept="image/*,.pdf"
                          multiple
                          className="hidden"
                          onChange={handleFileChange}
                        />
                      </label>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Puedes subir hasta {MAX_COMPROBANTES} archivos (imágenes o PDF), máximo 10MB cada uno.
                  </p>
                </div>

                <Button 
                  className="w-full" 
                  size="lg"
                  onClick={handleTransferenciaSubmit}
                  disabled={comprobanteFiles.length === 0 || uploading}
                >
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    "Enviar Comprobante"
                  )}
                </Button>

                <p className="text-xs text-center text-muted-foreground">
                  Las pollas se activarán cuando el equipo de finanzas apruebe tu pago.
                </p>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
