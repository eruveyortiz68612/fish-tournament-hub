import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  Brain, 
  AlertTriangle, 
  Clock, 
  DollarSign, 
  FileWarning,
  RefreshCw,
  Send,
  ChevronDown,
  ChevronUp
} from "lucide-react";

interface Alerta {
  tipo: 'capturas_pendientes' | 'cuentas_vencidas' | 'permisos_vencer';
  titulo: string;
  descripcion: string;
  prioridad: 'alta' | 'media' | 'baja';
  cantidad: number;
  detalles?: any[];
}

interface ResumenData {
  resumen: string;
  datos: {
    torneo: string;
    totalIngresos: number;
    totalGastos: number;
    balance: number;
    inscripcionesPagadas: number;
    inscripcionesPendientes: number;
    cuentasPorCobrar: number;
    pagosPendientes: number;
  };
}

interface AlertasData {
  alertas: Alerta[];
  torneo: string;
  generadoEn: string;
}

export function ResumenEjecutivo() {
  const [resumen, setResumen] = useState<ResumenData | null>(null);
  const [alertas, setAlertas] = useState<AlertasData | null>(null);
  const [loadingResumen, setLoadingResumen] = useState(false);
  const [loadingAlertas, setLoadingAlertas] = useState(false);
  const [expandedAlerta, setExpandedAlerta] = useState<string | null>(null);
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [lastWhatsAppSid, setLastWhatsAppSid] = useState<string | null>(null);
  const [lastWhatsAppStatus, setLastWhatsAppStatus] = useState<string | null>(null);
  const [lastWhatsAppError, setLastWhatsAppError] = useState<{ code?: string | number | null; message?: string | null } | null>(null);
  const [checkingWhatsAppStatus, setCheckingWhatsAppStatus] = useState(false);

  const normalizeWhatsAppTo = (input: string): string | null => {
    const raw = input.trim();
    if (!raw) return null;

    const noPrefix = raw.startsWith("whatsapp:") ? raw.slice("whatsapp:".length) : raw;
    const cleaned = noPrefix.replace(/[^\d+]/g, "");
    const withPlus = cleaned.startsWith("+") ? cleaned : `+${cleaned}`;

    // E.164: + and 10-15 digits
    if (!/^\+\d{10,15}$/.test(withPlus)) return null;
    return withPlus;
  };

  const fetchResumen = async () => {
    setLoadingResumen(true);
    try {
      const { data, error } = await supabase.functions.invoke('resumen-financiero-ai');
      if (error) throw error;
      setResumen(data);
      toast.success("Resumen generado");
    } catch (error: any) {
      console.error('Error:', error);
      toast.error(error.message || "Error al generar resumen");
    } finally {
      setLoadingResumen(false);
    }
  };

  const fetchAlertas = async () => {
    setLoadingAlertas(true);
    try {
      const { data, error } = await supabase.functions.invoke('alertas-staff');
      if (error) throw error;
      setAlertas(data);
      if (data.alertas.length === 0) {
        toast.success("Sin alertas pendientes");
      } else {
        toast.info(`${data.alertas.length} alerta(s) encontrada(s)`);
      }
    } catch (error: any) {
      console.error('Error:', error);
      toast.error(error.message || "Error al obtener alertas");
    } finally {
      setLoadingAlertas(false);
    }
  };

  const enviarResumenWhatsApp = async (telefono: string) => {
    if (!resumen) {
      toast.error("Primero genera un resumen");
      return;
    }

    setSendingWhatsApp(true);
    try {
      const mensaje = `📊 *RESUMEN FINANCIERO*\n\n${resumen.resumen}\n\n💰 Balance: $${resumen.datos.balance.toLocaleString()}`;

      const { data, error } = await supabase.functions.invoke('enviar-whatsapp', {
        body: { to: telefono, message: mensaje },
      });

      if (error) throw error;

      const sid = (data?.messageSid as string | undefined) ?? null;
      const status = (data?.status as string | undefined) ?? null;

      setLastWhatsAppSid(sid);
      setLastWhatsAppStatus(status);
      setLastWhatsAppError(null);

      toast.success(`Enviado (estado: ${status ?? 'queued'})${sid ? ` · SID: ${sid}` : ''}`);

      // Revisa automáticamente el estado después de unos segundos
      if (sid) {
        setTimeout(() => {
          void checkWhatsAppStatus(sid);
        }, 2500);
      }
    } catch (error: any) {
      console.error('Error:', error);
      toast.error(error.message || "Error al enviar WhatsApp");
    } finally {
      setSendingWhatsApp(false);
    }
  };

  const checkWhatsAppStatus = async (sid?: string) => {
    const messageSid = sid ?? lastWhatsAppSid;
    if (!messageSid) {
      toast.error("No hay un SID para revisar");
      return;
    }

    setCheckingWhatsAppStatus(true);
    try {
      const { data, error } = await supabase.functions.invoke('twilio-message-status', {
        body: { messageSid },
      });
      if (error) throw error;

      const status = data?.status as string | undefined;
      const errorCode = data?.errorCode as string | number | null | undefined;
      const errorMessage = data?.errorMessage as string | null | undefined;

      setLastWhatsAppStatus(status ?? null);
      setLastWhatsAppError({ code: errorCode ?? null, message: errorMessage ?? null });

      if (status === 'delivered') {
        toast.success(`Entregado (SID: ${messageSid})`);
      } else if (status === 'failed' || status === 'undelivered') {
        if (Number(errorCode) === 63015) {
          toast.error(
            "Error 63015: ese número NO está unido al Sandbox de WhatsApp. Desde ESE WhatsApp envía el 'join <código>' al +14155238886 (la unión expira cada 3 días) y vuelve a intentar."
          );
        } else {
          toast.error(
            `No entregado (${status}). ${errorCode ? `Código: ${errorCode}. ` : ''}${errorMessage ?? ''}`.trim()
          );
        }
      } else {
        toast.info(`Estado: ${status ?? 'desconocido'} (SID: ${messageSid})`);
      }
    } catch (error: any) {
      console.error('Error:', error);
      toast.error(error.message || "Error al consultar estado");
    } finally {
      setCheckingWhatsAppStatus(false);
    }
  };

  const getAlertaIcon = (tipo: string) => {
    switch (tipo) {
      case 'capturas_pendientes': return <Clock className="h-5 w-5" />;
      case 'cuentas_vencidas': return <DollarSign className="h-5 w-5" />;
      case 'permisos_vencer': return <FileWarning className="h-5 w-5" />;
      default: return <AlertTriangle className="h-5 w-5" />;
    }
  };

  const getPrioridadColor = (prioridad: string) => {
    switch (prioridad) {
      case 'alta': return 'destructive';
      case 'media': return 'default';
      case 'baja': return 'secondary';
      default: return 'outline';
    }
  };

  return (
    <div className="space-y-6">
      {/* Resumen Financiero con IA */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              Resumen Ejecutivo con IA
            </CardTitle>
            <CardDescription>
              Análisis financiero generado automáticamente
            </CardDescription>
          </div>
          <Button onClick={fetchResumen} disabled={loadingResumen} size="sm">
            <RefreshCw className={`h-4 w-4 mr-2 ${loadingResumen ? 'animate-spin' : ''}`} />
            {loadingResumen ? 'Generando...' : 'Generar'}
          </Button>
        </CardHeader>
        <CardContent>
          {loadingResumen ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-5/6" />
            </div>
          ) : resumen ? (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-4">
                <pre className="whitespace-pre-wrap text-sm font-sans">
                  {resumen.resumen}
                </pre>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div className="bg-green-500/10 rounded p-2">
                  <div className="text-muted-foreground">Ingresos</div>
                  <div className="font-semibold text-green-600">
                    ${resumen.datos.totalIngresos.toLocaleString()}
                  </div>
                </div>
                <div className="bg-red-500/10 rounded p-2">
                  <div className="text-muted-foreground">Gastos</div>
                  <div className="font-semibold text-red-600">
                    ${resumen.datos.totalGastos.toLocaleString()}
                  </div>
                </div>
                <div className={`rounded p-2 ${resumen.datos.balance >= 0 ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
                  <div className="text-muted-foreground">Balance</div>
                  <div className={`font-semibold ${resumen.datos.balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ${resumen.datos.balance.toLocaleString()}
                  </div>
                </div>
                <div className="bg-yellow-500/10 rounded p-2">
                  <div className="text-muted-foreground">Por Cobrar</div>
                  <div className="font-semibold text-yellow-600">
                    ${resumen.datos.cuentasPorCobrar.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex gap-2 flex-wrap">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => {
                      const telefono = prompt("Ingresa el número de WhatsApp en formato internacional (ej: +521234567890):");
                      if (!telefono) return;
                      const to = normalizeWhatsAppTo(telefono);
                      if (!to) {
                        toast.error("Número inválido. Usa formato +521234567890 (con código de país). ");
                        return;
                      }
                      enviarResumenWhatsApp(to);
                    }}
                    disabled={sendingWhatsApp}
                  >
                    <Send className="h-4 w-4 mr-2" />
                    {sendingWhatsApp ? 'Enviando...' : 'Enviar por WhatsApp'}
                  </Button>

                  {lastWhatsAppSid && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => checkWhatsAppStatus()}
                      disabled={checkingWhatsAppStatus}
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${checkingWhatsAppStatus ? 'animate-spin' : ''}`} />
                      {checkingWhatsAppStatus ? 'Revisando...' : 'Ver estado'}
                    </Button>
                  )}
                </div>

                {(lastWhatsAppStatus || lastWhatsAppSid) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {lastWhatsAppStatus && (
                      <Badge variant="outline">WhatsApp: {lastWhatsAppStatus}</Badge>
                    )}
                    {lastWhatsAppSid && (
                      <Badge variant="secondary">SID: {lastWhatsAppSid}</Badge>
                    )}
                    {lastWhatsAppError?.code != null && (
                      <Badge variant="destructive">Error {String(lastWhatsAppError.code)}</Badge>
                    )}
                    {lastWhatsAppError?.message && (
                      <span className="max-w-[52rem]">{lastWhatsAppError.message}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              Haz clic en "Generar" para obtener un resumen financiero con IA
            </p>
          )}
        </CardContent>
      </Card>

      {/* Alertas Inteligentes */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              Alertas Inteligentes
            </CardTitle>
            <CardDescription>
              Capturas pendientes, cuentas vencidas y permisos por vencer
            </CardDescription>
          </div>
          <Button onClick={fetchAlertas} disabled={loadingAlertas} size="sm" variant="outline">
            <RefreshCw className={`h-4 w-4 mr-2 ${loadingAlertas ? 'animate-spin' : ''}`} />
            {loadingAlertas ? 'Revisando...' : 'Revisar'}
          </Button>
        </CardHeader>
        <CardContent>
          {loadingAlertas ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : alertas ? (
            alertas.alertas.length > 0 ? (
              <div className="space-y-3">
                {alertas.alertas.map((alerta, idx) => (
                  <div 
                    key={idx}
                    className="border rounded-lg p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div 
                      className="flex items-center justify-between cursor-pointer"
                      onClick={() => setExpandedAlerta(expandedAlerta === `${idx}` ? null : `${idx}`)}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-full ${
                          alerta.prioridad === 'alta' ? 'bg-red-500/10 text-red-500' :
                          alerta.prioridad === 'media' ? 'bg-yellow-500/10 text-yellow-500' :
                          'bg-blue-500/10 text-blue-500'
                        }`}>
                          {getAlertaIcon(alerta.tipo)}
                        </div>
                        <div>
                          <div className="font-medium flex items-center gap-2">
                            {alerta.titulo}
                            <Badge variant={getPrioridadColor(alerta.prioridad) as any}>
                              {alerta.cantidad}
                            </Badge>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {alerta.descripcion}
                          </div>
                        </div>
                      </div>
                      {alerta.detalles && alerta.detalles.length > 0 && (
                        expandedAlerta === `${idx}` ? 
                          <ChevronUp className="h-5 w-5 text-muted-foreground" /> : 
                          <ChevronDown className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                    
                    {expandedAlerta === `${idx}` && alerta.detalles && (
                      <div className="mt-3 pl-12 space-y-2">
                        {alerta.detalles.map((detalle, dIdx) => (
                          <div key={dIdx} className="text-sm bg-muted/30 rounded p-2">
                            {Object.entries(detalle).map(([key, value]) => (
                              <span key={key} className="mr-3">
                                <span className="text-muted-foreground capitalize">{key}:</span>{' '}
                                <span className="font-medium">{String(value)}</span>
                              </span>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                
                <p className="text-xs text-muted-foreground text-right">
                  Última revisión: {new Date(alertas.generadoEn).toLocaleString()}
                </p>
              </div>
            ) : (
              <div className="text-center py-6 text-muted-foreground">
                <AlertTriangle className="h-10 w-10 mx-auto mb-2 opacity-20" />
                <p>Sin alertas pendientes</p>
              </div>
            )
          ) : (
            <p className="text-muted-foreground text-sm">
              Haz clic en "Revisar" para verificar alertas pendientes
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
