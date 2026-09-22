import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { trackInvoke, trackError, trackEvent } from "@/lib/telemetry";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, AlertCircle, CheckCircle2, ShieldAlert, Clock, Tag } from "lucide-react";
import { EquipoForm } from "@/components/inscripcion/EquipoForm";
import { ParticipantesForm } from "@/components/inscripcion/ParticipantesForm";
import { PollasSelection } from "@/components/inscripcion/PollasSelection";
import { ResumenInscripcion } from "@/components/inscripcion/ResumenInscripcion";
import { MetodoPagoSelection } from "@/components/inscripcion/MetodoPagoSelection";
import { PaymentProgressOverlay } from "@/components/inscripcion/PaymentProgressOverlay";
import { CambiarATransferencia } from "@/components/inscripcion/CambiarATransferencia";
import { ParticipantesJuniorForm, type JuniorFormData } from "@/components/inscripcion/ParticipantesJuniorForm";
import { Badge } from "@/components/ui/badge";
import { Card as ResumenCard, CardContent as ResumenCardContent, CardHeader as ResumenCardHeader, CardTitle as ResumenCardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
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
import { isStaleVersionError, forceReloadAndClearCaches } from "@/lib/appVersion";
import { fetchTorneoVigente, isTestMode } from "@/lib/testMode";

type PaymentStep = "uploading" | "creating" | "linking" | "opening" | "waiting" | "blocked";

type Step = "equipo" | "participantes" | "pollas" | "resumen" | "pago" | "junior";

interface PrecioEscalonado {
  id: string;
  torneo_id: string;
  nombre: string;
  monto: number;
  fecha_inicio: string;
  fecha_fin: string;
  stripe_price_id: string | null;
  activo: boolean;
}

export default function Inscripcion() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState<Step>("equipo");
  const [loading, setLoading] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [torneoActivo, setTorneoActivo] = useState<any>(null);
  const [existingInscripcion, setExistingInscripcion] = useState<any>(null);
  const [pendingPaymentInscripcion, setPendingPaymentInscripcion] = useState<any>(null);
  const [modoTransferencia, setModoTransferencia] = useState(false);
  const [subtotalTransferencia, setSubtotalTransferencia] = useState<number | null>(null);
  const [hasRestrictedRole, setHasRestrictedRole] = useState(false);
  const [equipoDuplicado, setEquipoDuplicado] = useState<{ nombre: string; data: any } | null>(null);
  const [precioVigente, setPrecioVigente] = useState<PrecioEscalonado | null>(null);
  const submittingRef = useRef(false);
  const [paymentOverlay, setPaymentOverlay] = useState<{ open: boolean; step: PaymentStep; fallbackUrl: string | null }>({
    open: false,
    step: "creating",
    fallbackUrl: null,
  });
  // Datos del formulario
  const [equipoData, setEquipoData] = useState({
    nombre: "",
    capitan: "",
    email: "",
    contacto: "",
    embarcacion: "",
    permisoNum: "",
    permisoVigencia: "",
    permisoFile: null as File | null,
    permisoNumExtraido: null as string | null,
    permisoExtraccionStatus: null as string | null,
    edadParticipante: "",
    modalidadParticipacion: "",
  });
  const [participantes, setParticipantes] = useState<any[]>([]);
  const [pollasSeleccionadas, setPollasSeleccionadas] = useState<string[]>([]);
  const [pollasDisponibles, setPollasDisponibles] = useState<any[]>([]);
  // Estado JUNIOR multi-participante
  const [juniorData, setJuniorData] = useState<JuniorFormData>({
    responsable: { nombre: "", email: "", telefono: "" },
    participantes: [],
    modalidadParticipacion: "",
  });

  useEffect(() => {
    checkAuth();
    trackEvent("inscripcion_inicio", { area: "inscripcion" });
  }, []);

  // Verificar inscripción existente, roles, precios y pollas cuando tengamos user y torneo
  useEffect(() => {
    if (user && torneoActivo) {
      checkExistingInscripcion();
      checkRestrictedRoles();
      fetchPrecioVigente();
      fetchPollas();
    }
  }, [user, torneoActivo]);

  const fetchPrecioVigente = async () => {
    if (!torneoActivo) return;

    try {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from("precios_inscripcion")
        .select("*")
        .eq("torneo_id", torneoActivo.id)
        .eq("activo", true)
        .lte("fecha_inicio", now)
        .gte("fecha_fin", now)
        .order("monto", { ascending: true })
        .limit(1);

      if (error) throw error;
      
      if (data && data.length > 0) {
        setPrecioVigente(data[0]);
      } else {
        setPrecioVigente(null);
      }
    } catch (error) {
      console.error("Error fetching precio vigente:", error);
    }
  };

  const checkRestrictedRoles = async () => {
    if (!user) return;

    const restrictedRoles: Array<"ADMIN" | "JUEZ" | "FINANZAS" | "MARKETING"> = ["ADMIN", "JUEZ", "FINANZAS", "MARKETING"];
    
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .in("role", restrictedRoles);

    if (data && data.length > 0) {
      setHasRestrictedRole(true);
    }
  };

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Debes iniciar sesión para inscribirte");
      navigate("/auth");
      return;
    }
    setUser(session.user);
    // Cargar torneo después de autenticación
    await fetchTorneoActivo();
  };

  const fetchTorneoActivo = async () => {
    const torneoVigente = await fetchTorneoVigente("*");
    const data = torneoVigente ? [torneoVigente] : [];
    
    
    if (data && data.length > 0) {
      const torneo = data[0];
      const now = new Date();
      
      // Check if tournament end date has passed
      if (torneo.fecha_fin && new Date(torneo.fecha_fin + 'T23:59:59') < now) {
        toast.error("Este torneo ya finalizó, no se aceptan más inscripciones");
        setCheckingExisting(false);
        return;
      }
      
      // Check if registrations are closed
      if (torneo.cierre_inscripciones && new Date(torneo.cierre_inscripciones) <= now) {
        toast.error("Las inscripciones para este torneo están cerradas");
      }
      setTorneoActivo(torneo);
    } else {
      toast.error("No hay torneos activos en este momento");
      setCheckingExisting(false);
    }
  };

  const checkExistingInscripcion = async () => {
    if (!user || !torneoActivo) {
      setCheckingExisting(false);
      return;
    }

    try {
      // Buscar si el usuario tiene un participante en un equipo inscrito al torneo activo
      const { data: participanteData } = await supabase
        .from("participantes")
        .select(`
          equipo_id,
          equipos!inner(
            id,
            nombre,
            inscripciones!inner(
              id,
              torneo_id,
              estado_pago
            )
          )
        `)
        .eq("user_id", user.id);

      if (participanteData && participanteData.length > 0) {
        // Verificar si alguno está inscrito al torneo activo
        const inscripcionExistente = participanteData.find((p: any) => {
          const inscripciones = p.equipos?.inscripciones || [];
          return inscripciones.some((i: any) => i.torneo_id === torneoActivo.id);
        });

        if (inscripcionExistente) {
          const inscripcion = inscripcionExistente.equipos.inscripciones.find(
            (i: any) => i.torneo_id === torneoActivo.id
          );
          // Solo bloquear si el pago está confirmado o en revisión
          if (inscripcion?.estado_pago === 'PAGADO' || inscripcion?.estado_pago === 'EN_REVISION') {
            setExistingInscripcion({
              equipo: inscripcionExistente.equipos,
              inscripcion,
            });
          } else if (inscripcion?.estado_pago === 'PENDIENTE_PAGO') {
            // Mostrar pantalla de pago pendiente con opción de reintentar
            setPendingPaymentInscripcion({
              equipo: inscripcionExistente.equipos,
              inscripcion,
            });
          }
        }
      }
    } catch (error) {
      console.error("Error verificando inscripción existente:", error);
    } finally {
      setCheckingExisting(false);
    }
  };

  const fetchPollas = async () => {
    if (!torneoActivo) return;
    const modalidad = (torneoActivo as any)?.modalidad || 'MARLIN';
    const { data } = await supabase
      .from("pollas")
      .select("*")
      .eq("activa", true)
      .eq("modalidad", modalidad)
      .order("monto");

    if (data) {
      setPollasDisponibles(data);
    }
  };

  const normalizarNombre = (s: string) =>
    (s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

  const continuarDesdeEquipo = (data: any) => {
    setEquipoData(data);
    setCurrentStep((torneoActivo as any)?.modalidad === 'SABALO' ? "pollas" : "participantes");
  };

  const handleEquipoSubmit = async (data: any) => {
    // Aviso de posible duplicado: equipo con el mismo nombre ya inscrito en el torneo
    try {
      if (torneoActivo?.id) {
        const { data: inscritos } = await supabase.rpc("get_torneo_equipos_inscritos", {
          p_torneo_id: torneoActivo.id,
        });
        const match = (inscritos || []).find(
          (e: any) => normalizarNombre(e.nombre) === normalizarNombre(data.nombre),
        );
        if (match) {
          setEquipoDuplicado({ nombre: match.nombre, data });
          return;
        }
      }
    } catch (e) {
      console.warn("No se pudo verificar equipos duplicados:", e);
    }
    continuarDesdeEquipo(data);
  };

  const handleParticipantesSubmit = (data: any[]) => {
    setParticipantes(data);
    setCurrentStep("pollas");
  };

  const handlePollasSubmit = (selected: string[]) => {
    setPollasSeleccionadas(selected);
    setCurrentStep("resumen");
  };

  const handleResumenContinue = () => {
    setCurrentStep("pago");
  };

  // Calculate total for payment selection - use precio vigente if available
  const getCostoInscripcion = () => {
    if (precioVigente) {
      return precioVigente.monto;
    }
    return torneoActivo?.costo_inscripcion || 0;
  };

  const isJuniorTorneo = () => (torneoActivo as any)?.modalidad === 'JUNIOR';
  const isSabaloTorneo = () => (torneoActivo as any)?.modalidad === 'SABALO';

  const calcularTotal = () => {
    if (isJuniorTorneo()) {
      const n = Math.max(1, juniorData.participantes.length);
      return getCostoInscripcion() * n;
    }
    const pollas = pollasDisponibles.filter(p => pollasSeleccionadas.includes(p.id));
    const totalPollas = pollas.reduce((sum, p) => sum + p.monto, 0);
    return getCostoInscripcion() + totalPollas;
  };

  // Get the dynamic price for inscription
  const getInscripcionPriceData = () => {
    const monto = precioVigente?.monto ?? torneoActivo?.costo_inscripcion;
    const nombre = precioVigente
      ? `${torneoActivo?.nombre} - ${precioVigente.nombre}`
      : `Inscripción ${torneoActivo?.nombre}`;
    return { monto, nombre };
  };

  const handleMetodoPagoSubmit = async (metodo: "stripe" | "transferencia", comprobanteFile?: File) => {
    if (!torneoActivo || !user) return;

    // Guard inmediato contra doble-submit (más rápido que el state de loading)
    if (submittingRef.current) {
      console.log("Submit ya en progreso, ignorando clic duplicado");
      return;
    }
    submittingRef.current = true;
    setLoading(true);
    setPaymentOverlay({ open: true, step: "uploading", fallbackUrl: null });
    // Rastreo de archivos subidos para poder limpiarlos si el proceso falla
    // antes de crear la inscripción (evita basura huérfana en storage).
    const archivosSubidos: Array<{ bucket: string; path: string }> = [];
    let inscripcionCreada = false;
    try {
      // 1. Subir foto del permiso si existe
      let permisoFotoUrl = null;
      if (equipoData.permisoFile) {
        const fileExt = equipoData.permisoFile.name.split('.').pop();
        const fileName = `${user.id}-${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;


        const { error: uploadError } = await supabase.storage
          .from('permisos')
          .upload(filePath, equipoData.permisoFile);

        if (uploadError) {
          console.error("Error uploading permit photo:", uploadError);
          throw new Error("Error al subir la foto del permiso");
        }
        archivosSubidos.push({ bucket: 'permisos', path: filePath });



        const { data: { publicUrl } } = supabase.storage
          .from('permisos')
          .getPublicUrl(filePath);
        
        permisoFotoUrl = publicUrl;
      }

      // 2. Subir comprobante de transferencia si existe
      let comprobanteUrl = null;
      if (metodo === "transferencia" && comprobanteFile) {
        const fileExt = comprobanteFile.name.split('.').pop();
        const fileName = `${user.id}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('comprobantes')
          .upload(fileName, comprobanteFile);

        if (uploadError) {
          console.error("Error uploading comprobante:", uploadError);
          throw new Error("Error al subir el comprobante");
        }
        archivosSubidos.push({ bucket: 'comprobantes', path: fileName });

        // Store just the filename for signed URL later
        comprobanteUrl = fileName;
      }

      // 3. Crear o reutilizar equipo (reusa si ya hay uno reciente del mismo usuario con el mismo nombre)
      setPaymentOverlay((p) => ({ ...p, step: "creating" }));
      const isJunior = (torneoActivo as any)?.modalidad === 'JUNIOR';
      const isSabalo = (torneoActivo as any)?.modalidad === 'SABALO';
      let equipoId: string;

      // En JUNIOR usamos el nombre del responsable como nombre del equipo familiar
      // En SABALO el "equipo" es individual: usamos el nombre del pescador
      const equipoNombre = isJunior
        ? `Equipo ${juniorData.responsable.nombre}`.slice(0, 100)
        : isSabalo
        ? `Sábalo - ${equipoData.nombre}`.slice(0, 100)
        : equipoData.nombre;
      const equipoCapitan = isJunior ? juniorData.responsable.nombre : equipoData.capitan || equipoData.nombre;
      const equipoEmail = isJunior ? juniorData.responsable.email : equipoData.email;
      const equipoContacto = isJunior ? juniorData.responsable.telefono : equipoData.contacto;

      const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
      const tenMinutesAgo = new Date(Date.now() - 10 * 60_000).toISOString();

      // 1) Buscar equipo reciente con participante mío (flujo normal de reintento <60s)
      const { data: recentTeams } = await supabase
        .from("participantes")
        .select("equipo_id, equipos!inner(id, nombre, created_at)")
        .eq("user_id", user.id)
        .gte("equipos.created_at", oneMinuteAgo);

      const reusable = (recentTeams || []).find(
        (p: any) => p.equipos?.nombre === equipoNombre
      );

      // 2) Fallback: equipo huérfano (sin participantes) creado <10 min.
      //    Primero buscar por EMAIL del usuario actual (identificador estable que no
      //    cambia entre reintentos aunque el usuario edite nombre/capitán o cargue
      //    una versión cacheada con otro formato de nombre). Fallback: nombre+capitán.
      let orphanReusableId: string | null = null;
      if (!reusable && equipoEmail) {
        const { data: emailOrphans } = await supabase
          .from("equipos")
          .select("id, nombre, capitan, email, created_at, participantes(id)")
          .eq("email", equipoEmail)
          .gte("created_at", tenMinutesAgo)
          .order("created_at", { ascending: false });

        const orphan = (emailOrphans || []).find(
          (e: any) => !e.participantes || e.participantes.length === 0
        );
        if (orphan) {
          orphanReusableId = orphan.id;
          console.log("Reutilizando equipo huérfano por email:", orphanReusableId);
        }
      }

      if (!reusable && !orphanReusableId) {
        const { data: orphanCandidates } = await supabase
          .from("equipos")
          .select("id, nombre, capitan, created_at, participantes(id)")
          .eq("nombre", equipoNombre)
          .eq("capitan", equipoCapitan)
          .gte("created_at", tenMinutesAgo)
          .order("created_at", { ascending: false });

        const orphan = (orphanCandidates || []).find(
          (e: any) => !e.participantes || e.participantes.length === 0
        );
        if (orphan) {
          orphanReusableId = orphan.id;
          console.log("Reutilizando equipo huérfano por nombre+capitán:", orphanReusableId);
        }
      }

      if (reusable) {
        equipoId = reusable.equipo_id;
        console.log("Reutilizando equipo reciente:", equipoId);
      } else if (orphanReusableId) {
        equipoId = orphanReusableId;
      } else {
        equipoId = crypto.randomUUID();
        const { error: equipoError } = await supabase
          .from("equipos")
          .insert({
            id: equipoId,
            nombre: equipoNombre,
            capitan: equipoCapitan,
            email: equipoEmail,
            contacto: equipoContacto,
            permiso_num: equipoData.permisoNum || 'N/A',
            permiso_vigencia: equipoData.permisoVigencia || new Date().toISOString().split('T')[0],
            permiso_foto_url: permisoFotoUrl,
            embarcacion: equipoData.embarcacion || null,
            permiso_num_extraido: equipoData.permisoNumExtraido || null,
            permiso_extraccion_status: equipoData.permisoExtraccionStatus || null,
          });

        if (equipoError) throw equipoError;
      }

      // 4. Calcular total
      const pollas = pollasDisponibles.filter(p => pollasSeleccionadas.includes(p.id));
      const totalPollas = isJunior ? 0 : pollas.reduce((sum, p) => sum + p.monto, 0);
      const costoInscripcion = getCostoInscripcion();
      const numParticipantes = isJunior ? Math.max(1, juniorData.participantes.length) : 1;
      const subtotal = isJunior
        ? costoInscripcion * numParticipantes
        : costoInscripcion + totalPollas;

      // Calcular comisión de Stripe si aplica (3.6% + $3 MXN + IVA)
      const total = metodo === "stripe" ? Math.ceil((subtotal + 348) / 0.95824) : subtotal;
      const comisionStripe = total - subtotal;

      // 5. Crear participantes PRIMERO (RLS de inscripciones requiere que exista al menos un participante con user_id = auth.uid() en el equipo)
      const { count: existingParticipantes } = await supabase
        .from("participantes")
        .select("*", { count: "exact", head: true })
        .eq("equipo_id", equipoId);

      const initialEstado = metodo === "stripe" ? "PENDIENTE" : "EN_REVISION";

      if (!existingParticipantes || existingParticipantes === 0) {
        // La policy de `participantes` solo permite insertar integrantes extra
        // cuando el usuario YA es miembro del equipo. Por eso guardamos primero
        // (en su propio insert) al integrante ligado a la cuenta y enseguida,
        // dentro del mismo envío, al resto del equipo capturado en el formulario.
        const insertParticipantes = async (rows: any[], etapa: string) => {
          if (rows.length === 0) return;
          const { error } = await supabase.from("participantes").insert(rows as any);
          if (error) {
            console.error(`[Inscripcion] Error insertando participantes (${etapa}):`, error, { equipoId, rows });
            throw error;
          }
        };

        if (isJunior) {
          // JUNIOR: 1 responsable (es_responsable=true, user_id=auth) + N participantes
          const responsableInsert = {
            equipo_id: equipoId,
            nombre: juniorData.responsable.nombre,
            rol_en_equipo: 'Adulto Responsable',
            telefono: juniorData.responsable.telefono,
            email: juniorData.responsable.email,
            acepta_reglamento: true,
            user_id: user.id,
            es_responsable: true,
            estado_pago: initialEstado,
          };
          const participantesInsert = juniorData.participantes.map((p) => ({
            equipo_id: equipoId,
            nombre: p.nombre,
            rol_en_equipo: 'Participante',
            telefono: juniorData.responsable.telefono,
            email: juniorData.responsable.email,
            acepta_reglamento: true,
            user_id: null,
            es_responsable: false,
            estado_pago: initialEstado,
            fecha_nacimiento: p.fecha_nacimiento || null,
          }));

          await insertParticipantes([responsableInsert], "JUNIOR responsable");
          await insertParticipantes(participantesInsert, "JUNIOR participantes");
        } else if (isSabalo) {
          // SABALO: inscripción individual, 1 solo participante (es el pescador y responsable)
          const pescadorInsert = {
            equipo_id: equipoId,
            nombre: equipoData.nombre,
            rol_en_equipo: 'Pescador',
            telefono: equipoData.contacto,
            email: equipoData.email,
            acepta_reglamento: true,
            user_id: user.id,
            es_responsable: true,
            estado_pago: initialEstado,
          };
          await insertParticipantes([pescadorInsert], "SABALO pescador");
        } else {
          const normalize = (s: string) => s.trim().toLowerCase();
          const linkedIndex = (() => {
            const capitan = normalize(equipoData.capitan || "");
            const byName = participantes.findIndex((p) => normalize(p.nombre || "") === capitan);
            if (byName >= 0) return byName;
            const byRole = participantes.findIndex((p) => (p.rol || "").toLowerCase().includes("capit"));
            if (byRole >= 0) return byRole;
            return 0;
          })();

          const participantesInsert = participantes.map((p, index) => ({
            equipo_id: equipoId,
            nombre: p.nombre,
            rol_en_equipo: p.rol,
            telefono: p.telefono,
            email: p.email,
            acepta_reglamento: p.aceptaReglamento,
            user_id: index === linkedIndex ? user.id : null,
            es_responsable: index === linkedIndex,
            estado_pago: initialEstado,
          }));

          const linkedRow = participantesInsert[linkedIndex];
          const restRows = participantesInsert.filter((_, i) => i !== linkedIndex);

          await insertParticipantes(linkedRow ? [linkedRow] : [], "MARLIN capitán");
          await insertParticipantes(restRows, "MARLIN resto del equipo");
        }
      } else {
        console.log(`Participantes ya existen para equipo ${equipoId} (${existingParticipantes}), saltando insert`);
      }

      // 6. Crear inscripción (ahora que ya hay participante con user_id = auth.uid(), la RLS pasa)
      const { data: inscripcion, error: inscripcionError } = await supabase
        .from("inscripciones")
        .insert({
          equipo_id: equipoId,
          torneo_id: torneoActivo.id,
          total,
          metodo_pago: metodo,
          estado_pago: metodo === "stripe" ? "PENDIENTE_PAGO" : "EN_REVISION",
          ficha_url: comprobanteUrl,
          modalidad_participacion: isJunior ? (juniorData.modalidadParticipacion || null) : null,
        } as any)
        .select()
        .single();

      if (inscripcionError) throw inscripcionError;
      inscripcionCreada = true;

      // 6b. Vincular inscripcion_id a los participantes recién creados (los que no estén vinculados aún)
      const { error: linkError } = await supabase
        .from("participantes")
        .update({ inscripcion_id: inscripcion.id } as any)
        .eq("equipo_id", equipoId)
        .is("inscripcion_id", null);

      if (linkError) {
        console.warn("No se pudo vincular inscripcion_id a participantes:", linkError);
      }

      // 7. Crear inscripcion_pollas — NUNCA se crean como "activa":
      // solo Finanzas (al aprobar el comprobante) o Stripe (pago confirmado) las activan.
      if (pollas.length > 0) {
        const inscripcionPollasInsert = pollas.map(p => ({
          inscripcion_id: inscripcion.id,
          polla_id: p.id,
          aporte: p.monto,
          estado: "pendiente_revision",
        }));

        const { error: pollasError } = await supabase
          .from("inscripcion_pollas")
          .insert(inscripcionPollasInsert);

        if (pollasError) throw pollasError;
      }

      // 8. Procesar según el método de pago
      if (metodo === "stripe") {
        const { monto: inscMonto, nombre: inscNombre } = getInscripcionPriceData();
        
        if (!inscMonto) {
          throw new Error("No se pudo determinar el precio de inscripción. Contacta al administrador.");
        }

        const lineItems: any[] = [
          {
            price_data: {
              currency: 'mxn',
              product_data: {
                name: isJunior
                  ? `${inscNombre} - Participante Junior`
                  : inscNombre,
              },
              unit_amount: inscMonto,
            },
            quantity: isJunior ? numParticipantes : 1,
          },
          ...(isJunior ? [] : pollas.map(p => ({
            price_data: {
              currency: 'mxn',
              product_data: { name: `Polla: ${p.nombre}` },
              unit_amount: p.monto,
            },
            quantity: 1,
          }))),
        ];

        // Agregar comisión como line_item con price_data
        if (comisionStripe > 0) {
          lineItems.push({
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

        setPaymentOverlay((p) => ({ ...p, step: "linking" }));
        trackEvent("pago_intento", { area: "inscripcion", detalle: { inscripcion_id: inscripcion.id } });
        const { data: checkoutData, error: checkoutError } = await trackInvoke(
          "create-checkout",
          () =>
            supabase.functions.invoke("create-checkout", {
              body: {
                inscripcionId: inscripcion.id,
                line_items: lineItems,
              },
            }),
          { area: "inscripcion", detalle: { inscripcion_id: inscripcion.id } },
        );

        console.log("Checkout response:", { checkoutData, checkoutError });

        if (checkoutError) {
          throw new Error(checkoutError.message || "Error al crear checkout");
        }

        if (!checkoutData?.url) {
          throw new Error("No se recibió URL de pago");
        }

        // Abrir Stripe Checkout en nueva pestaña
        setPaymentOverlay((p) => ({ ...p, step: "opening" }));
        const paymentWindow = window.open(checkoutData.url, '_blank');

        // Detectar popup bloqueado tras breve delay (algunos navegadores devuelven objeto truthy pero cerrado)
        await new Promise((r) => setTimeout(r, 600));

        const blocked = !paymentWindow || paymentWindow.closed || typeof paymentWindow.closed === "undefined";

        if (blocked) {
          trackEvent("pago_ventana_bloqueada", { area: "inscripcion", nivel: "warn" });
          // Mostrar fallback con botón directo (gesto del usuario podrá abrirlo)
          setPaymentOverlay({ open: true, step: "blocked", fallbackUrl: checkoutData.url });
          // No liberamos submittingRef: evita que el usuario reintente todo el flow
          // Pero sí permitimos que cierre el overlay navegando manualmente desde el botón
          setLoading(false);
          return;
        }

        toast.success("Página de pago abierta en otra pestaña");
        // Redirigir esta pestaña al estado de espera para que el usuario NO re-clique en el form
        // submittingRef se mantiene true durante la navegación; setLoading lo limpiamos al navegar
        setLoading(false);
        navigate(`/inscripcion-pendiente?inscripcion_id=${inscripcion.id}&metodo=stripe`);
        return;
      } else {
        // Transferencia bancaria - mostrar mensaje de espera
        setPaymentOverlay({ open: false, step: "creating", fallbackUrl: null });
        toast.success("¡Inscripción enviada! Tu comprobante está en revisión.");
        navigate("/inscripcion-pendiente");
      }
    } catch (error: any) {
      console.error("Error al crear inscripción:", error);
      const msg = error?.message || "Error desconocido";
      const lower = msg.toLowerCase();

      // Limpieza best-effort de archivos huérfanos si nunca llegamos a crear
      // la inscripción (el usuario podrá reintentar sin duplicar basura).
      if (!inscripcionCreada && archivosSubidos.length > 0) {
        await Promise.all(
          archivosSubidos.map(async ({ bucket, path }) => {
            try {
              await supabase.storage.from(bucket).remove([path]);
            } catch {
              /* sin permisos de borrado: se ignora */
            }
          }),
        );
      }

      if (isStaleVersionError(error)) {
        toast.error("Estás usando una versión antigua de la app", {
          description: "Recarga para obtener la versión más reciente y vuelve a intentar.",
          duration: 15000,
          action: {
            label: "Recargar ahora",
            onClick: () => forceReloadAndClearCaches(),
          },
        });
      } else if (msg.includes("uniq_inscripcion_activa_por_equipo_torneo")) {
        toast.error("Ya tienes una inscripción activa para este equipo. Revisa tu estado o espera la validación.");
      } else if (lower.includes("row-level security") || error?.code === "42501") {
        toast.error("No se pudo guardar la inscripción", {
          description:
            "El sistema rechazó el registro de los participantes. Tus datos siguen aquí: vuelve a presionar Enviar Inscripción. Si continúa, contacta a soporte.",
          duration: 12000,
        });
      } else {
        toast.error("Error al procesar la inscripción: " + msg);
      }
      setLoading(false);
      submittingRef.current = false;
      setPaymentOverlay({ open: false, step: "creating", fallbackUrl: null });
    }
  };

  // Loading inicial mientras verificamos inscripción existente
  if (checkingExisting) {
    return (
      <Layout>
        <div className="container py-12 flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
            <p className="text-muted-foreground">Verificando inscripciones...</p>
          </div>
        </div>
      </Layout>
    );
  }

  // Usuario con rol restringido (admin, juez, finanzas, marketing).
  // En modo prueba se permite, para poder ensayar el flujo del participante.
  if (hasRestrictedRole && !isTestMode()) {
    return (
      <Layout>
        <div className="container py-12">
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <ShieldAlert className="h-16 w-16 text-red-500 mx-auto mb-4" />
                <CardTitle className="text-2xl">
                  No puedes inscribir un equipo
                </CardTitle>
                <CardDescription className="text-base">
                  Los usuarios con roles de staff (Admin, Juez, Finanzas o Marketing) no pueden inscribir equipos ni registrar capturas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate("/")}
                >
                  Volver al Inicio
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  // Ya tiene un equipo inscrito al torneo
  if (existingInscripcion && torneoActivo) {
    return (
      <Layout>
        <div className="container py-12">
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <AlertCircle className="h-16 w-16 text-amber-500 mx-auto mb-4" />
                <CardTitle className="text-2xl">
                  Ya tienes un equipo registrado
                </CardTitle>
                <CardDescription className="text-base">
                  No puedes inscribir otro equipo mientras tengas uno activo en este torneo.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-muted/50 p-4 rounded-lg text-center space-y-2">
                  <p className="text-muted-foreground">
                    Tu equipo <strong className="text-foreground">{existingInscripcion.equipo.nombre}</strong> ya está inscrito en <strong className="text-foreground">{torneoActivo.nombre}</strong>
                  </p>
                  <p className="text-muted-foreground">
                    Estado del pago:{" "}
                    <strong className="text-foreground">
                      {existingInscripcion.inscripcion?.estado_pago === "PAGADO"
                        ? "Pagado y confirmado"
                        : "En revisión (ya recibimos tu comprobante)"}
                    </strong>
                  </p>
                  {existingInscripcion.inscripcion?.estado_pago !== "PAGADO" && (
                    <p className="text-sm text-muted-foreground">
                      Podrás registrar capturas en cuanto finanzas valide tu pago.
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={() => navigate("/")}
                  >
                    Volver al Inicio
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => navigate("/leaderboard")}
                  >
                    Ver Leaderboard
                  </Button>
                  <Button 
                    className="flex-1"
                    onClick={() => navigate("/mi-equipo")}
                  >
                    Ver Mi Equipo
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  // Tiene inscripción pendiente de pago (Stripe no completado)
  if (pendingPaymentInscripcion && torneoActivo) {
    const handleRetryPayment = async () => {
      setLoading(true);
      try {
        const inscripcionId = pendingPaymentInscripcion.inscripcion.id;
        
        // Fetch full inscription data to get line items
        const { data: inscData } = await supabase
          .from("inscripciones")
          .select("*, inscripcion_pollas(*, pollas(*))")
          .eq("id", inscripcionId)
          .single();

        if (!inscData) throw new Error("No se encontró la inscripción");

        const { monto: inscMonto, nombre: inscNombre } = getInscripcionPriceData();
        if (!inscMonto) throw new Error("No se pudo determinar el precio de inscripción");

        const lineItems: any[] = [{
          price_data: {
            currency: 'mxn',
            product_data: { name: inscNombre },
            unit_amount: inscMonto,
          },
          quantity: 1,
        }];

        // Add pollas
        if (inscData.inscripcion_pollas) {
          for (const ip of inscData.inscripcion_pollas) {
            const polla = (ip as any).pollas;
            if (polla) {
              lineItems.push({
                price_data: {
                  currency: 'mxn',
                  product_data: { name: `Polla: ${polla.nombre}` },
                  unit_amount: polla.monto,
                },
                quantity: 1,
              });
            }
          }
        }

        // Add Stripe commission - calculate on raw subtotal (line items sum), NOT inscData.total which already includes commission
        const rawSubtotal = (inscMonto || 0) + (inscData.inscripcion_pollas || []).reduce((sum: number, ip: any) => {
          const polla = (ip as any).pollas;
          return sum + (polla?.monto || 0);
        }, 0);
        const comisionStripe = Math.ceil((rawSubtotal + 348) / 0.95824) - rawSubtotal;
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

        trackEvent("pago_intento", { area: "inscripcion", detalle: { inscripcion_id: inscripcionId, reintento: true } });
        const { data: checkoutData, error: checkoutError } = await trackInvoke(
          "create-checkout",
          () => supabase.functions.invoke("create-checkout", { body: { inscripcionId, line_items: lineItems } }),
          { area: "inscripcion", detalle: { inscripcion_id: inscripcionId, reintento: true } },
        );

        if (checkoutError) throw new Error(checkoutError.message);
        if (!checkoutData?.url) throw new Error("No se recibió URL de pago");

        const paymentWindow = window.open(checkoutData.url, '_blank');
        if (!paymentWindow) {
          trackEvent("pago_ventana_bloqueada", { area: "inscripcion", nivel: "warn" });
          throw new Error("Permite ventanas emergentes para procesar el pago");
        }

        toast.success("Redirigiendo a la página de pago...");
      } catch (error: any) {
        trackError("pago_error", error, { inscripcion_id: pendingPaymentInscripcion?.inscripcion?.id ?? null }, "dinero");
        toast.error("Error: " + (error.message || "Error desconocido"));
      } finally {
        setLoading(false);
      }
    };

    const handleSwitchToTransferencia = async () => {
      setLoading(true);
      try {
        const inscripcionId = pendingPaymentInscripcion.inscripcion.id;
        const { data: inscData } = await supabase
          .from("inscripciones")
          .select("*, inscripcion_pollas(*, pollas(*))")
          .eq("id", inscripcionId)
          .single();

        if (!inscData) throw new Error("No se encontró la inscripción");

        const { monto: inscMonto } = getInscripcionPriceData();
        if (!inscMonto) throw new Error("No se pudo determinar el precio de inscripción");

        const subtotal = inscMonto + ((inscData as any).inscripcion_pollas || []).reduce(
          (sum: number, ip: any) => sum + (ip?.pollas?.monto || 0),
          0
        );

        setSubtotalTransferencia(subtotal);
        setModoTransferencia(true);
      } catch (error: any) {
        toast.error("Error: " + (error.message || "Error desconocido"));
      } finally {
        setLoading(false);
      }
    };

    return (
      <Layout>
        <div className="container py-12">
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <Clock className="h-16 w-16 text-amber-500 mx-auto mb-4" />
                <CardTitle className="text-2xl">
                  Pago Pendiente
                </CardTitle>
                <CardDescription className="text-base">
                  Tu equipo fue registrado pero el pago con tarjeta no se completó.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-muted/50 p-4 rounded-lg text-center">
                  <p className="text-muted-foreground">
                    Equipo <strong className="text-foreground">{pendingPaymentInscripcion.equipo.nombre}</strong> en <strong className="text-foreground">{torneoActivo.nombre}</strong>
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Estado: <Badge variant="outline" className="ml-1">Pendiente de pago</Badge>
                  </p>
                </div>

                {modoTransferencia && subtotalTransferencia !== null ? (
                  <CambiarATransferencia
                    inscripcionId={pendingPaymentInscripcion.inscripcion.id}
                    nuevoTotal={subtotalTransferencia}
                    onBack={() => setModoTransferencia(false)}
                    onSuccess={() =>
                      navigate(`/inscripcion/pendiente?inscripcion_id=${pendingPaymentInscripcion.inscripcion.id}`)
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    <Button
                      className="w-full"
                      onClick={handleRetryPayment}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Procesando...
                        </>
                      ) : (
                        "Continuar al Pago con tarjeta"
                      )}
                    </Button>
                    <Button
                      variant="secondary"
                      className="w-full"
                      onClick={handleSwitchToTransferencia}
                      disabled={loading}
                    >
                      Pagar por transferencia
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => navigate("/")}
                    >
                      Volver al Inicio
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  const inscripcionesCerradas = torneoActivo?.cierre_inscripciones && 
    new Date(torneoActivo.cierre_inscripciones) <= new Date();

  if (!torneoActivo) {
    return (
      <Layout>
        <div className="container py-12">
          <Card>
            <CardHeader>
              <CardTitle>No hay torneos activos</CardTitle>
              <CardDescription>Por favor, vuelve más tarde</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </Layout>
    );
  }

  // Show closed registrations message
  if (inscripcionesCerradas) {
    return (
      <Layout>
        <div className="container py-12">
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <Clock className="h-16 w-16 text-red-500 mx-auto mb-4" />
                <CardTitle className="text-2xl">
                  Inscripciones Cerradas
                </CardTitle>
                <CardDescription className="text-base">
                  El período de inscripción para <strong>{torneoActivo.nombre}</strong> ha finalizado.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-muted/50 p-4 rounded-lg text-center">
                  <p className="text-muted-foreground">
                    Las inscripciones cerraron el{" "}
                    <strong className="text-foreground">
                      {new Date(torneoActivo.cierre_inscripciones).toLocaleString('es-MX', {
                        dateStyle: 'full',
                        timeStyle: 'short'
                      })}
                    </strong>
                  </p>
                </div>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate("/")}
                >
                  Volver al Inicio
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-12">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              Inscripción {torneoActivo.nombre}
            </h1>
            {(torneoActivo as any).modalidad && (torneoActivo as any).modalidad !== 'MARLIN' && (
              <Badge className="mt-2 w-fit">{(torneoActivo as any).modalidad === 'JUNIOR' ? '🧒 Torneo Junior' : '🐟 Torneo Sábalo'}</Badge>
            )}
            <p className="text-muted-foreground mt-2">
              {torneoActivo.fechas} • {torneoActivo.sede}
            </p>
          </div>

          {/* Progress Steps */}
          <div className="flex justify-between mb-8">
            {(() => {
              const isJunior = (torneoActivo as any)?.modalidad === 'JUNIOR';
              const isSabalo = (torneoActivo as any)?.modalidad === 'SABALO';
              const steps = isJunior
                ? [
                    { id: "equipo", label: "Participantes" },
                    { id: "resumen", label: "Resumen" },
                    { id: "pago", label: "Pago" },
                  ]
                : isSabalo
                ? [
                    { id: "equipo", label: "Pescador" },
                    { id: "pollas", label: "Pollas" },
                    { id: "resumen", label: "Resumen" },
                    { id: "pago", label: "Pago" },
                  ]
                : [
                    { id: "equipo", label: "Equipo" },
                    { id: "participantes", label: "Participantes" },
                    { id: "pollas", label: "Pollas" },
                    { id: "resumen", label: "Resumen" },
                    { id: "pago", label: "Pago" },
                  ];
              return steps.map((step, idx) => (
                <div key={step.id} className="flex items-center flex-1">
                  <div
                    className={`flex items-center justify-center w-10 h-10 rounded-full border-2 ${
                      currentStep === step.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted-foreground/30 text-muted-foreground"
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <span className="ml-2 text-sm font-medium hidden md:inline">{step.label}</span>
                  {idx < steps.length - 1 && <div className="flex-1 h-0.5 bg-muted mx-2" />}
                </div>
              ));
            })()}
          </div>

          {/* Step Content */}
          {currentStep === "equipo" && (torneoActivo as any)?.modalidad === 'JUNIOR' ? (
            <ParticipantesJuniorForm
              initialData={juniorData}
              onSubmit={(data) => {
                setJuniorData(data);
                setPollasSeleccionadas([]);
                setCurrentStep("resumen");
              }}
            />
          ) : currentStep === "equipo" ? (
            <EquipoForm 
              initialData={equipoData} 
              onSubmit={handleEquipoSubmit}
              modalidadTorneo={(torneoActivo as any)?.modalidad || 'MARLIN'}
            />
          ) : null}

          {currentStep === "participantes" && (
            <ParticipantesForm
              initialData={participantes}
              onSubmit={handleParticipantesSubmit}
              onBack={() => setCurrentStep("equipo")}
            />
          )}

          {currentStep === "pollas" && (
            <PollasSelection
              pollas={pollasDisponibles}
              selected={pollasSeleccionadas}
              torneo={torneoActivo}
              precioVigente={precioVigente}
              onSubmit={handlePollasSubmit}
              onBack={() => setCurrentStep((torneoActivo as any)?.modalidad === 'SABALO' ? "equipo" : "participantes")}
            />
          )}

          {currentStep === "resumen" && (torneoActivo as any)?.modalidad === 'JUNIOR' ? (
            <ResumenCard>
              <ResumenCardHeader>
                <ResumenCardTitle>Resumen de Inscripción Junior</ResumenCardTitle>
              </ResumenCardHeader>
              <ResumenCardContent className="space-y-4">
                <div>
                  <h3 className="font-semibold mb-1">Adulto Responsable</h3>
                  <p className="text-sm text-muted-foreground">{juniorData.responsable.nombre}</p>
                  <p className="text-sm text-muted-foreground">{juniorData.responsable.email} • {juniorData.responsable.telefono}</p>
                </div>
                <Separator />
                <div>
                  <h3 className="font-semibold mb-2">Participantes ({juniorData.participantes.length})</h3>
                  <ul className="text-sm space-y-1">
                    {juniorData.participantes.map((p, i) => (
                      <li key={i}>• {p.nombre}{p.fecha_nacimiento && ` (${p.fecha_nacimiento})`}</li>
                    ))}
                  </ul>
                </div>
                <Separator />
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Inscripción × {juniorData.participantes.length} participante(s)</span>
                    <span className="font-medium">${(calcularTotal() / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    La comisión por procesamiento se aplica solo si pagas con tarjeta y se calcula en el siguiente paso.
                  </p>
                </div>
                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => setCurrentStep("equipo")} disabled={loading}>Atrás</Button>
                  <Button onClick={handleResumenContinue} disabled={loading}>Continuar</Button>
                </div>
              </ResumenCardContent>
            </ResumenCard>
          ) : currentStep === "resumen" ? (
            <ResumenInscripcion
              equipo={equipoData}
              participantes={
                (torneoActivo as any)?.modalidad === 'SABALO'
                  ? [{
                      nombre: equipoData.nombre,
                      rol: 'Pescador',
                      email: equipoData.email,
                      telefono: equipoData.contacto,
                    }]
                  : participantes
              }
              pollas={pollasDisponibles.filter(p => pollasSeleccionadas.includes(p.id))}
              torneo={torneoActivo}
              precioVigente={precioVigente}
              modalidadTorneo={(torneoActivo as any)?.modalidad}
              onBack={() => setCurrentStep("pollas")}
              onSubmit={handleResumenContinue}
              loading={loading}
            />
          ) : null}

          {currentStep === "pago" && (
            <MetodoPagoSelection
              total={calcularTotal()}
              onBack={() => setCurrentStep("resumen")}
              onSubmit={handleMetodoPagoSubmit}
              loading={loading}
            />
          )}
        </div>
      </div>
      <PaymentProgressOverlay
        open={paymentOverlay.open}
        step={paymentOverlay.step}
        fallbackUrl={paymentOverlay.fallbackUrl}
      />
      <AlertDialog open={!!equipoDuplicado} onOpenChange={(o) => !o && setEquipoDuplicado(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ese equipo ya está inscrito</AlertDialogTitle>
            <AlertDialogDescription>
              Ya hay un equipo llamado <strong>{equipoDuplicado?.nombre}</strong> inscrito en este torneo.
              Si es tu mismo equipo, no lo inscribas otra vez: pide a la organización que te den acceso
              al equipo existente para evitar un doble cobro.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setEquipoDuplicado(null)}>
              Revisar mis datos
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const data = equipoDuplicado?.data;
                setEquipoDuplicado(null);
                if (data) continuarDesdeEquipo(data);
              }}
            >
              Es otro equipo, continuar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
