import { useEffect, useState, useCallback, useMemo, Fragment } from "react";
import { supabase } from "@/integrations/supabase/client";
import { trackInvoke } from "@/lib/telemetry";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DollarSign, TrendingUp, TrendingDown, PieChart, Calendar, Plus, Pencil, Trash2, FileDown, Printer, RotateCcw, FileSpreadsheet, ChevronDown, ChevronRight } from "lucide-react";
import * as XLSX from "xlsx";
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
import { isTestMode, getTestTorneoId } from "@/lib/testMode";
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
  const [ingresosPage, setIngresosPage] = useState(1);
  const INGRESOS_PER_PAGE = 20;
  const [expandedEquipos, setExpandedEquipos] = useState<Set<string>>(new Set());
  const [ingresosFiltro, setIngresosFiltro] = useState<"todos" | "stripe" | "pendiente_deposito">("todos");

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
      .select("id, nombre, activo, finalizado, modalidad, es_prueba")
      .order("created_at", { ascending: false });

    const testId = isTestMode() ? getTestTorneoId() : null;
    const allTorneos = (torneosData || []).filter(
      (t: any) => (testId ? t.id === testId : !t.es_prueba)
    );
    setTorneos(allTorneos);

    const activos = allTorneos.filter(t => testId ? t.id === testId : (t.activo === true && t.finalizado === false));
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

      const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
      const ingresosConRef = (ingresosData.data || []).filter((i: any) => typeof i.referencia === "string" && i.referencia);
      const uuidRefs = [...new Set(ingresosConRef.map((i: any) => i.referencia).filter((r: string) => isUuid(r)))] as string[];

      // Referencias de pollas que apuntan a una participación en polla -> inscripción
      let pollaRefToInscripcion: Record<string, string> = {};
      if (uuidRefs.length > 0) {
        const { data: ipData } = await supabase
          .from("inscripcion_pollas")
          .select("id, inscripcion_id")
          .in("id", uuidRefs);
        (ipData || []).forEach((ip: any) => {
          if (ip.inscripcion_id) pollaRefToInscripcion[ip.id] = ip.inscripcion_id;
        });
      }

      const inscripcionIds = [...new Set([
        ...uuidRefs,
        ...Object.values(pollaRefToInscripcion),
      ])] as string[];

      const map: Record<string, string> = {};
      const comprobanteMap: Record<string, boolean> = {};

      if (inscripcionIds.length > 0) {
        const { data: inscData, error: inscError } = await supabase
          .from("inscripciones")
          .select("id, equipo_id, ficha_url, referencia, equipo:equipos(nombre), torneo:torneos(modalidad)")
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

        const nombrePorInscripcion: Record<string, string> = {};
        const inscripcionPorPaymentIntent: Record<string, string> = {};

        inscData?.forEach((insc: any) => {
          const participantePrincipal = participantesPorEquipo[insc.equipo_id]?.find(
            (participante) => participante.rol_en_equipo === "Participante"
          )?.nombre;

          if (insc.id) {
            nombrePorInscripcion[insc.id] = insc.torneo?.modalidad === "JUNIOR"
              ? participantePrincipal || insc.equipo?.nombre || "—"
              : insc.equipo?.nombre || "—";
            comprobanteMap[insc.id] = Boolean(insc.ficha_url);
            if (typeof insc.referencia === "string" && insc.referencia.startsWith("pi_")) {
              inscripcionPorPaymentIntent[insc.referencia] = insc.id;
            }
          }
        });

        ingresosConRef.forEach((ingreso: any) => {
          const ref = ingreso.referencia as string;
          const inscripcionId =
            nombrePorInscripcion[ref] ? ref
            : pollaRefToInscripcion[ref]
            || inscripcionPorPaymentIntent[ref];

          const nombre = inscripcionId ? nombrePorInscripcion[inscripcionId] : undefined;
          if (nombre && nombre !== "—") {
            map[ref] = nombre;
            return;
          }
          // Respaldo: el nombre del equipo suele venir al final del texto de origen
          const origen = typeof ingreso.origen === "string" ? ingreso.origen : "";
          const idx = origen.lastIndexOf(" - ");
          if (idx > -1) {
            const fallback = origen.slice(idx + 3).trim();
            if (fallback) map[ref] = fallback;
          }
        });
      }

      setIngresoEquipoMap(map);
      setIngresoComprobanteMap(comprobanteMap);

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

  const OTROS_KEY = "__otros__";

  const resolveIngresoEquipo = (ingreso: any): string | null => {
    if (ingreso.referencia && ingresoEquipoMap[ingreso.referencia]) return ingresoEquipoMap[ingreso.referencia];
    if (ingreso.tipo === "inscripcion" && ingreso.origen && ingreso.origen !== "Stripe") {
      return ingreso.origen.replace("Inscripción - ", "");
    }
    return null;
  };

  const ingresosFiltrados = useMemo(() => {
    if (ingresosFiltro === "stripe") {
      return ingresos.filter((i: any) => !!i.stripe_payment_intent_id || !!i.stripe_charge_id);
    }
    if (ingresosFiltro === "pendiente_deposito") {
      return ingresos.filter((i: any) => {
        const isStripe = !!i.stripe_payment_intent_id || !!i.stripe_charge_id;
        return isStripe && i.stripe_payout_status !== "paid";
      });
    }
    return ingresos;
  }, [ingresos, ingresosFiltro]);

  const gruposIngresos = useMemo(() => {
    const grupos: Record<string, { key: string; nombre: string; items: any[]; ultimaFecha: number; totalNeto: number }> = {};
    ingresosFiltrados.forEach((ingreso: any) => {
      const nombre = resolveIngresoEquipo(ingreso);
      const key = nombre ?? OTROS_KEY;
      if (!grupos[key]) {
        grupos[key] = { key, nombre: nombre ?? "Otros ingresos", items: [], ultimaFecha: 0, totalNeto: 0 };
      }
      grupos[key].items.push(ingreso);
      const t = new Date(ingreso.fecha).getTime();
      if (t > grupos[key].ultimaFecha) grupos[key].ultimaFecha = t;
      grupos[key].totalNeto += Number(ingreso.monto_neto ?? ingreso.monto ?? 0);
    });
    const rank: Record<string, number> = { failed: 0, canceled: 0, pending: 1, in_transit: 2, paid: 3 };
    return Object.values(grupos)
      .map((g) => {
        const stripeItems = g.items.filter((i: any) => !!i.stripe_payment_intent_id || !!i.stripe_charge_id);
        const verificados = stripeItems.filter((i: any) => i.stripe_verified).length;
        let payoutEstado: string | null = null;
        if (stripeItems.length > 0) {
          payoutEstado = stripeItems.reduce((peor: string, i: any) => {
            const st = i.stripe_payout_status || "pending";
            return rank[st] < rank[peor ?? "pending"] ? st : peor;
          }, "paid");
        }
        const payoutCount = stripeItems.filter(
          (i: any) => (i.stripe_payout_status || "pending") === payoutEstado
        ).length;
        return {
          ...g,
          items: [...g.items].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()),
          stripeCount: stripeItems.length,
          verificadosCount: verificados,
          payoutEstado,
          payoutCount,
        };
      })
      .sort((a, b) => {
        if (a.key === OTROS_KEY) return 1;
        if (b.key === OTROS_KEY) return -1;
        return b.ultimaFecha - a.ultimaFecha;
      });
  }, [ingresosFiltrados, ingresoEquipoMap]);


  const toggleEquipo = (key: string) => {
    setExpandedEquipos((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const renderIngresoRow = (ingreso: any) => {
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
          {resolveIngresoEquipo(ingreso) ?? <span className="text-muted-foreground">—</span>}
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
          {(() => {
            const neto = ingreso.monto_neto ?? ingreso.monto;
            const bruto = ingreso.monto_bruto;
            const fee = ingreso.stripe_fee;
            if (bruto != null && fee != null) {
              return (
                <TooltipProvider>
                  <UITooltip>
                    <TooltipTrigger asChild>
                      <span>{formatCurrency(neto)}</span>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-xs">
                        Bruto: {formatCurrency(bruto)}<br />
                        Comisión Stripe: −{formatCurrency(fee)}<br />
                        Neto a cuenta: {formatCurrency(neto)}
                      </p>
                    </TooltipContent>
                  </UITooltip>
                </TooltipProvider>
              );
            }
            return formatCurrency(neto);
          })()}
        </TableCell>
        <TableCell className="text-center">
          {(() => {
            const isStripe = !!ingreso.stripe_payment_intent_id || !!ingreso.stripe_charge_id;
            if (!isStripe) return <Badge variant="outline" className="text-muted-foreground text-xs">Manual</Badge>;
            if (ingreso.stripe_verified) return <Badge variant="outline" className="border-success text-success text-xs">✓ Verificado</Badge>;
            return <Badge variant="outline" className="border-warning text-warning text-xs">Sin verificar</Badge>;
          })()}
        </TableCell>
        <TableCell className="text-center">
          {(() => {
            const isStripe = !!ingreso.stripe_payment_intent_id || !!ingreso.stripe_charge_id;
            if (!isStripe) return <span className="text-muted-foreground text-xs">—</span>;
            const st = ingreso.stripe_payout_status;
            const arrival = ingreso.stripe_payout_arrival_date;
            if (st === "paid") return (
              <div className="flex flex-col items-center gap-0.5">
                <Badge variant="outline" className="border-success text-success text-xs">Depositado</Badge>
                {arrival && <span className="text-[10px] text-muted-foreground">{new Date(arrival).toLocaleDateString("es-MX")}</span>}
              </div>
            );
            if (st === "in_transit") return <Badge variant="outline" className="border-primary text-primary text-xs">En tránsito</Badge>;
            if (st === "failed" || st === "canceled") return <Badge variant="destructive" className="text-xs">{st === "failed" ? "Falló" : "Cancelado"}</Badge>;
            return <Badge variant="outline" className="border-warning text-warning text-xs">Pendiente</Badge>;
          })()}
        </TableCell>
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
  };

  const getTorneoNombre = (torneoId: string) => {
    return torneos.find(t => t.id === torneoId)?.nombre || "Torneo";
  };

  // Calcular totales (excluyendo ingresos reembolsados)
  const ingresosNoReembolsados = ingresos.filter((i) => !i.reembolsado_at);
  const totalIngresos = ingresosNoReembolsados.reduce((sum, i) => sum + i.monto, 0);
  const totalGastos = gastos.reduce((sum, g) => sum + g.monto, 0);
  const balance = totalIngresos - totalGastos;

  // Agrupar ingresos por tipo (solo no reembolsados)
  const ingresosPorTipo = ingresosNoReembolsados.reduce((acc, ing) => {
    const tipo = ing.tipo || "Otro";
    acc[tipo] = (acc[tipo] || 0) + ing.monto;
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
        porMes[key].ingresos += ing.monto;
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
        porTorneo[ing.torneo_id].ingresos += ing.monto;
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

  const handleExportExcel = () => {
    try {
      const torneoMap = Object.fromEntries(torneos.map((t) => [t.id, t.nombre]));
      const torneoLabel =
        selectedTorneoId === "todos"
          ? "todos"
          : (torneoMap[selectedTorneoId] || "torneo").replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase();
      const fmtDate = (d: any) => (d ? new Date(d).toLocaleDateString("es-MX") : "");
      const mxn = (cents: number | null | undefined) => (cents == null ? 0 : Number(cents) / 100);

      const resumen = [
        { Concepto: "Total Ingresos (MXN)", Valor: mxn(totalIngresos) },
        { Concepto: "Total Gastos (MXN)", Valor: mxn(totalGastos) },
        { Concepto: "Balance (MXN)", Valor: mxn(totalIngresos - totalGastos) },
        { Concepto: "Cuentas por Pagar (MXN)", Valor: mxn(totalCuentasPorPagar) },
        { Concepto: "Cuentas por Cobrar (MXN)", Valor: mxn(totalCuentasPorCobrar) },
        { Concepto: "Gastos por Comprobar (MXN)", Valor: mxn(totalGastosPorComprobar) },
        { Concepto: "# Transacciones de Ingreso", Valor: ingresos.length },
        { Concepto: "# Transacciones de Gasto", Valor: gastos.length },
        { Concepto: "Filtro Torneo", Valor: selectedTorneoId === "todos" ? "Todos" : torneoMap[selectedTorneoId] || "" },
        { Concepto: "Generado", Valor: new Date().toLocaleString("es-MX") },
      ];

      const ingresosRows = ingresos.map((i) => ({
        Fecha: fmtDate(i.fecha),
        Tipo: i.tipo,
        Origen: i.origen,
        Referencia: i.referencia || "",
        "Monto Bruto (MXN)": mxn(i.monto_bruto ?? i.monto),
        "Stripe Fee (MXN)": mxn(i.stripe_fee),
        "Monto Neto (MXN)": mxn(i.monto_neto ?? i.monto),
        "Estado Payout": i.stripe_payout_status || "",
        "Fecha Depósito": fmtDate(i.stripe_payout_arrival_date),
        Reembolsado: i.reembolsado_at ? fmtDate(i.reembolsado_at) : "",
        Torneo: torneoMap[i.torneo_id] || "",
      }));

      const gastosRows = gastos.map((g) => ({
        Fecha: fmtDate(g.fecha),
        Categoría: g.categoria,
        Proveedor: g.proveedor,
        "Monto (MXN)": mxn(g.monto),
        Comprobante: g.comprobante_url ? "Sí" : "No",
        Torneo: torneoMap[g.torneo_id] || "",
      }));

      const pagosRows = pagos.map((p) => ({
        Concepto: p.concepto,
        Beneficiario: p.beneficiario,
        "Monto (MXN)": Number(p.monto) / 100,
        "Fecha Programada": fmtDate(p.fecha_programada),
        "Fecha Ejecutado": fmtDate(p.fecha_ejecutado),
        Estado: p.estado,
        Referencia: p.referencia || "",
      }));

      const cxcRows = cuentasPorCobrar.map((c) => ({
        Deudor: c.deudor,
        Concepto: c.concepto,
        "Monto (MXN)": mxn(c.monto),
        "Fecha Programada": fmtDate(c.fecha_programada),
        "Fecha Cobrado": fmtDate(c.fecha_cobrado),
        Estado: c.estado,
        Referencia: c.referencia || "",
      }));

      const ejecutadoPorRubro: Record<string, number> = {};
      gastos.forEach((g) => {
        ejecutadoPorRubro[g.categoria] = (ejecutadoPorRubro[g.categoria] || 0) + g.monto;
      });
      const presupuestosRows = presupuestos.map((p) => {
        const ejecutado = ejecutadoPorRubro[p.rubro] || 0;
        return {
          Rubro: p.rubro,
          "Planeado (MXN)": mxn(p.monto_planeado),
          "Ejecutado (MXN)": mxn(ejecutado),
          "Variación (MXN)": mxn(p.monto_planeado - ejecutado),
        };
      });

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resumen), "Resumen");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ingresosRows), "Ingresos");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(gastosRows), "Gastos");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pagosRows), "Pagos");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cxcRows), "Cuentas por Cobrar");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(presupuestosRows), "Presupuestos");

      const fechaStr = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `finanzas-${torneoLabel}-${fechaStr}.xlsx`);
      toast.success("Reporte exportado a Excel");
    } catch (err) {
      console.error(err);
      toast.error("Error al exportar a Excel");
    }
  };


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
            <Button
              onClick={handleExportExcel}
              size="sm"
              variant="outline"
              disabled={loading}
              className="w-full sm:w-auto"
            >
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Exportar Excel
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
              <p className="text-xs text-muted-foreground">{ingresos.length} transacciones</p>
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
                    onClick={() => fetchData()}
                    size="sm"
                    variant="outline"
                    disabled={loading}
                  >
                    <RotateCcw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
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
                  <Button
                    onClick={async () => {
                      try {
                        toast.info("Sincronizando con Stripe…", { description: "Consultando comisiones y payouts." });
                        const { data, error } = await trackInvoke(
                          "stripe-payout-sync",
                          () => supabase.functions.invoke("stripe-payout-sync"),
                          { area: "dinero" },
                        );
                        if (error) throw error;
                        toast.success("Sincronización completada", {
                          description: `Procesados: ${data?.processed ?? 0} · Actualizados: ${data?.updated ?? 0} · Backfill: ${data?.backfilled ?? 0}`,
                        });
                        await fetchData();
                      } catch (e: any) {
                        toast.error("Error sincronizando Stripe", { description: e?.message || "No se pudo sincronizar" });
                      }
                    }}
                    size="sm"
                    variant="outline"
                  >
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Sincronizar Stripe
                  </Button>
                  <Button onClick={() => setIngresoDialogOpen(true)} size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Nuevo Ingreso
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2 mb-4">
                  {([
                    { v: "todos", label: "Todos" },
                    { v: "stripe", label: "Solo tarjeta" },
                    { v: "pendiente_deposito", label: "Pendientes de depósito" },
                  ] as const).map((op) => (
                    <Button
                      key={op.v}
                      size="sm"
                      variant={ingresosFiltro === op.v ? "default" : "outline"}
                      onClick={() => { setIngresosFiltro(op.v); setIngresosPage(1); }}
                    >
                      {op.label}
                    </Button>
                  ))}
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>{equipoLabel}</TableHead>
                      <TableHead>Origen</TableHead>
                      <TableHead>Referencia</TableHead>
                      <TableHead>Comprobante</TableHead>
                      <TableHead className="text-right">Neto a cuenta</TableHead>
                      <TableHead className="text-center">Stripe</TableHead>
                      <TableHead className="text-center">Payout a banco</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gruposIngresos.slice((ingresosPage - 1) * INGRESOS_PER_PAGE, ingresosPage * INGRESOS_PER_PAGE).map((grupo) => {
                      const expanded = expandedEquipos.has(grupo.key);
                      return (
                        <Fragment key={grupo.key}>
                          <TableRow
                            className="bg-muted/40 hover:bg-muted/60 cursor-pointer"
                            onClick={() => toggleEquipo(grupo.key)}
                          >
                            <TableCell>{new Date(grupo.ultimaFecha).toLocaleDateString('es-ES')}</TableCell>
                            <TableCell>
                              <Badge variant="secondary">{grupo.items.length} {grupo.items.length === 1 ? "pago" : "pagos"}</Badge>
                            </TableCell>
                            <TableCell className="font-medium">
                              <span className="inline-flex items-center gap-2">
                                {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                {grupo.nombre}
                              </span>
                            </TableCell>
                            <TableCell colSpan={3} className="text-sm text-muted-foreground">
                              {expanded ? "Ocultar detalle" : "Clic para ver el detalle"}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-success">
                              {formatCurrency(grupo.totalNeto)}
                            </TableCell>
                            <TableCell className="text-center">
                              {grupo.stripeCount === 0 ? (
                                <Badge variant="outline" className="text-muted-foreground text-xs">Manual</Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className={`text-xs ${grupo.verificadosCount === grupo.stripeCount ? "border-success text-success" : "border-warning text-warning"}`}
                                >
                                  Tarjeta {grupo.verificadosCount}/{grupo.stripeCount} verificados
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              {grupo.payoutEstado === null ? (
                                <span className="text-muted-foreground text-xs">—</span>
                              ) : grupo.payoutEstado === "paid" ? (
                                <Badge variant="outline" className="border-success text-success text-xs">Depositado ({grupo.payoutCount})</Badge>
                              ) : grupo.payoutEstado === "in_transit" ? (
                                <Badge variant="outline" className="border-primary text-primary text-xs">En tránsito ({grupo.payoutCount})</Badge>
                              ) : grupo.payoutEstado === "failed" || grupo.payoutEstado === "canceled" ? (
                                <Badge variant="destructive" className="text-xs">
                                  {grupo.payoutEstado === "failed" ? "Falló" : "Cancelado"} ({grupo.payoutCount})
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="border-warning text-warning text-xs">Pendiente ({grupo.payoutCount})</Badge>
                              )}
                            </TableCell>
                            <TableCell />

                          </TableRow>
                          {expanded && grupo.items.map((ingreso) => renderIngresoRow(ingreso))}
                        </Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
                {gruposIngresos.length > INGRESOS_PER_PAGE && (() => {
                  const totalPages = Math.ceil(gruposIngresos.length / INGRESOS_PER_PAGE);
                  const start = (ingresosPage - 1) * INGRESOS_PER_PAGE + 1;
                  const end = Math.min(ingresosPage * INGRESOS_PER_PAGE, gruposIngresos.length);
                  return (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
                      <p className="text-sm text-muted-foreground">
                        Mostrando {start}–{end} de {gruposIngresos.length} {equipoLabel === 'Participante' ? 'participantes' : 'equipos'}
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setIngresosPage((p) => Math.max(1, p - 1))}
                          disabled={ingresosPage === 1}
                        >
                          Anterior
                        </Button>
                        <span className="text-sm">
                          Página {ingresosPage} de {totalPages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setIngresosPage((p) => Math.min(totalPages, p + 1))}
                          disabled={ingresosPage === totalPages}
                        >
                          Siguiente
                        </Button>
                      </div>
                    </div>
                  );
                })()}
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
      </div>
    </Layout>
  );
};

export default Finanzas;
