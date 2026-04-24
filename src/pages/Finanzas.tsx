import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DollarSign, TrendingUp, TrendingDown, PieChart, Calendar, Plus, Pencil, Trash2, FileDown, Printer, RotateCcw, CheckCircle2, Circle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip as UITooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart as RePieChart, Pie, Cell } from "recharts";
import { toast } from "sonner";
import { IngresoForm } from "@/components/finanzas/IngresoForm";
import { GastoForm } from "@/components/finanzas/GastoForm";
import { PresupuestoForm } from "@/components/finanzas/PresupuestoForm";
import { PagoForm } from "@/components/finanzas/PagoForm";
import { CuentaPorCobrarForm } from "@/components/finanzas/CuentaPorCobrarForm";
import { InscripcionesPendientes } from "@/components/finanzas/InscripcionesPendientes";
import { BeneficiariosTab } from "@/components/finanzas/BeneficiariosTab";
import { CuentasBancariasTab } from "@/components/finanzas/CuentasBancariasTab";
import { ConciliacionAutomaticaTab } from "@/components/finanzas/ConciliacionAutomaticaTab";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getStripeChargeStatusInfo,
  STRIPE_FAILED_STATUSES,
} from "@/lib/torneoConfig";

// Pequeño helper local: badge clickeable con tooltip, para la columna "Estado / Payout"
const BadgeBtn = ({
  children,
  onClick,
  className,
  tooltip,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  tooltip?: string;
}) => (
  <TooltipProvider>
    <UITooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onClick}
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors hover:opacity-80 cursor-pointer ${className || ""}`}
        >
          {children}
        </button>
      </TooltipTrigger>
      {tooltip && (
        <TooltipContent>
          <p className="text-xs whitespace-pre-line max-w-[260px]">{tooltip}</p>
        </TooltipContent>
      )}
    </UITooltip>
  </TooltipProvider>
);

const COLORS = ['hsl(var(--primary))', 'hsl(var(--secondary))', 'hsl(var(--accent))', 'hsl(var(--muted))'];

const Finanzas = () => {
  const [ingresos, setIngresos] = useState<any[]>([]);
  const [gastos, setGastos] = useState<any[]>([]);
  const [presupuestos, setPresupuestos] = useState<any[]>([]);
  const [conciliaciones, setConciliaciones] = useState<any[]>([]);
  const [pagos, setPagos] = useState<any[]>([]);
  const [cuentasPorCobrar, setCuentasPorCobrar] = useState<any[]>([]);
  const [torneos, setTorneos] = useState<any[]>([]);
  const [torneosActivos, setTorneosActivos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTorneoId, setSelectedTorneoId] = useState<string>("todos");
  
  // Dialog states
  const [ingresoDialogOpen, setIngresoDialogOpen] = useState(false);
  const [gastoDialogOpen, setGastoDialogOpen] = useState(false);
  const [presupuestoDialogOpen, setPresupuestoDialogOpen] = useState(false);
  const [pagoDialogOpen, setPagoDialogOpen] = useState(false);
  const [cuentaPorCobrarDialogOpen, setCuentaPorCobrarDialogOpen] = useState(false);
  const [editingIngreso, setEditingIngreso] = useState<any>(null);
  const [editingGasto, setEditingGasto] = useState<any>(null);
  const [editingPresupuesto, setEditingPresupuesto] = useState<any>(null);
  const [editingPago, setEditingPago] = useState<any>(null);
  const [editingCuentaPorCobrar, setEditingCuentaPorCobrar] = useState<any>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; type: string; id: string }>({ open: false, type: "", id: "" });
  const [downloadingRecibos, setDownloadingRecibos] = useState(false);
  const [downloadingReciboId, setDownloadingReciboId] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());

  const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

  const downloadReciboPdf = async (inscripcionId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Debes iniciar sesión");
        return;
      }
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const response = await fetch(
        `${supabaseUrl}/functions/v1/generar-recibo-pdf?id=${inscripcionId}`,
        { headers: { Authorization: `Bearer ${session.access_token}` } }
      );
      if (!response.ok) throw new Error("Error al generar recibo");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `recibo-${inscripcionId.slice(0, 8).toUpperCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      toast.error(error.message || "Error al descargar recibo");
    }
  };

  const handleDownloadIndividual = async (inscripcionId: string) => {
    setDownloadingReciboId(inscripcionId);
    await downloadReciboPdf(inscripcionId);
    setDownloadingReciboId(null);
  };

  const handleDownloadMasivo = async () => {
    const inscripcionIngresos = ingresos.filter(
      (i) => i.tipo === "inscripcion" && i.referencia && isUuid(i.referencia)
    );
    if (inscripcionIngresos.length === 0) {
      toast.info("No hay recibos de inscripción para descargar");
      return;
    }
    setDownloadingRecibos(true);
    toast.info(`Descargando ${inscripcionIngresos.length} recibos...`);
    for (let idx = 0; idx < inscripcionIngresos.length; idx++) {
      await downloadReciboPdf(inscripcionIngresos[idx].referencia);
      if (idx < inscripcionIngresos.length - 1) {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    toast.success("Descarga masiva completada");
    setDownloadingRecibos(false);
  };

  useEffect(() => {
    checkAccess();
    fetchTorneos();
  }, []);

  // Fetch data when selectedTorneoId changes
  useEffect(() => {
    if (torneos.length > 0 || selectedTorneoId === "todos") {
      fetchData();
    }
  }, [selectedTorneoId]);

  const checkAccess = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Debes iniciar sesión");
      return;
    }

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const hasAccess = roles?.some(r => r.role === "FINANZAS" || r.role === "ADMIN");
    if (!hasAccess) {
      toast.error("No tienes permisos para acceder a esta página");
    }
  };

  const fetchTorneos = async () => {
    const { data: torneosData } = await supabase
      .from("torneos")
      .select("id, nombre, activo, finalizado, modalidad")
      .order("created_at", { ascending: false });

    const allTorneos = torneosData || [];
    setTorneos(allTorneos);

    const activos = allTorneos.filter(t => t.activo === true && t.finalizado === false);
    setTorneosActivos(activos);

    // Auto-select active tournament
    if (activos.length > 0) {
      setSelectedTorneoId(activos[0].id);
    } else {
      setSelectedTorneoId("todos");
      fetchData();
    }
  };

  const [ingresoEquipoMap, setIngresoEquipoMap] = useState<Record<string, string>>({});
  const [ingresoComprobanteMap, setIngresoComprobanteMap] = useState<Record<string, boolean>>({});
  const [reembolsosMap, setReembolsosMap] = useState<Record<string, { refund_id: string; status: string; created_at: string }>>({});
  const [stripeMetaMap, setStripeMetaMap] = useState<Record<string, { charge_status: string | null; net_amount: number | null; payout_paid: boolean; payout_status: string | null; error?: string }>>({});
  const [stripeMetaLoading, setStripeMetaLoading] = useState(false);
  const [movBancarioMap, setMovBancarioMap] = useState<Record<string, { monto: number; fecha: string }>>({});

  // Nuevo: charge status detallado desde stripe-payouts-summary (incluye payout, refunds, disputes, etc.)
  type ChargeStatus = {
    pi: string;
    status: string;
    amount: number;
    net: number | null;
    fee: number | null;
    last_payment_error: { code: string | null; message: string | null } | null;
    disputed: boolean;
    refunded: boolean;
    amount_refunded: number;
    payout: { id: string | null; status: string | null; arrival_date: string | null; failure_message: string | null };
  };
  const [chargeStatusMap, setChargeStatusMap] = useState<Record<string, ChargeStatus>>({});
  const [problemCharges, setProblemCharges] = useState<any[]>([]);
  const [payoutsLoading, setPayoutsLoading] = useState(false);
  const [stripeDetailOpen, setStripeDetailOpen] = useState(false);
  const [stripeDetailData, setStripeDetailData] = useState<ChargeStatus | null>(null);

  const fetchPayoutsSummary = useCallback(async () => {
    setPayoutsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("stripe-payouts-summary", { body: {} });
      if (error || !data) {
        setChargeStatusMap({});
        setProblemCharges([]);
        return;
      }
      const map: Record<string, ChargeStatus> = {};
      (data.charges || []).forEach((c: ChargeStatus) => {
        map[c.pi] = c;
      });
      setChargeStatusMap(map);
      setProblemCharges(data.problem_charges || []);
    } catch {
      setChargeStatusMap({});
      setProblemCharges([]);
    } finally {
      setPayoutsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPayoutsSummary();
  }, [fetchPayoutsSummary]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const filter = selectedTorneoId !== "todos" ? selectedTorneoId : null;

      let ingresosQ = supabase.from("ingresos").select("*").order("fecha", { ascending: false });
      let gastosQ = supabase.from("gastos").select("*").order("fecha", { ascending: false });
      let presupuestosQ = supabase.from("presupuestos").select("*");
      let conciliacionesQ = supabase.from("conciliaciones").select("*").order("fecha", { ascending: false });
      let pagosQ = supabase.from("pagos").select("*").order("fecha_programada", { ascending: false });
      let cuentasPorCobrarQ = supabase.from("cuentas_por_cobrar").select("*").order("fecha_programada", { ascending: false });

      if (filter) {
        ingresosQ = ingresosQ.eq("torneo_id", filter);
        gastosQ = gastosQ.eq("torneo_id", filter);
        presupuestosQ = presupuestosQ.eq("torneo_id", filter);
        conciliacionesQ = conciliacionesQ.eq("torneo_id", filter);
        pagosQ = pagosQ.eq("torneo_id", filter);
        cuentasPorCobrarQ = cuentasPorCobrarQ.eq("torneo_id", filter);
      }

      const [ingresosData, gastosData, presupuestosData, conciliacionesData, pagosData, cuentasPorCobrarData] = await Promise.all([
        ingresosQ,
        gastosQ,
        presupuestosQ,
        conciliacionesQ,
        pagosQ,
        cuentasPorCobrarQ,
      ]);

      setIngresos(ingresosData.data || []);
      setGastos(gastosData.data || []);
      setPresupuestos(presupuestosData.data || []);
      setConciliaciones(conciliacionesData.data || []);
      setPagos(pagosData.data || []);
      setCuentasPorCobrar(cuentasPorCobrarData.data || []);

      // Cargar reembolsos por payment_intent (referencia de los ingresos Stripe)
      const piRefs = (ingresosData.data || [])
        .map((i: any) => i.referencia)
        .filter((r: string) => typeof r === "string" && r.startsWith("pi_"));
      if (piRefs.length > 0) {
        const { data: refunds } = await supabase
          .from("reembolsos_log")
          .select("payment_intent, refund_id, status, created_at")
          .in("payment_intent", piRefs);
        const rmap: Record<string, { refund_id: string; status: string; created_at: string }> = {};
        (refunds || []).forEach((r: any) => {
          rmap[r.payment_intent] = { refund_id: r.refund_id, status: r.status, created_at: r.created_at };
        });
        setReembolsosMap(rmap);
      } else {
        setReembolsosMap({});
      }

      // Cargar movimientos bancarios conciliados con los ingresos no-Stripe
      const ingresoIds = (ingresosData.data || [])
        .filter((i: any) => !(typeof i.referencia === "string" && i.referencia.startsWith("pi_")))
        .map((i: any) => i.id);
      if (ingresoIds.length > 0) {
        const { data: movs } = await supabase
          .from("movimientos_bancarios")
          .select("monto, fecha, registro_conciliado_id, registro_conciliado_tipo")
          .eq("registro_conciliado_tipo", "ingreso")
          .in("registro_conciliado_id", ingresoIds);
        const mmap: Record<string, { monto: number; fecha: string }> = {};
        (movs || []).forEach((m: any) => {
          if (m.registro_conciliado_id) {
            mmap[m.registro_conciliado_id] = { monto: m.monto, fecha: m.fecha };
          }
        });
        setMovBancarioMap(mmap);
      } else {
        setMovBancarioMap({});
      }

      // Verificar en vivo contra Stripe (no bloqueante)
      if (piRefs.length > 0) {
        setStripeMetaLoading(true);
        supabase.functions
          .invoke("stripe-bulk-net-amounts", { body: { payment_intents: piRefs } })
          .then(({ data: stripeData, error: stripeErr }) => {
            if (stripeErr) {
              setStripeMetaMap({});
            } else {
              const smap: Record<string, any> = {};
              (stripeData?.results || []).forEach((r: any) => {
                smap[r.pi] = {
                  charge_status: r.charge_status,
                  net_amount: r.net_amount,
                  payout_paid: r.payout_paid,
                  payout_status: r.payout_status,
                  error: r.error,
                };
              });
              setStripeMetaMap(smap);
            }
          })
          .catch(() => setStripeMetaMap({}))
          .finally(() => setStripeMetaLoading(false));
      } else {
        setStripeMetaMap({});
      }

      const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
      const inscripcionIngresos = (ingresosData.data || []).filter((i: any) => i.tipo === "inscripcion" && i.referencia);
      const inscripcionIds = inscripcionIngresos
        .map((i: any) => i.referencia)
        .filter((ref: string) => isUuid(ref));

      if (inscripcionIds.length > 0) {
        const { data: inscData, error: inscError } = await supabase
          .from("inscripciones")
          .select("id, equipo_id, ficha_url, equipo:equipos(nombre), torneo:torneos(modalidad)")
          .in("id", inscripcionIds);

        if (inscError) throw inscError;

        const equipoIds = [...new Set((inscData || []).map((insc: any) => insc.equipo_id).filter(Boolean))];
        let participantesPorEquipo: Record<string, Array<{ nombre: string; rol_en_equipo: string }>> = {};

        if (equipoIds.length > 0) {
          const { data: participantesData, error: participantesError } = await supabase
            .from("participantes")
            .select("equipo_id, nombre, rol_en_equipo, created_at")
            .in("equipo_id", equipoIds)
            .order("created_at", { ascending: true });

          if (participantesError) throw participantesError;

          participantesPorEquipo = (participantesData || []).reduce((acc: Record<string, Array<{ nombre: string; rol_en_equipo: string }>>, participante: any) => {
            if (!acc[participante.equipo_id]) acc[participante.equipo_id] = [];
            acc[participante.equipo_id].push({
              nombre: participante.nombre,
              rol_en_equipo: participante.rol_en_equipo,
            });
            return acc;
          }, {});
        }

        const map: Record<string, string> = {};
        const comprobanteMap: Record<string, boolean> = {};

        inscData?.forEach((insc: any) => {
          const participantePrincipal = participantesPorEquipo[insc.equipo_id]?.find(
            (participante) => participante.rol_en_equipo === "Participante"
          )?.nombre;

          if (insc.id) {
            map[insc.id] = insc.torneo?.modalidad === "JUNIOR"
              ? participantePrincipal || insc.equipo?.nombre || "—"
              : insc.equipo?.nombre || "—";
            comprobanteMap[insc.id] = Boolean(insc.ficha_url);
          }
        });

        setIngresoEquipoMap(map);
        setIngresoComprobanteMap(comprobanteMap);
      } else {
        setIngresoEquipoMap({});
        setIngresoComprobanteMap({});
      }
    } catch (error) {
      toast.error("Error al cargar datos financieros");
    } finally {
      setLoading(false);
      setLastUpdatedAt(new Date());
    }
  };

  // Auto-refresh when tab regains focus (after >30s)
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        const stale = !lastUpdatedAt || Date.now() - lastUpdatedAt.getTime() > 30_000;
        if (stale) fetchData();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [lastUpdatedAt, selectedTorneoId]);

  // Realtime: refrescar cuando entren nuevos ingresos o inscripciones
  useEffect(() => {
    const channel = supabase
      .channel("finanzas-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "ingresos" }, () => {
        fetchData();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "inscripciones" }, () => {
        fetchData();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedTorneoId]);

  // Tick cada 30s para refrescar el "hace X min"
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const formatLastUpdated = () => {
    if (!lastUpdatedAt) return "Nunca";
    const diffSec = Math.max(0, Math.floor((nowTick - lastUpdatedAt.getTime()) / 1000));
    if (diffSec < 60) return "hace unos segundos";
    const min = Math.floor(diffSec / 60);
    if (min < 60) return `hace ${min} min`;
    const h = Math.floor(min / 60);
    return `hace ${h} h`;
  };

  const getSelectedTorneoModalidad = () => {
    if (selectedTorneoId === "todos") return null;
    return torneos.find(t => t.id === selectedTorneoId)?.modalidad || null;
  };

  const selectedModalidad = getSelectedTorneoModalidad();
  const equipoLabel = selectedModalidad === 'JUNIOR' ? 'Participante' : 'Equipo';

  const getTorneoNombre = (torneoId: string) => {
    return torneos.find(t => t.id === torneoId)?.nombre || "Torneo";
  };

  // Helper: calcular monto efectivamente transferido a la cuenta de Masters del Golfo.
  // Regla estricta: solo cuenta dinero realmente depositado o en tránsito confirmado por Stripe/Banco.
  // - Stripe con net real (succeeded) → usar net real (cuenta como dinero de MDG, payout puede estar en tránsito).
  // - Stripe en estados de fallo → 0.
  // - Stripe sin net (succeeded sin propagar, pending, processing, etc.) → 0 (pendiente de confirmar).
  // - Manual con movimiento bancario conciliado → monto del movimiento.
  // - Manual sin conciliar → 0 (pendiente de confirmar).
  const getMontoTransferido = (
    ing: any
  ): {
    monto: number;
    confirmado: boolean;
    fuente: "stripe" | "stripe_pendiente" | "banco" | "manual_confirmado" | "pendiente" | "fallido";
  } => {
    const ref = ing.referencia;
    const isStripe = typeof ref === "string" && ref.startsWith("pi_");
    if (isStripe) {
      const meta = stripeMetaMap[ref];
      // Estado de fallo conocido → no llega dinero
      if (meta && meta.charge_status && STRIPE_FAILED_STATUSES.has(meta.charge_status)) {
        return { monto: 0, confirmado: false, fuente: "fallido" };
      }
      // Net real disponible → cuenta como transferido (payout_paid indica si ya llegó al banco)
      if (meta && typeof meta.net_amount === "number") {
        return { monto: meta.net_amount, confirmado: meta.payout_paid, fuente: "stripe" };
      }
      // Sin net real → no sumar a totales hasta que Stripe confirme
      return { monto: 0, confirmado: false, fuente: "stripe_pendiente" };
    }
    // Manual: si está conciliado contra movimiento bancario, usar ese monto (prioridad).
    const mov = movBancarioMap[ing.id];
    if (mov) {
      return { monto: mov.monto, confirmado: true, fuente: "banco" };
    }
    // Manual marcado como pendiente de confirmación → no suma.
    if (ing.pendiente_confirmacion === true) {
      return { monto: 0, confirmado: false, fuente: "pendiente" };
    }
    // Manual confirmado por default → cuenta el bruto registrado.
    return { monto: ing.monto, confirmado: true, fuente: "manual_confirmado" };
  };

  // Helper: Renderiza el badge "Estado / Payout" universal para cualquier ingreso.
  // Cubre 14 casos descritos en el plan: Stripe (paid, en tránsito, sin programar, fallido,
  // requires_action, en proceso, disputado, reembolsado total/parcial, payout fallido) y
  // manuales (SPEI confirmado, conciliado banco, pendiente, efectivo, desconocido).
  const formatShortDate = (iso?: string | null) => {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString("es-MX", { day: "2-digit", month: "short" });
    } catch {
      return "";
    }
  };

  const renderPayoutBadge = (ingreso: any) => {
    const ref = ingreso.referencia;
    const isStripe = typeof ref === "string" && ref.startsWith("pi_");
    const isRefundedDb = !!ingreso.reembolsado_at;

    // ----- STRIPE -----
    if (isStripe) {
      const cs = chargeStatusMap[ref];
      // Si no tenemos respuesta aún
      if (!cs) {
        if (payoutsLoading) {
          return <span className="text-muted-foreground/60 text-xs">…</span>;
        }
        return (
          <Badge variant="outline" className="text-[10px] cursor-help border-muted-foreground/40 text-muted-foreground">
            ❓ Desconocido
          </Badge>
        );
      }

      const onClick = () => {
        setStripeDetailData(cs);
        setStripeDetailOpen(true);
      };

      // Reembolso total
      if (cs.refunded || isRefundedDb) {
        const fechaReem = ingreso.reembolsado_at ? formatShortDate(ingreso.reembolsado_at) : "";
        return (
          <BadgeBtn onClick={onClick} className="border-[hsl(280_60%_50%)] text-[hsl(280_60%_50%)]" tooltip={`Cargo reembolsado${fechaReem ? ` el ${fechaReem}` : ""}. No aplica payout.`}>
            ↩ Reembolsado{fechaReem ? ` · ${fechaReem}` : ""}
          </BadgeBtn>
        );
      }
      // Reembolso parcial
      if (cs.amount_refunded > 0 && cs.amount_refunded < cs.amount) {
        return (
          <BadgeBtn onClick={onClick} className="border-[hsl(280_50%_65%)] text-[hsl(280_50%_65%)]" tooltip={`Reembolso parcial ${formatCurrency(cs.amount_refunded)} de ${formatCurrency(cs.amount)}.`}>
            ↩ Reembolso parcial
          </BadgeBtn>
        );
      }
      // Disputa
      if (cs.disputed) {
        return (
          <BadgeBtn onClick={onClick} className="border-destructive bg-destructive/10 text-destructive" tooltip="Hay una disputa abierta en Stripe, monto retenido.">
            ⚠ En disputa
          </BadgeBtn>
        );
      }
      // Estados fallidos del cobro
      if (cs.status === "failed" || cs.status === "canceled") {
        const errMsg = cs.last_payment_error?.message || cs.last_payment_error?.code || "sin detalle";
        return (
          <BadgeBtn onClick={onClick} className="border-destructive text-destructive" tooltip={`El cargo en Stripe falló: ${errMsg}`}>
            ✗ Cobro fallido
          </BadgeBtn>
        );
      }
      if (cs.status === "requires_action" || cs.status === "requires_payment_method" || cs.status === "requires_confirmation") {
        return (
          <BadgeBtn onClick={onClick} className="border-[hsl(25_90%_55%)] text-[hsl(25_90%_55%)]" tooltip="El cliente necesita completar autenticación 3DS o cambiar método de pago.">
            ⚠ Acción requerida
          </BadgeBtn>
        );
      }
      if (cs.status === "processing") {
        return (
          <BadgeBtn onClick={onClick} className="border-primary text-primary" tooltip="Stripe aún no confirma el cobro.">
            ⏱ Cobro en proceso
          </BadgeBtn>
        );
      }
      // succeeded → revisar payout
      if (cs.status === "succeeded") {
        const po = cs.payout;
        if (po.status === "failed" || po.status === "canceled") {
          return (
            <BadgeBtn onClick={onClick} className="border-destructive bg-destructive/10 text-destructive" tooltip={`El depósito ${po.id} falló: ${po.failure_message || "sin detalle"}.`}>
              ⚠ Payout fallido
            </BadgeBtn>
          );
        }
        if (po.status === "paid") {
          const arr = formatShortDate(po.arrival_date);
          const shortPo = po.id ? po.id.slice(0, 9) + "…" : "";
          return (
            <BadgeBtn onClick={onClick} className="border-success text-success" tooltip={`Depositado en cuenta MDG el ${arr || "—"} · Neto ${formatCurrency(cs.net || 0)} · ${po.id}`}>
              ✓ {shortPo}{arr ? ` · ${arr}` : ""}
            </BadgeBtn>
          );
        }
        if (po.status === "pending" || po.status === "in_transit") {
          const arr = formatShortDate(po.arrival_date);
          return (
            <BadgeBtn onClick={onClick} className="border-warning text-warning" tooltip={`En camino al banco${arr ? `, fecha estimada ${arr}` : ""}. Neto ${formatCurrency(cs.net || 0)}.`}>
              ⏳ En tránsito{arr ? ` · ${arr}` : ""}
            </BadgeBtn>
          );
        }
        // succeeded sin payout aún
        return (
          <BadgeBtn onClick={onClick} className="border-muted-foreground/40 text-muted-foreground" tooltip="Cobro recibido en Stripe, aún no se programa depósito.">
            ⏸ Sin programar
          </BadgeBtn>
        );
      }
      // Fallback
      return (
        <BadgeBtn onClick={onClick} className="border-muted-foreground/40 text-muted-foreground" tooltip={`Estado: ${cs.status}`}>
          ❓ {cs.status}
        </BadgeBtn>
      );
    }

    // ----- MANUAL -----
    const mov = movBancarioMap[ingreso.id];
    if (mov) {
      const arr = formatShortDate(mov.fecha);
      return (
        <Badge variant="outline" className="text-[10px] border-success bg-success/10 text-success">
          ✓ Conciliado banco{arr ? ` · ${arr}` : ""}
        </Badge>
      );
    }
    if (ingreso.pendiente_confirmacion === true) {
      return (
        <Badge variant="outline" className="text-[10px] border-muted-foreground/40 text-muted-foreground">
          ⏳ SPEI pendiente
        </Badge>
      );
    }
    // Reembolsado manual
    if (isRefundedDb) {
      return (
        <Badge variant="outline" className="text-[10px] border-[hsl(280_60%_50%)] text-[hsl(280_60%_50%)]">
          ↩ Reembolsado
        </Badge>
      );
    }
    const origenLower = String(ingreso.origen || "").toLowerCase();
    const tipoLower = String(ingreso.tipo || "").toLowerCase();
    if (origenLower.includes("efectivo") || tipoLower.includes("efectivo")) {
      return (
        <Badge variant="outline" className="text-[10px] border-muted-foreground/40 text-foreground/80">
          💵 Efectivo
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-[10px] border-success text-success">
        ✓ SPEI recibido
      </Badge>
    );
  };
  const ingresosNoReembolsados = ingresos.filter((i) => !i.reembolsado_at);
  const totalIngresos = ingresosNoReembolsados.reduce((sum, i) => sum + getMontoTransferido(i).monto, 0);
  // Bruto pendiente de confirmar (no se transfirió aún): suma del monto cobrado de los que retornan 0
  const totalPendienteConfirmar = ingresosNoReembolsados.reduce((sum, i) => {
    const t = getMontoTransferido(i);
    return t.fuente === "stripe_pendiente" || t.fuente === "pendiente" ? sum + i.monto : sum;
  }, 0);
  const totalGastos = gastos.reduce((sum, g) => sum + g.monto, 0);
  const balance = totalIngresos - totalGastos;

  // Cobertura de verificación Stripe (para indicador bajo el KPI de ingresos)
  const stripeIngresos = ingresosNoReembolsados.filter(
    (i) => typeof i.referencia === "string" && i.referencia.startsWith("pi_")
  );
  const stripeVerificados = stripeIngresos.filter((i) => {
    const meta = stripeMetaMap[i.referencia];
    return meta && typeof meta.net_amount === "number";
  }).length;
  const stripeFallidos = stripeIngresos.filter((i) => {
    const meta = stripeMetaMap[i.referencia];
    return meta?.charge_status && STRIPE_FAILED_STATUSES.has(meta.charge_status);
  }).length;

  // Agrupar ingresos por tipo (sobre transferido)
  const ingresosPorTipo = ingresosNoReembolsados.reduce((acc, ing) => {
    const tipo = ing.tipo || "Otro";
    acc[tipo] = (acc[tipo] || 0) + getMontoTransferido(ing).monto;
    return acc;
  }, {} as Record<string, number>);

  const chartIngresosPorTipo = Object.entries(ingresosPorTipo).map(([tipo, monto]) => ({
    tipo,
    monto
  }));

  // Agrupar gastos por categoría
  const gastosPorCategoria = gastos.reduce((acc, gasto) => {
    const cat = gasto.categoria || "Otro";
    acc[cat] = (acc[cat] || 0) + gasto.monto;
    return acc;
  }, {} as Record<string, number>);

  const chartGastosPorCategoria = Object.entries(gastosPorCategoria).map(([categoria, monto]) => ({
    categoria,
    monto
  }));

  // Ingresos vs Gastos - when filtered by single tournament, show monthly breakdown
  const ingresosVsGastosChart = () => {
    if (selectedTorneoId !== "todos") {
      // Monthly breakdown for single tournament
      const porMes: Record<string, { mes: string, ingresos: number, gastos: number }> = {};
      
      ingresosNoReembolsados.forEach(ing => {
        const fecha = new Date(ing.fecha);
        const key = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
        const label = fecha.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' });
        if (!porMes[key]) porMes[key] = { mes: label, ingresos: 0, gastos: 0 };
        porMes[key].ingresos += getMontoTransferido(ing).monto;
      });

      gastos.forEach(g => {
        const fecha = new Date(g.fecha);
        const key = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
        const label = fecha.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' });
        if (!porMes[key]) porMes[key] = { mes: label, ingresos: 0, gastos: 0 };
        porMes[key].gastos += g.monto;
      });

      return Object.entries(porMes)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, v]) => v);
    }

    // All tournaments view
    const porTorneo: Record<string, { torneo: string, ingresos: number, gastos: number }> = {};
    
    torneos.forEach(torneo => {
      porTorneo[torneo.id] = { 
        torneo: torneo.nombre, 
        ingresos: 0, 
        gastos: 0 
      };
    });
    
    ingresosNoReembolsados.forEach(ing => {
      if (porTorneo[ing.torneo_id]) {
        porTorneo[ing.torneo_id].ingresos += getMontoTransferido(ing).monto;
      }
    });

    gastos.forEach(gasto => {
      if (porTorneo[gasto.torneo_id]) {
        porTorneo[gasto.torneo_id].gastos += gasto.monto;
      }
    });

    return Object.values(porTorneo).filter(t => t.ingresos > 0 || t.gastos > 0);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount / 100);
  };

  const handleEditIngreso = (ingreso: any) => {
    setEditingIngreso(ingreso);
    setIngresoDialogOpen(true);
  };

  const handleEditGasto = (gasto: any) => {
    setEditingGasto(gasto);
    setGastoDialogOpen(true);
  };

  const handleEditPresupuesto = (presupuesto: any) => {
    setEditingPresupuesto(presupuesto);
    setPresupuestoDialogOpen(true);
  };

  const handleEditPago = (pago: any) => {
    setEditingPago(pago);
    setPagoDialogOpen(true);
  };

  const handleEditCuentaPorCobrar = (cuenta: any) => {
    setEditingCuentaPorCobrar(cuenta);
    setCuentaPorCobrarDialogOpen(true);
  };

  const handleDelete = async () => {
    const { type, id } = deleteDialog;
    try {
      const tableName = type === "ingreso" ? "ingresos" : 
                        type === "gasto" ? "gastos" : 
                        type === "pago" ? "pagos" :
                        type === "cuenta_cobrar" ? "cuentas_por_cobrar" :
                        "presupuestos";
      const { error } = await supabase.from(tableName).delete().eq("id", id);
      if (error) throw error;
      
      toast.success(`${type === "ingreso" ? "Ingreso" : type === "gasto" ? "Gasto" : type === "pago" ? "Pago" : type === "cuenta_cobrar" ? "Cuenta por cobrar" : "Presupuesto"} eliminado exitosamente`);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Error al eliminar");
    } finally {
      setDeleteDialog({ open: false, type: "", id: "" });
    }
  };

  // Toggle marca de confirmación manual de un ingreso (solo para no-Stripe).
  const toggleConfirmacionManual = async (ingreso: any) => {
    const isStripe = typeof ingreso.referencia === "string" && ingreso.referencia.startsWith("pi_");
    if (isStripe) return;
    const nuevoPendiente = !(ingreso.pendiente_confirmacion === true);
    // Actualización optimista del estado local
    setIngresos((prev) =>
      prev.map((i) =>
        i.id === ingreso.id
          ? {
              ...i,
              pendiente_confirmacion: nuevoPendiente,
              confirmado_at: nuevoPendiente ? null : new Date().toISOString(),
            }
          : i
      )
    );
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("ingresos")
      .update({
        pendiente_confirmacion: nuevoPendiente,
        confirmado_at: nuevoPendiente ? null : new Date().toISOString(),
        confirmado_por: nuevoPendiente ? null : user?.id || null,
      })
      .eq("id", ingreso.id);
    if (error) {
      toast.error("No se pudo actualizar el estado de confirmación");
      fetchData();
    } else {
      toast.success(nuevoPendiente ? "Marcado como pendiente" : "Confirmado como recibido");
    }
  };

  const setBulkConfirmacion = async (pendiente: boolean) => {
    // Solo aplica a ingresos manuales (no Stripe) visibles en el filtro actual.
    const manualIds = ingresos
      .filter((i) => !(typeof i.referencia === "string" && i.referencia.startsWith("pi_")))
      .map((i) => i.id);
    if (manualIds.length === 0) {
      toast.info("No hay ingresos manuales para actualizar");
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from("ingresos")
      .update({
        pendiente_confirmacion: pendiente,
        confirmado_at: pendiente ? null : nowIso,
        confirmado_por: pendiente ? null : user?.id || null,
      })
      .in("id", manualIds);
    if (error) {
      toast.error("Error al actualizar masivamente");
      return;
    }
    toast.success(
      pendiente
        ? `${manualIds.length} ingresos marcados como pendientes`
        : `${manualIds.length} ingresos marcados como confirmados`
    );
    fetchData();
  };

  const handleDialogClose = (dialogType: string) => {
    if (dialogType === "ingreso") {
      setIngresoDialogOpen(false);
      setEditingIngreso(null);
    } else if (dialogType === "gasto") {
      setGastoDialogOpen(false);
      setEditingGasto(null);
    } else if (dialogType === "presupuesto") {
      setPresupuestoDialogOpen(false);
      setEditingPresupuesto(null);
    } else if (dialogType === "pago") {
      setPagoDialogOpen(false);
      setEditingPago(null);
    } else if (dialogType === "cuenta_cobrar") {
      setCuentaPorCobrarDialogOpen(false);
      setEditingCuentaPorCobrar(null);
    }
  };

  // Calcular valores para las nuevas secciones
  const cuentasPorPagar = pagos.filter(p => p.estado === 'PENDIENTE');
  const totalCuentasPorPagar = cuentasPorPagar.reduce((sum, p) => sum + p.monto, 0);
  
  const cuentasPorCobrarPendientes = cuentasPorCobrar.filter(c => c.estado === 'PENDIENTE');
  const totalCuentasPorCobrar = cuentasPorCobrarPendientes.reduce((sum, c) => sum + c.monto, 0);
  
  const gastosPorComprobar = gastos.filter(g => !g.comprobante_url);
  const totalGastosPorComprobar = gastosPorComprobar.reduce((sum, g) => sum + g.monto, 0);

  const chartDataKey = selectedTorneoId !== "todos" ? "mes" : "torneo";

  if (loading) {
    return (
      <Layout>
        <div className="container py-8">
          <p className="text-center text-muted-foreground">Cargando datos financieros...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold mb-2">Panel Financiero</h1>
            <p className="text-muted-foreground">Gestión completa de ingresos, gastos y presupuestos</p>
            <p className="text-xs text-muted-foreground mt-1">
              Última actualización: {formatLastUpdated()}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
            <Button
              onClick={() => fetchData()}
              size="sm"
              variant="outline"
              disabled={loading}
              className="w-full sm:w-auto"
            >
              <RotateCcw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Refrescar
            </Button>
            <div className="w-full sm:w-72">
              <Select value={selectedTorneoId} onValueChange={setSelectedTorneoId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar torneo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los torneos</SelectItem>
                  {torneos.map((torneo) => (
                    <SelectItem key={torneo.id} value={torneo.id}>
                      <span className="flex items-center gap-2">
                        {torneo.nombre}
                        {torneo.activo && !torneo.finalizado ? (
                          <Badge variant="default" className="text-[10px] px-1.5 py-0">Activo</Badge>
                        ) : torneo.finalizado ? (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Finalizado</Badge>
                        ) : null}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Resumen Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Ingresos Totales</CardTitle>
              <TrendingUp className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">{formatCurrency(totalIngresos)}</div>
              <p className="text-xs text-muted-foreground">
                Transferido a MDG · {ingresos.length} transacciones
              </p>
              {totalPendienteConfirmar > 0 && (
                <p className="text-[10px] mt-1 text-warning">
                  {formatCurrency(totalPendienteConfirmar)} pendiente de confirmar
                </p>
              )}
              {stripeIngresos.length > 0 && (
                <p className={`text-[10px] mt-0.5 ${stripeVerificados < stripeIngresos.length - stripeFallidos ? "text-warning" : "text-muted-foreground"}`}>
                  {stripeVerificados}/{stripeIngresos.length} pagos Stripe verificados
                  {stripeFallidos > 0 && ` · ${stripeFallidos} fallidos`}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Gastos Totales</CardTitle>
              <TrendingDown className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{formatCurrency(totalGastos)}</div>
              <p className="text-xs text-muted-foreground">{gastos.length} transacciones</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Balance</CardTitle>
              <DollarSign className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${balance >= 0 ? 'text-success' : 'text-destructive'}`}>
                {formatCurrency(balance)}
              </div>
              <p className="text-xs text-muted-foreground">
                {balance >= 0 ? 'Superávit' : 'Déficit'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Cuentas por Pagar</CardTitle>
              <TrendingDown className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{formatCurrency(totalCuentasPorPagar)}</div>
              <p className="text-xs text-muted-foreground">{cuentasPorPagar.length} pendientes</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Cuentas por Cobrar</CardTitle>
              <TrendingUp className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">{formatCurrency(totalCuentasPorCobrar)}</div>
              <p className="text-xs text-muted-foreground">{cuentasPorCobrarPendientes.length} pendientes</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Gastos por Comprobar</CardTitle>
              <TrendingDown className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{formatCurrency(totalGastosPorComprobar)}</div>
              <p className="text-xs text-muted-foreground">{gastosPorComprobar.length} sin comprobante</p>
            </CardContent>
          </Card>
        </div>

        {/* Gráficos */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>
                {selectedTorneoId !== "todos" ? "Ingresos vs Gastos por Mes" : "Ingresos vs Gastos por Torneo"}
              </CardTitle>
              <CardDescription>
                {selectedTorneoId !== "todos" ? "Desglose mensual del torneo seleccionado" : "Comparación de flujo de efectivo por torneo"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={ingresosVsGastosChart()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey={chartDataKey} />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(value as number)} />
                  <Legend />
                  <Bar dataKey="ingresos" fill="hsl(var(--success))" name="Ingresos" />
                  <Bar dataKey="gastos" fill="hsl(var(--destructive))" name="Gastos" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Distribución de Gastos</CardTitle>
              <CardDescription>Por categoría</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <RePieChart>
                  <Pie
                    data={chartGastosPorCategoria}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ categoria, percent }) => `${categoria}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="monto"
                  >
                    {chartGastosPorCategoria.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value as number)} />
                </RePieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Tabs con tablas */}
        <Tabs defaultValue="ingresos" className="space-y-4">
          <div className="overflow-x-auto pb-2">
            <TabsList className="inline-flex w-auto min-w-full h-auto flex-wrap gap-2 bg-transparent p-0">
              <TabsTrigger value="inscripciones_pendientes" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Inscripciones Pendientes
              </TabsTrigger>
              <TabsTrigger value="ingresos" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Ingresos
              </TabsTrigger>
              <TabsTrigger value="gastos" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Gastos
              </TabsTrigger>
              <TabsTrigger value="pagos" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Pagos
              </TabsTrigger>
              <TabsTrigger value="presupuestos" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Presupuestos
              </TabsTrigger>
              <TabsTrigger value="cuentas_pagar" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Cuentas por Pagar
              </TabsTrigger>
              <TabsTrigger value="cuentas_cobrar" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Cuentas por Cobrar
              </TabsTrigger>
              <TabsTrigger value="gastos_comprobar" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Gastos por Comprobar
              </TabsTrigger>
              <TabsTrigger value="conciliaciones" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Conciliaciones
              </TabsTrigger>
              <TabsTrigger value="beneficiarios" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Beneficiarios
              </TabsTrigger>
              <TabsTrigger value="cuentas_bancarias" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Cuentas Bancarias
              </TabsTrigger>
              <TabsTrigger value="conciliacion_auto" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Conciliación
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="inscripciones_pendientes">
            <InscripcionesPendientes torneoId={selectedTorneoId} />
          </TabsContent>

          <TabsContent value="beneficiarios">
            <BeneficiariosTab />
          </TabsContent>

          <TabsContent value="cuentas_bancarias">
            <CuentasBancariasTab />
          </TabsContent>

          <TabsContent value="conciliacion_auto">
            <ConciliacionAutomaticaTab torneoId={selectedTorneoId} />
          </TabsContent>

          <TabsContent value="ingresos">
            {problemCharges.length > 0 && (
              <Card className="mb-4 border-destructive/50 bg-destructive/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-destructive flex items-center gap-2">
                    ⚠ {problemCharges.length} cobro{problemCharges.length === 1 ? "" : "s"} con problemas en Stripe
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Revisa estos cargos: pueden no haberse depositado o requerir acción del cliente.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <ul className="space-y-1 text-xs">
                    {problemCharges.slice(0, 6).map((p: any) => {
                      const label =
                        p.disputed
                          ? "En disputa"
                          : p.payout_status === "failed" || p.payout_status === "canceled"
                          ? "Payout fallido"
                          : p.status === "failed" || p.status === "canceled"
                          ? `Cobro fallido${p.last_payment_error?.code ? ` (${p.last_payment_error.code})` : ""}`
                          : p.status === "requires_action" || p.status === "requires_payment_method"
                          ? "Acción requerida del cliente"
                          : `Estado: ${p.status}`;
                      return (
                        <li key={p.pi} className="flex items-center justify-between gap-2 p-2 rounded bg-background/50">
                          <span className="font-mono text-[10px] text-muted-foreground truncate max-w-[200px]">{p.pi}</span>
                          <span className="text-foreground/80">{label}</span>
                          <span className="text-muted-foreground">{formatCurrency(p.amount || 0)}</span>
                          <button
                            type="button"
                            className="text-primary hover:underline text-[10px]"
                            onClick={() => {
                              const cs = chargeStatusMap[p.pi];
                              if (cs) {
                                setStripeDetailData(cs);
                                setStripeDetailOpen(true);
                              }
                            }}
                          >
                            Ver detalle
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {problemCharges.length > 6 && (
                    <p className="text-[10px] text-muted-foreground mt-2">
                      …y {problemCharges.length - 6} más. Filtra la tabla para revisarlos todos.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Historial de Ingresos</CardTitle>
                  <CardDescription className="mt-1">
                    Última actualización: {formatLastUpdated()}
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => { fetchData(); fetchPayoutsSummary(); }}
                    size="sm"
                    variant="outline"
                    disabled={loading || payoutsLoading}
                  >
                    <RotateCcw className={`h-4 w-4 mr-2 ${loading || payoutsLoading ? "animate-spin" : ""}`} />
                    Refrescar
                  </Button>
                  <Button 
                    onClick={handleDownloadMasivo} 
                    size="sm" 
                    variant="outline"
                    disabled={downloadingRecibos}
                  >
                    <Printer className="h-4 w-4 mr-2" />
                    {downloadingRecibos ? "Descargando..." : "Imprimir Recibos"}
                  </Button>
                  <Button onClick={() => setIngresoDialogOpen(true)} size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Nuevo Ingreso
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">Fecha</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">Tipo</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">{equipoLabel}</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">Origen</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">Referencia</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">Comprobante</TableHead>
                      <TableHead className="text-right text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">Monto cobrado</TableHead>
                      <TableHead className="text-center text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">
                        Cobro Stripe
                        {stripeMetaLoading && <span className="ml-1 inline-block h-2 w-2 rounded-full bg-muted-foreground/40 animate-pulse" />}
                      </TableHead>
                      <TableHead className="text-right text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">Transferido</TableHead>
                      <TableHead className="text-center text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">
                        Estado / Payout
                        {payoutsLoading && <span className="ml-1 inline-block h-2 w-2 rounded-full bg-muted-foreground/40 animate-pulse" />}
                      </TableHead>
                      <TableHead className="text-center text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">
                        <div className="flex flex-col items-center gap-1">
                          <span>Confirmado</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => setBulkConfirmacion(false)}
                              className="text-[10px] text-success hover:underline normal-case"
                              title="Marcar todos los manuales como confirmados"
                            >
                              ✓ todos
                            </button>
                            <span className="text-muted-foreground/40">·</span>
                            <button
                              type="button"
                              onClick={() => setBulkConfirmacion(true)}
                              className="text-[10px] text-muted-foreground hover:underline normal-case"
                              title="Marcar todos los manuales como pendientes"
                            >
                              ⏳ todos
                            </button>
                          </div>
                        </div>
                      </TableHead>
                      <TableHead className="text-right text-xs uppercase tracking-wider text-muted-foreground/70 font-normal">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ingresos.slice(0, 20).map((ingreso) => {
                      const refundInfo = ingreso.referencia ? reembolsosMap[ingreso.referencia] : undefined;
                      const isRefunded = !!ingreso.reembolsado_at;
                      const refundStatus = refundInfo?.status;
                      const refundBadge = isRefunded ? (
                        refundStatus === "succeeded" ? (
                          <Badge variant="outline" className="ml-1 border-success text-success text-xs">
                            Reembolsado
                          </Badge>
                        ) : refundStatus === "failed" ? (
                          <Badge variant="destructive" className="ml-1 text-xs">
                            Reembolso falló
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="ml-1 border-warning text-warning text-xs">
                            Reembolso pendiente
                          </Badge>
                        )
                      ) : null;
                      return (
                      <TableRow key={ingreso.id} className={isRefunded ? "opacity-70" : ""}>
                        <TableCell>{new Date(ingreso.fecha).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{ingreso.tipo}</Badge>
                          {refundBadge && (
                            <TooltipProvider>
                              <UITooltip>
                                <TooltipTrigger asChild><span>{refundBadge}</span></TooltipTrigger>
                                <TooltipContent>
                                  <p className="text-xs">
                                    Reembolsado el {new Date(ingreso.reembolsado_at).toLocaleString("es-MX")}
                                    {refundInfo?.refund_id && (<><br />Refund: <code>{refundInfo.refund_id}</code></>)}
                                  </p>
                                </TooltipContent>
                              </UITooltip>
                            </TooltipProvider>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          {ingreso.tipo === "inscripcion" && ingreso.referencia && ingresoEquipoMap[ingreso.referencia]
                            ? ingresoEquipoMap[ingreso.referencia]
                            : ingreso.tipo === "inscripcion" && ingreso.origen && ingreso.origen !== "Stripe"
                              ? ingreso.origen.replace("Inscripción - ", "")
                              : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell>{ingreso.origen}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{ingreso.referencia || "N/A"}</TableCell>
                        <TableCell>
                          {ingreso.comprobante_url ? (
                            <a href={ingreso.comprobante_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm">
                              Ver
                            </a>
                          ) : ingreso.tipo === "inscripcion" && ingreso.referencia && ingresoComprobanteMap[ingreso.referencia] ? (
                            <Badge variant="secondary">Sí tiene comprobante</Badge>
                          ) : (
                            <span className="text-muted-foreground text-sm">N/A</span>
                          )}
                        </TableCell>
                        <TableCell className={`text-right font-medium ${isRefunded ? "text-muted-foreground line-through" : "text-success"}`}>
                          {formatCurrency(ingreso.monto)}
                        </TableCell>
                        {(() => {
                          const ref = ingreso.referencia;
                          const isStripe = typeof ref === "string" && ref.startsWith("pi_");
                          const meta = isStripe ? stripeMetaMap[ref] : undefined;
                          const transferido = getMontoTransferido(ingreso);

                          // ---- Cobro Stripe cell ----
                          let stripeCell: JSX.Element;
                          if (!isStripe) {
                            stripeCell = <span className="text-muted-foreground/60 text-sm">—</span>;
                          } else if (stripeMetaLoading && !meta) {
                            stripeCell = <span className="text-muted-foreground/60 text-xs">…</span>;
                          } else {
                            const info = getStripeChargeStatusInfo(
                              meta?.charge_status,
                              !!meta?.error,
                              !meta // sin entrada en el mapa = no encontrado en Stripe
                            );
                            const variantClass = {
                              success: "border-success text-success",
                              warning: "border-warning text-warning",
                              destructive: "border-destructive text-destructive",
                              info: "border-primary text-primary",
                              muted: "border-muted-foreground/30 text-muted-foreground",
                            }[info.variant];
                            const tooltipText = [
                              `PaymentIntent: ${ref}`,
                              `Estado del cargo: ${meta?.charge_status || (meta?.error ? "error API" : "sin datos")}`,
                              meta?.error ? `Error: ${meta.error}` : null,
                            ]
                              .filter(Boolean)
                              .join("\n");
                            stripeCell = (
                              <TooltipProvider>
                                <UITooltip>
                                  <TooltipTrigger asChild>
                                    <Badge
                                      variant="outline"
                                      className={`text-xs cursor-help ${variantClass}`}
                                    >
                                      {info.label}
                                    </Badge>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p className="text-xs whitespace-pre-line">{tooltipText}</p>
                                  </TooltipContent>
                                </UITooltip>
                              </TooltipProvider>
                            );
                          }

                          // ---- Transferido cell ----
                          // Casos con dinero real (stripe con net, banco): mostrar monto + icono.
                          // Casos pendientes (stripe_pendiente, esperado): mostrar — gris.
                          // Caso fallido: $0 con ✗ rojo.
                          let transfClass = "text-success";
                          let transfIcon = "✓ ";
                          let transfTooltip = "";
                          let showDash = false;

                          switch (transferido.fuente) {
                            case "stripe":
                              transfClass = transferido.confirmado ? "text-success" : "text-warning";
                              transfIcon = transferido.confirmado ? "✓ " : "⏳ ";
                              transfTooltip = transferido.confirmado
                                ? `Depositado por Stripe a la cuenta bancaria. Bruto: ${formatCurrency(ingreso.monto)} · Comisión + IVA: ${formatCurrency(ingreso.monto - transferido.monto)}`
                                : `En tránsito a banco (${meta?.payout_status || "pending"}). Bruto: ${formatCurrency(ingreso.monto)} · Neto: ${formatCurrency(transferido.monto)}`;
                              break;
                            case "stripe_pendiente":
                              showDash = true;
                              transfClass = "text-muted-foreground";
                              transfTooltip = meta?.charge_status
                                ? `Stripe aún no confirma neto (${meta.charge_status}). No se cuenta hasta que se confirme el cobro.`
                                : "Stripe aún no reporta neto. No se cuenta hasta que se confirme el cobro.";
                              break;
                            case "fallido":
                              transfClass = "text-destructive";
                              transfIcon = "✗ ";
                              transfTooltip = `Cobro en estado de fallo (${meta?.charge_status}). No se transferirá dinero.`;
                              break;
                            case "banco":
                              transfClass = "text-success";
                              transfIcon = "✓ ";
                              transfTooltip = "Confirmado por movimiento bancario conciliado";
                              break;
                            case "manual_confirmado":
                              transfClass = "text-success";
                              transfIcon = "✓ ";
                              transfTooltip = "Confirmado manualmente como recibido en cuenta MDG";
                              break;
                            case "pendiente":
                              showDash = true;
                              transfClass = "text-muted-foreground";
                              transfTooltip = "Marcado como pendiente. Destilda el checkbox 'Confirmado' cuando llegue el dinero a MDG.";
                              break;
                          }

                          // ---- Confirmado cell (solo manual) ----
                          let confirmadoCell: JSX.Element;
                          if (isStripe) {
                            confirmadoCell = (
                              <TooltipProvider>
                                <UITooltip>
                                  <TooltipTrigger asChild>
                                    <span className="text-muted-foreground/40 text-xs cursor-help">N/A</span>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p className="text-xs">Stripe se confirma automáticamente vía API</p>
                                  </TooltipContent>
                                </UITooltip>
                              </TooltipProvider>
                            );
                          } else {
                            const conciliadoBanco = transferido.fuente === "banco";
                            const isPendiente = ingreso.pendiente_confirmacion === true;
                            confirmadoCell = (
                              <TooltipProvider>
                                <UITooltip>
                                  <TooltipTrigger asChild>
                                    <div className="flex justify-center">
                                      <Checkbox
                                        checked={!isPendiente}
                                        disabled={conciliadoBanco || isRefunded}
                                        onCheckedChange={() => toggleConfirmacionManual(ingreso)}
                                        className="cursor-pointer"
                                      />
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p className="text-xs max-w-[220px]">
                                      {conciliadoBanco
                                        ? "Conciliado con movimiento bancario (no requiere confirmación manual)"
                                        : isPendiente
                                          ? "Marcado como pendiente. Marca cuando llegue el dinero a la cuenta MDG."
                                          : "Confirmado como recibido. Destilda si el dinero aún no llega a MDG."}
                                      {ingreso.confirmado_at && !isPendiente && (
                                        <><br /><span className="text-muted-foreground">Confirmado: {new Date(ingreso.confirmado_at).toLocaleString("es-MX")}</span></>
                                      )}
                                    </p>
                                  </TooltipContent>
                                </UITooltip>
                              </TooltipProvider>
                            );
                          }

                          return (
                            <>
                              <TableCell className="text-center">{stripeCell}</TableCell>
                              <TableCell className={`text-right font-medium ${isRefunded ? "text-muted-foreground line-through" : transfClass}`}>
                                <TooltipProvider>
                                  <UITooltip>
                                    <TooltipTrigger asChild>
                                      <span className="cursor-help">
                                        {showDash ? "—" : `${transfIcon}${formatCurrency(transferido.monto)}`}
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p className="text-xs whitespace-pre-line">{transfTooltip}</p>
                                    </TooltipContent>
                                  </UITooltip>
                                </TooltipProvider>
                              </TableCell>
                              <TableCell className="text-center">{renderPayoutBadge(ingreso)}</TableCell>
                              <TableCell className="text-center">{confirmadoCell}</TableCell>
                            </>
                          );
                        })()}
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {ingreso.tipo === "inscripcion" && ingreso.referencia && isUuid(ingreso.referencia) && (
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => handleDownloadIndividual(ingreso.referencia)}
                                disabled={downloadingReciboId === ingreso.referencia}
                                title="Descargar recibo PDF"
                              >
                                <FileDown className="h-4 w-4 text-primary" />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" onClick={() => handleEditIngreso(ingreso)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => setDeleteDialog({ open: true, type: "ingreso", id: ingreso.id })}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="gastos">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Historial de Gastos</CardTitle>
                </div>
                <Button onClick={() => setGastoDialogOpen(true)} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Nuevo Gasto
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Categoría</TableHead>
                      <TableHead>Proveedor</TableHead>
                      <TableHead>Torneo</TableHead>
                      <TableHead>Comprobante</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gastos.slice(0, 20).map((gasto) => (
                      <TableRow key={gasto.id}>
                        <TableCell>{new Date(gasto.fecha).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell><Badge>{gasto.categoria}</Badge></TableCell>
                        <TableCell>{gasto.proveedor}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{getTorneoNombre(gasto.torneo_id)}</TableCell>
                        <TableCell>
                          {gasto.comprobante_url ? (
                            <a href={gasto.comprobante_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm">
                              Ver
                            </a>
                          ) : (
                            <span className="text-muted-foreground text-sm">N/A</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium text-destructive">{formatCurrency(gasto.monto)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEditGasto(gasto)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => setDeleteDialog({ open: true, type: "gasto", id: gasto.id })}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pagos">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Gestión de Pagos</CardTitle>
                  <CardDescription>Registra y da seguimiento a pagos programados</CardDescription>
                </div>
                <Button onClick={() => setPagoDialogOpen(true)} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Nuevo Pago
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha Prog.</TableHead>
                      <TableHead>Concepto</TableHead>
                      <TableHead>Beneficiario</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Comprobante</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagos.slice(0, 20).map((pago) => (
                      <TableRow key={pago.id}>
                        <TableCell>{new Date(pago.fecha_programada).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell className="font-medium">{pago.concepto}</TableCell>
                        <TableCell>{pago.beneficiario}</TableCell>
                        <TableCell>
                          <Badge variant={
                            pago.estado === 'EJECUTADO' ? 'default' : 
                            pago.estado === 'PENDIENTE' ? 'secondary' : 
                            'destructive'
                          }>
                            {pago.estado}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {pago.comprobante_url ? (
                            <a href={pago.comprobante_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm">
                              Ver
                            </a>
                          ) : (
                            <span className="text-muted-foreground text-sm">N/A</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(pago.monto)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEditPago(pago)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => setDeleteDialog({ open: true, type: "pago", id: pago.id })}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="presupuestos">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Presupuestos por Rubro</CardTitle>
                </div>
                <Button onClick={() => setPresupuestoDialogOpen(true)} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Nuevo Presupuesto
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rubro</TableHead>
                      <TableHead>Torneo</TableHead>
                      <TableHead className="text-right">Planeado</TableHead>
                      <TableHead className="text-right">Gastado</TableHead>
                      <TableHead className="text-right">Diferencia</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {presupuestos.map((presupuesto) => {
                      const gastado = gastos
                        .filter(g => g.torneo_id === presupuesto.torneo_id && g.categoria === presupuesto.rubro)
                        .reduce((sum, g) => sum + g.monto, 0);
                      const diferencia = presupuesto.monto_planeado - gastado;
                      
                      return (
                        <TableRow key={presupuesto.id}>
                          <TableCell className="font-medium">{presupuesto.rubro}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{getTorneoNombre(presupuesto.torneo_id)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(presupuesto.monto_planeado)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(gastado)}</TableCell>
                          <TableCell className={`text-right font-medium ${diferencia >= 0 ? 'text-success' : 'text-destructive'}`}>
                            {formatCurrency(diferencia)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleEditPresupuesto(presupuesto)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => setDeleteDialog({ open: true, type: "presupuesto", id: presupuesto.id })}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="cuentas_pagar">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Cuentas por Pagar</CardTitle>
                  <CardDescription>Pagos pendientes de ejecutar</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha Prog.</TableHead>
                      <TableHead>Concepto</TableHead>
                      <TableHead>Beneficiario</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cuentasPorPagar.map((pago) => (
                      <TableRow key={pago.id}>
                        <TableCell>{new Date(pago.fecha_programada).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell className="font-medium">{pago.concepto}</TableCell>
                        <TableCell>{pago.beneficiario}</TableCell>
                        <TableCell className="text-right font-medium text-destructive">{formatCurrency(pago.monto)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEditPago(pago)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="cuentas_cobrar">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Cuentas por Cobrar</CardTitle>
                  <CardDescription>Ingresos pendientes de cobro</CardDescription>
                </div>
                <Button onClick={() => setCuentaPorCobrarDialogOpen(true)} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Nueva Cuenta
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha Prog.</TableHead>
                      <TableHead>Concepto</TableHead>
                      <TableHead>Deudor</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Comprobante</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cuentasPorCobrar.slice(0, 20).map((cuenta) => (
                      <TableRow key={cuenta.id}>
                        <TableCell>{new Date(cuenta.fecha_programada).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell className="font-medium">{cuenta.concepto}</TableCell>
                        <TableCell>{cuenta.deudor}</TableCell>
                        <TableCell>
                          <Badge variant={
                            cuenta.estado === 'COBRADO' ? 'default' : 
                            cuenta.estado === 'PENDIENTE' ? 'secondary' : 
                            'destructive'
                          }>
                            {cuenta.estado}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {cuenta.comprobante_url ? (
                            <a href={cuenta.comprobante_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm">
                              Ver
                            </a>
                          ) : (
                            <span className="text-muted-foreground text-sm">N/A</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium text-success">{formatCurrency(cuenta.monto)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEditCuentaPorCobrar(cuenta)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => setDeleteDialog({ open: true, type: "cuenta_cobrar", id: cuenta.id })}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="gastos_comprobar">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Gastos por Comprobar</CardTitle>
                  <CardDescription>Gastos sin comprobante adjunto</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Categoría</TableHead>
                      <TableHead>Proveedor</TableHead>
                      <TableHead>Torneo</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gastosPorComprobar.map((gasto) => (
                      <TableRow key={gasto.id}>
                        <TableCell>{new Date(gasto.fecha).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell><Badge>{gasto.categoria}</Badge></TableCell>
                        <TableCell>{gasto.proveedor}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{getTorneoNombre(gasto.torneo_id)}</TableCell>
                        <TableCell className="text-right font-medium text-destructive">{formatCurrency(gasto.monto)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEditGasto(gasto)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="conciliaciones">
            <Card>
              <CardHeader>
                <CardTitle>Conciliaciones</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Torneo</TableHead>
                      <TableHead className="text-right">Ingresos</TableHead>
                      <TableHead className="text-right">Egresos</TableHead>
                      <TableHead className="text-right">Diferencia</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {conciliaciones.map((conc) => (
                      <TableRow key={conc.id}>
                        <TableCell>{new Date(conc.fecha).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{getTorneoNombre(conc.torneo_id)}</TableCell>
                        <TableCell className="text-right text-success">{formatCurrency(conc.ingresos)}</TableCell>
                        <TableCell className="text-right text-destructive">{formatCurrency(conc.egresos)}</TableCell>
                        <TableCell className={`text-right font-medium ${conc.diferencia >= 0 ? 'text-success' : 'text-destructive'}`}>
                          {formatCurrency(conc.diferencia)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Dialogs */}
        <IngresoForm
          open={ingresoDialogOpen}
          onOpenChange={() => handleDialogClose("ingreso")}
          onSuccess={fetchData}
          torneosActivos={torneosActivos}
          ingreso={editingIngreso}
        />

        <GastoForm
          open={gastoDialogOpen}
          onOpenChange={() => handleDialogClose("gasto")}
          onSuccess={fetchData}
          torneosActivos={torneosActivos}
          gasto={editingGasto}
        />

        <PresupuestoForm
          open={presupuestoDialogOpen}
          onOpenChange={() => handleDialogClose("presupuesto")}
          onSuccess={fetchData}
          torneoActivo={torneosActivos[0] || null}
          presupuesto={editingPresupuesto}
        />

        <PagoForm
          open={pagoDialogOpen}
          onOpenChange={() => handleDialogClose("pago")}
          onSuccess={fetchData}
          torneosActivos={torneosActivos}
          pago={editingPago}
        />

        <CuentaPorCobrarForm
          open={cuentaPorCobrarDialogOpen}
          onOpenChange={() => handleDialogClose("cuenta_cobrar")}
          onSuccess={fetchData}
          torneosActivos={torneosActivos}
          cuenta={editingCuentaPorCobrar}
        />

        <AlertDialog open={deleteDialog.open} onOpenChange={(open) => !open && setDeleteDialog({ open: false, type: "", id: "" })}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción no se puede deshacer. Se eliminará permanentemente este registro.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Detalle Stripe (PaymentIntent) */}
        <Dialog open={stripeDetailOpen} onOpenChange={setStripeDetailOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Detalle del cargo Stripe</DialogTitle>
              <DialogDescription>
                {stripeDetailData?.pi}
              </DialogDescription>
            </DialogHeader>
            {stripeDetailData && (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Estado del cargo</p>
                    <p className="font-medium">{stripeDetailData.status}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Bruto</p>
                    <p className="font-medium">{formatCurrency(stripeDetailData.amount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Comisión + IVA</p>
                    <p className="font-medium text-destructive">
                      {stripeDetailData.fee != null ? formatCurrency(stripeDetailData.fee) : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Neto</p>
                    <p className="font-medium text-success">
                      {stripeDetailData.net != null ? formatCurrency(stripeDetailData.net) : "—"}
                    </p>
                  </div>
                </div>

                {stripeDetailData.last_payment_error && (
                  <div className="border border-destructive/30 bg-destructive/5 rounded p-2 text-xs">
                    <p className="font-semibold text-destructive">Error de cobro</p>
                    <p className="text-foreground/80">
                      {stripeDetailData.last_payment_error.code && (
                        <code className="text-[10px]">{stripeDetailData.last_payment_error.code}</code>
                      )}
                      {" "}
                      {stripeDetailData.last_payment_error.message}
                    </p>
                  </div>
                )}

                {stripeDetailData.disputed && (
                  <div className="border border-destructive/40 bg-destructive/5 rounded p-2 text-xs">
                    <p className="font-semibold text-destructive">⚠ Cargo en disputa</p>
                  </div>
                )}

                {stripeDetailData.amount_refunded > 0 && (
                  <div className="border border-[hsl(280_60%_50%_/_0.3)] bg-[hsl(280_60%_50%_/_0.05)] rounded p-2 text-xs">
                    <p className="font-semibold">Reembolso</p>
                    <p>
                      {formatCurrency(stripeDetailData.amount_refunded)} reembolsado de {formatCurrency(stripeDetailData.amount)}
                    </p>
                  </div>
                )}

                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Payout</p>
                  {stripeDetailData.payout.id ? (
                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">ID</span>
                        <code className="text-[10px]">{stripeDetailData.payout.id}</code>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Estado</span>
                        <span className="font-medium">{stripeDetailData.payout.status || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Fecha estimada</span>
                        <span className="font-medium">
                          {stripeDetailData.payout.arrival_date
                            ? new Date(stripeDetailData.payout.arrival_date).toLocaleDateString("es-MX")
                            : "—"}
                        </span>
                      </div>
                      {stripeDetailData.payout.failure_message && (
                        <p className="text-destructive mt-2">{stripeDetailData.payout.failure_message}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Aún no asignado a un payout. Stripe agrupará este cobro en el próximo depósito.
                    </p>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default Finanzas;
