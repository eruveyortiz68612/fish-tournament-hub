import { useEffect, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  EyeOff,
  CreditCard,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { RefundDialog } from "./RefundDialog";

interface ReconcileSummary {
  total: number;
  reconciliadas: number;
  no_pagadas: number;
  errores: number;
  detalles: Array<{
    inscripcion_id: string;
    equipo?: string;
    estado: string;
    payment_intent?: string;
    monto?: number;
    error?: string;
  }>;
}

interface InscripcionDup {
  id: string;
  equipo_id: string;
  equipo_nombre: string;
  equipo_email?: string | null;
  estado_pago: string;
  metodo_pago: string;
  total: number;
  referencia: string | null;
  created_at: string;
}

interface DuplicateGroup {
  key: string;
  nombre_normalizado: string;
  inscripciones: InscripcionDup[];
}

interface AuditoriaCargo {
  charge_id: string;
  payment_intent: string | null;
  fecha: string;
  bruto: number;
  fee: number;
  neto: number;
  reembolsado: number;
  marca: string | null;
  tipo: string;
  inscripcion_id: string | null;
  equipo: string | null;
  registrado: boolean;
}

interface AuditoriaResult {
  ok: boolean;
  desde: string;
  cobros: number;
  bruto_total: number;
  fee_total: number;
  neto_total: number;
  reembolsado_total: number;
  faltantes_count: number;
  faltantes_neto: number;
  faltantes: AuditoriaCargo[];
  detalle: AuditoriaCargo[];
}

const IGNORED_KEY = "duplicados_ignorados_v1";

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function StripeReconcilePanel() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ReconcileSummary | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([]);
  const [loadingDups, setLoadingDups] = useState(false);
  const [ignored, setIgnored] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(IGNORED_KEY) || "[]");
    } catch {
      return [];
    }
  });

  const [refundTarget, setRefundTarget] = useState<InscripcionDup | null>(null);

  const [auditando, setAuditando] = useState(false);
  const [auditoria, setAuditoria] = useState<AuditoriaResult | null>(null);

  const handleAuditar = async () => {
    setAuditando(true);
    setAuditoria(null);
    try {
      const { data, error } = await supabase.functions.invoke<AuditoriaResult>(
        "stripe-auditoria-pagos",
        { body: { desde: "2026-08-01" } },
      );
      if (error) throw error;
      if (!data) throw new Error("Sin respuesta de la función");
      setAuditoria(data);
      if (data.faltantes_count > 0) {
        toast.warning(
          `${data.faltantes_count} cobro(s) con tarjeta sin registrar en Finanzas`,
        );
      } else {
        toast.success("Todos los cobros con tarjeta están registrados");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error desconocido";
      toast.error(`Error: ${msg}`);
    } finally {
      setAuditando(false);
    }
  };

  const handleReconcile = async () => {
    setLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke<ReconcileSummary>(
        "stripe-reconciliar-pendientes",
        { body: {} },
      );
      if (error) throw error;
      if (!data) throw new Error("Sin respuesta de la función");

      setResult(data);
      if (data.reconciliadas > 0) {
        toast.success(`${data.reconciliadas} inscripción(es) reconciliada(s)`);
      } else if (data.total === 0) {
        toast.info("No hay inscripciones Stripe pendientes");
      } else {
        toast.info("Sin pagos confirmados en Stripe para reconciliar");
      }
      // re-cargar duplicados después de reconciliar
      fetchDuplicates();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error desconocido";
      toast.error(`Error: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchDuplicates = async () => {
    setLoadingDups(true);
    try {
      const { data, error } = await supabase
        .from("inscripciones")
        .select(
          "id, equipo_id, estado_pago, metodo_pago, total, referencia, created_at, equipos(nombre, email)",
        )
        .in("estado_pago", ["PAGADO", "PENDIENTE_PAGO", "EN_REVISION"])
        .order("created_at", { ascending: true });
      if (error) throw error;

      const flat: InscripcionDup[] = (data || []).map((r: any) => ({
        id: r.id,
        equipo_id: r.equipo_id,
        equipo_nombre: r.equipos?.nombre ?? "(sin nombre)",
        equipo_email: r.equipos?.email,
        estado_pago: r.estado_pago,
        metodo_pago: r.metodo_pago,
        total: r.total,
        referencia: r.referencia,
        created_at: r.created_at,
      }));

      const groups = new Map<string, InscripcionDup[]>();
      flat.forEach((i) => {
        const key = normalize(i.equipo_nombre);
        if (!key) return;
        const arr = groups.get(key) ?? [];
        arr.push(i);
        groups.set(key, arr);
      });

      const dups: DuplicateGroup[] = [];
      groups.forEach((arr, key) => {
        if (arr.length < 2) return;
        // al menos uno debe ser PAGADO para ser sospechoso
        const tienePagado = arr.some((i) => i.estado_pago === "PAGADO");
        if (!tienePagado) return;
        dups.push({ key, nombre_normalizado: key, inscripciones: arr });
      });

      setDuplicates(dups);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error cargando duplicados";
      console.error(msg);
    } finally {
      setLoadingDups(false);
    }
  };

  useEffect(() => {
    fetchDuplicates();
  }, []);

  const visibleDups = useMemo(
    () => duplicates.filter((d) => !ignored.includes(d.key)),
    [duplicates, ignored],
  );

  const ignoreGroup = (key: string) => {
    const next = [...ignored, key];
    setIgnored(next);
    localStorage.setItem(IGNORED_KEY, JSON.stringify(next));
    toast.success("Marcado como no duplicado");
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Reconciliación de Pagos Stripe
          </CardTitle>
          <CardDescription>
            Busca pagos completados en Stripe que quedaron pendientes en el
            sistema (por ejemplo, si el usuario cerró el navegador después de
            pagar).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={handleReconcile} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Reconciliando...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Reconciliar pagos pendientes
              </>
            )}
          </Button>

          {result && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="rounded-md border p-3">
                  <div className="text-muted-foreground text-xs">
                    Total revisadas
                  </div>
                  <div className="text-2xl font-semibold">{result.total}</div>
                </div>
                <div className="rounded-md border p-3 border-success/40">
                  <div className="text-muted-foreground text-xs">
                    Reconciliadas
                  </div>
                  <div className="text-2xl font-semibold text-success">
                    {result.reconciliadas}
                  </div>
                </div>
                <div className="rounded-md border p-3">
                  <div className="text-muted-foreground text-xs">
                    Sin pago en Stripe
                  </div>
                  <div className="text-2xl font-semibold">
                    {result.no_pagadas}
                  </div>
                </div>
                <div className="rounded-md border p-3 border-destructive/40">
                  <div className="text-muted-foreground text-xs">Errores</div>
                  <div className="text-2xl font-semibold text-destructive">
                    {result.errores}
                  </div>
                </div>
              </div>

              {result.detalles.length > 0 && (
                <div className="border rounded-md divide-y max-h-64 overflow-y-auto">
                  {result.detalles.map((d) => (
                    <div
                      key={d.inscripcion_id}
                      className="p-3 text-sm flex items-start gap-2"
                    >
                      {d.estado === "reconciliada" ? (
                        <CheckCircle2 className="h-4 w-4 text-success mt-0.5 shrink-0" />
                      ) : d.estado === "error" ? (
                        <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                      )}
                      <div className="flex-1">
                        <div className="font-medium">
                          {d.equipo || d.inscripcion_id}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {d.estado === "reconciliada" &&
                            `Pagado: $${((d.monto || 0) / 100).toLocaleString()} · ${d.payment_intent}`}
                          {d.estado === "sin_pago_en_stripe" &&
                            "No se encontró pago confirmado en Stripe"}
                          {d.estado === "error" && d.error}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Auditoría de pagos con tarjeta
          </CardTitle>
          <CardDescription>
            Compara todos los cobros con tarjeta contra el reporte de ingresos y
            muestra los que no estén registrados. Solo lectura, no modifica nada.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={handleAuditar} disabled={auditando} variant="outline">
            {auditando ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Auditando...
              </>
            ) : (
              <>
                <CreditCard className="h-4 w-4 mr-2" />
                Auditar pagos con tarjeta
              </>
            )}
          </Button>

          {auditoria && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="rounded-md border p-3">
                  <div className="text-muted-foreground text-xs">Cobros</div>
                  <div className="text-2xl font-semibold">
                    {auditoria.cobros}
                  </div>
                </div>
                <div className="rounded-md border p-3">
                  <div className="text-muted-foreground text-xs">Cobrado</div>
                  <div className="text-xl font-semibold">
                    ${(auditoria.bruto_total / 100).toLocaleString("es-MX")}
                  </div>
                </div>
                <div className="rounded-md border p-3">
                  <div className="text-muted-foreground text-xs">
                    Comisiones
                  </div>
                  <div className="text-xl font-semibold">
                    ${(auditoria.fee_total / 100).toLocaleString("es-MX")}
                  </div>
                </div>
                <div className="rounded-md border p-3 border-success/40">
                  <div className="text-muted-foreground text-xs">
                    Neto al banco
                  </div>
                  <div className="text-xl font-semibold text-success">
                    ${(auditoria.neto_total / 100).toLocaleString("es-MX")}
                  </div>
                </div>
              </div>

              {auditoria.faltantes_count > 0 && (
                <div className="rounded-md border border-destructive/40 p-3 text-sm">
                  <div className="font-medium text-destructive">
                    {auditoria.faltantes_count} cobro(s) sin registrar · $
                    {(auditoria.faltantes_neto / 100).toLocaleString("es-MX")}
                  </div>
                </div>
              )}

              <div className="border rounded-md divide-y max-h-80 overflow-y-auto">
                {auditoria.detalle.map((c) => (
                  <div
                    key={c.charge_id}
                    className="p-3 text-sm flex items-start gap-2"
                  >
                    {c.registrado ? (
                      <CheckCircle2 className="h-4 w-4 text-success mt-0.5 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                    )}
                    <div className="flex-1">
                      <div className="font-medium flex items-center gap-2 flex-wrap">
                        {c.equipo || "(equipo no identificado)"}
                        <Badge variant="outline" className="text-[10px]">
                          {c.tipo === "polla" ? "Pollas" : "Inscripción"}
                        </Badge>
                        {!c.registrado && (
                          <Badge variant="destructive" className="text-[10px]">
                            Sin registrar
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(c.fecha).toLocaleString("es-MX", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                        {" · "}
                        Cobrado ${(c.bruto / 100).toLocaleString("es-MX")}
                        {" · "}
                        Comisión ${(c.fee / 100).toLocaleString("es-MX")}
                        {" · "}
                        Neto ${(c.neto / 100).toLocaleString("es-MX")}
                        {c.marca ? ` · ${c.marca}` : ""}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />
            Posibles pagos duplicados
            {visibleDups.length > 0 && (
              <Badge variant="destructive">{visibleDups.length}</Badge>
            )}
          </CardTitle>
          <CardDescription>
            Equipos con nombres similares (ignorando tildes y mayúsculas) que
            podrían ser inscripciones duplicadas. Revisa cada caso antes de
            reembolsar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingDups ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : visibleDups.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              ✓ No se detectaron posibles duplicados.
            </p>
          ) : (
            visibleDups.map((g) => (
              <div key={g.key} className="border rounded-lg p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm">
                    <div className="font-semibold">
                      Grupo: "{g.inscripciones[0].equipo_nombre}"
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {g.inscripciones.length} inscripciones detectadas
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => ignoreGroup(g.key)}
                  >
                    <EyeOff className="h-4 w-4 mr-1" />
                    No es duplicado
                  </Button>
                </div>
                <div className="grid md:grid-cols-2 gap-3">
                  {g.inscripciones.map((i, idx) => {
                    const sorted = [...g.inscripciones].sort(
                      (a, b) =>
                        new Date(a.created_at).getTime() -
                        new Date(b.created_at).getTime(),
                    );
                    const isOldest = sorted[0].id === i.id;
                    const isNewest = sorted[sorted.length - 1].id === i.id;
                    return (
                      <div
                        key={i.id}
                        className="border rounded-md p-3 space-y-2 bg-muted/30"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="font-medium text-sm">
                            {i.equipo_nombre}
                          </div>
                          <div className="flex items-center gap-1">
                            {isOldest && g.inscripciones.length > 1 && (
                              <Badge variant="secondary" className="text-[10px]">
                                Más antiguo
                              </Badge>
                            )}
                            {isNewest && g.inscripciones.length > 1 && !isOldest && (
                              <Badge variant="secondary" className="text-[10px]">
                                Más reciente
                              </Badge>
                            )}
                            <Badge
                              variant={
                                i.estado_pago === "PAGADO" ? "default" : "outline"
                              }
                              className="text-xs"
                            >
                              {i.estado_pago}
                            </Badge>
                          </div>
                        </div>
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          {i.equipo_email && <div>📧 {i.equipo_email}</div>}
                          <div>
                            📅{" "}
                            {new Date(i.created_at).toLocaleString("es-MX", {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </div>
                          <div>
                            💳 {i.metodo_pago} ·{" "}
                            <strong>
                              $
                              {(i.total / 100).toLocaleString("es-MX", {
                                minimumFractionDigits: 2,
                              })}
                            </strong>
                          </div>
                          {i.referencia && (
                            <div className="font-mono text-[10px] break-all">
                              {i.referencia}
                            </div>
                          )}
                        </div>
                        {i.estado_pago === "PAGADO" &&
                          i.metodo_pago === "stripe" &&
                          i.referencia?.startsWith("pi_") && (
                            <Button
                              variant="destructive"
                              size="sm"
                              className="w-full"
                              onClick={() => setRefundTarget(i)}
                            >
                              Reembolsar este pago ($
                              {(i.total / 100).toLocaleString("es-MX", {
                                minimumFractionDigits: 2,
                              })}
                              )
                            </Button>
                          )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {refundTarget && (
        <RefundDialog
          open={!!refundTarget}
          onOpenChange={(o) => !o && setRefundTarget(null)}
          paymentIntent={refundTarget.referencia!}
          inscripcionId={refundTarget.id}
          equipoNombre={refundTarget.equipo_nombre}
          monto={refundTarget.total}
          onSuccess={() => {
            setRefundTarget(null);
            fetchDuplicates();
          }}
        />
      )}
    </div>
  );
}
