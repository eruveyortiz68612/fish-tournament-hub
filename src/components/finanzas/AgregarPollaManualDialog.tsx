import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Loader2, Search, Plus, Check } from "lucide-react";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ParticipanteItem {
  id: string;
  nombre: string;
  equipo_id: string;
  equipo_nombre: string;
  inscripcion_id: string;
}

interface PollaItem {
  id: string;
  nombre: string;
  monto: number;
  modalidad: string | null;
  ya_inscrito: boolean;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  torneoId?: string;
  onSuccess?: () => void;
}

export function AgregarPollaManualDialog({ open, onOpenChange, torneoId, onSuccess }: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [participantes, setParticipantes] = useState<ParticipanteItem[]>([]);
  const [pollasDisponibles, setPollasDisponibles] = useState<PollaItem[]>([]);
  const [search, setSearch] = useState("");
  const [selectedParticipante, setSelectedParticipante] = useState<ParticipanteItem | null>(null);
  const [selectedPollaId, setSelectedPollaId] = useState<string | null>(null);
  const [torneoActivoId, setTorneoActivoId] = useState<string | null>(null);

  const effectiveTorneoId = torneoId && torneoId !== "todos" ? torneoId : torneoActivoId;

  // Load active tournament when "todos" is selected
  useEffect(() => {
    if (!open) return;
    if (torneoId && torneoId !== "todos") {
      setTorneoActivoId(torneoId);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("torneos")
        .select("id")
        .eq("activo", true)
        .eq("finalizado", false)
        .eq("es_prueba", false)
        .limit(1)
        .maybeSingle();
      setTorneoActivoId(data?.id || null);
    })();
  }, [open, torneoId]);

  // Load participants of the tournament (only paid teams)
  useEffect(() => {
    if (!open || !effectiveTorneoId) return;
    setLoading(true);
    (async () => {
      try {
        // 1) Fetch paid inscripciones for this torneo
        const { data: inscripciones, error: insErr } = await supabase
          .from("inscripciones")
          .select("id, equipo_id")
          .eq("torneo_id", effectiveTorneoId)
          .eq("estado_pago", "PAGADO");
        if (insErr) throw insErr;

        const equipoIds = (inscripciones || []).map((i) => i.equipo_id).filter(Boolean);
        if (equipoIds.length === 0) {
          setParticipantes([]);
          return;
        }

        // 2) Fetch equipos
        const { data: equipos, error: eqErr } = await supabase
          .from("equipos")
          .select("id, nombre")
          .in("id", equipoIds);
        if (eqErr) throw eqErr;

        const equipoMap = new Map((equipos || []).map((e: any) => [e.id, e.nombre]));
        const inscripcionByEquipo = new Map(
          (inscripciones || []).map((i: any) => [i.equipo_id, i.id])
        );

        // 3) Fetch participantes for all equipos
        const { data: parts, error: pErr } = await supabase
          .from("participantes")
          .select("id, nombre, equipo_id")
          .in("equipo_id", equipoIds);
        if (pErr) throw pErr;

        const list: ParticipanteItem[] = (parts || []).map((p: any) => ({
          id: p.id,
          nombre: p.nombre,
          equipo_id: p.equipo_id,
          equipo_nombre: equipoMap.get(p.equipo_id) || "",
          inscripcion_id: inscripcionByEquipo.get(p.equipo_id) || "",
        }));
        list.sort((a, b) => a.nombre.localeCompare(b.nombre));
        setParticipantes(list);
      } catch (e: any) {
        console.error("[AgregarPollaManual] load error", e);
        toast.error("Error al cargar participantes: " + (e.message || ""));
      } finally {
        setLoading(false);
      }
    })();
  }, [open, effectiveTorneoId]);

  // Load pollas available for the selected participant's team
  useEffect(() => {
    if (!selectedParticipante || !effectiveTorneoId) {
      setPollasDisponibles([]);
      return;
    }
    (async () => {
      try {
        // Get torneo modalidad
        const { data: torneo } = await supabase
          .from("torneos")
          .select("modalidad")
          .eq("id", effectiveTorneoId)
          .single();

        const { data: pollas, error } = await supabase
          .from("pollas")
          .select("id, nombre, monto, modalidad")
          .eq("activa", true);
        if (error) throw error;

        // Filter by modalidad (match or null)
        const filtered = (pollas || []).filter(
          (p: any) => !p.modalidad || !torneo?.modalidad || p.modalidad === torneo.modalidad
        );

        // Check which pollas are already in this inscripcion
        const { data: existentes } = await supabase
          .from("inscripcion_pollas")
          .select("polla_id, estado")
          .eq("inscripcion_id", selectedParticipante.inscripcion_id);

        const yaInscritas = new Set(
          (existentes || [])
            .filter((e: any) => e.estado === "activa" || e.estado === "pendiente_revision")
            .map((e: any) => e.polla_id)
        );

        setPollasDisponibles(
          filtered.map((p: any) => ({
            id: p.id,
            nombre: p.nombre,
            monto: p.monto,
            modalidad: p.modalidad,
            ya_inscrito: yaInscritas.has(p.id),
          }))
        );
      } catch (e: any) {
        console.error(e);
        toast.error("Error al cargar pollas disponibles");
      }
    })();
  }, [selectedParticipante, effectiveTorneoId]);

  const filteredParticipantes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return participantes;
    return participantes.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        p.equipo_nombre.toLowerCase().includes(q)
    );
  }, [participantes, search]);

  const selectedPolla = pollasDisponibles.find((p) => p.id === selectedPollaId) || null;

  const formatCurrency = (cents: number) =>
    new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(cents / 100);

  const reset = () => {
    setSearch("");
    setSelectedParticipante(null);
    setSelectedPollaId(null);
    setPollasDisponibles([]);
  };

  const handleClose = (o: boolean) => {
    if (!o) reset();
    onOpenChange(o);
  };

  const handleConfirm = async () => {
    if (!selectedParticipante || !selectedPolla || !effectiveTorneoId) return;
    setSaving(true);
    try {
      // 1) Insert inscripcion_pollas as 'activa' (already paid manually)
      const { data: nuevaPolla, error: pollaErr } = await supabase
        .from("inscripcion_pollas")
        .insert({
          inscripcion_id: selectedParticipante.inscripcion_id,
          polla_id: selectedPolla.id,
          aporte: selectedPolla.monto,
          estado: "activa",
        })
        .select("id")
        .single();
      if (pollaErr) throw pollaErr;

      // 2) Insert ingreso
      const { error: ingresoErr } = await supabase.from("ingresos").insert({
        torneo_id: effectiveTorneoId,
        monto: selectedPolla.monto,
        tipo: "polla",
        origen: `Polla ${selectedPolla.nombre} - ${selectedParticipante.equipo_nombre} (${selectedParticipante.nombre}) [Manual]`,
        referencia: nuevaPolla.id,
      });
      if (ingresoErr) throw ingresoErr;

      // 3) Notification
      await supabase.from("notificaciones").insert({
        equipo_id: selectedParticipante.equipo_id,
        tipo: "exito_polla",
        titulo: "¡Polla agregada!",
        mensaje: `Se agregó manualmente la polla "${selectedPolla.nombre}" a tu equipo.`,
      });

      toast.success("Polla agregada y registrada en ingresos");
      onSuccess?.();
      handleClose(false);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || "Error al agregar la polla");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Agregar Polla Manualmente</DialogTitle>
          <DialogDescription>
            Busca un participante del torneo, elige la polla y confirma. Se creará el ingreso automáticamente.
          </DialogDescription>
        </DialogHeader>

        {!effectiveTorneoId ? (
          <div className="py-8 text-center text-muted-foreground">
            No hay torneo activo seleccionado.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Step 1: Participant search */}
            <div className="space-y-2">
              <Label>1. Selecciona un participante</Label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nombre o equipo..."
                  className="pl-8"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <ScrollArea className="h-48 rounded-md border">
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredParticipantes.length === 0 ? (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    No se encontraron participantes
                  </div>
                ) : (
                  <div className="divide-y">
                    {filteredParticipantes.map((p) => {
                      const isSelected = selectedParticipante?.id === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedParticipante(p);
                            setSelectedPollaId(null);
                          }}
                          className={`w-full text-left px-3 py-2 hover:bg-muted/50 transition-colors flex items-center justify-between ${
                            isSelected ? "bg-muted" : ""
                          }`}
                        >
                          <div>
                            <p className="font-medium text-sm">{p.nombre}</p>
                            <p className="text-xs text-muted-foreground">{p.equipo_nombre}</p>
                          </div>
                          {isSelected && <Check className="h-4 w-4 text-primary" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Step 2: Polla selection */}
            {selectedParticipante && (
              <div className="space-y-2">
                <Label>2. Selecciona la polla</Label>
                {pollasDisponibles.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No hay pollas disponibles para esta modalidad.</p>
                ) : (
                  <div className="grid gap-2">
                    {pollasDisponibles.map((p) => {
                      const isSelected = selectedPollaId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={p.ya_inscrito}
                          onClick={() => setSelectedPollaId(p.id)}
                          className={`text-left rounded-md border p-3 transition-colors ${
                            p.ya_inscrito
                              ? "opacity-50 cursor-not-allowed bg-muted/30"
                              : isSelected
                              ? "border-primary bg-primary/5"
                              : "hover:bg-muted/50"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-sm">{p.nombre}</p>
                              {p.modalidad && (
                                <Badge variant="outline" className="text-xs mt-1">
                                  {p.modalidad}
                                </Badge>
                              )}
                              {p.ya_inscrito && (
                                <p className="text-xs text-muted-foreground mt-1">Ya inscrito</p>
                              )}
                            </div>
                            <span className="font-bold">{formatCurrency(p.monto)}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Summary */}
            {selectedParticipante && selectedPolla && (
              <div className="rounded-md border bg-muted/30 p-3 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Participante:</span>
                  <span className="font-medium">{selectedParticipante.nombre}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Equipo:</span>
                  <span className="font-medium">{selectedParticipante.equipo_nombre}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Polla:</span>
                  <span className="font-medium">{selectedPolla.nombre}</span>
                </div>
                <div className="flex justify-between border-t pt-1">
                  <span className="font-semibold">Monto a registrar:</span>
                  <span className="font-bold">{formatCurrency(selectedPolla.monto)}</span>
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!selectedParticipante || !selectedPolla || saving}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Plus className="h-4 w-4 mr-2" />
            )}
            Confirmar y registrar ingreso
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
