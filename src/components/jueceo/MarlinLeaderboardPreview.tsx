import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, CheckCircle2, Fish, Pencil, RefreshCw, Scale, Trophy, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { getMarlinPesoKg, isEspecieVarias, isMarlinAzul } from "@/lib/marlinRanking";
import { notificarEquipos } from "@/lib/notificarEquipo";
import { CapturaEditDialog } from "@/components/jueceo/CapturaEditDialog";

type Capture = {
  id: string;
  equipo_id: string;
  estado: string;
  puntos: number | null;
  especie: string;
  tipo: string;
  peso_kg: number | null;
  peso_lb: number | null;
  largo_cm: number | null;
  contorno_cm: number | null;
  longitud_in: number | null;
  hora_captura: string | null;
  created_at: string;
  equipo: { id: string; nombre: string } | null;
};

interface Props {
  torneoId: string;
  isJuez: boolean;
}

const captureTime = (capture: Capture) => capture.hora_captura || capture.created_at;

export function MarlinLeaderboardPreview({ torneoId, isJuez }: Props) {
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [unpublishTarget, setUnpublishTarget] = useState<Capture | null>(null);
  const [motivo, setMotivo] = useState("");
  const [editTarget, setEditTarget] = useState<Capture | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("capturas")
      .select("id, equipo_id, estado, puntos, especie, tipo, peso_kg, peso_lb, largo_cm, contorno_cm, longitud_in, hora_captura, created_at, equipo:equipos!equipo_id(id,nombre)")
      .eq("torneo_id", torneoId)
      .in("estado", ["PUBLICADO", "PENDIENTE_PUBLICACION"]);
    if (error) toast.error("Error al cargar capturas");
    setCaptures((data as unknown as Capture[]) || []);
    setLoading(false);
  }, [torneoId]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  useEffect(() => {
    const channel = supabase
      .channel(`marlin-preview-${torneoId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "capturas", filter: `torneo_id=eq.${torneoId}` }, fetchData)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [fetchData, torneoId]);

  const { marlines, releases, otherSpecies, pendingIds } = useMemo(() => {
    const marlines = captures
      .filter((capture) => capture.tipo === "PESAJE" && isMarlinAzul(capture.especie))
      .map((capture) => ({ ...capture, kg: getMarlinPesoKg(capture) }))
      .filter((capture) => capture.kg > 0)
      .sort((a, b) => b.kg - a.kg || captureTime(a).localeCompare(captureTime(b)));
    const releases = captures
      .filter((capture) => capture.tipo === "LIBERACION")
      .sort((a, b) => Number(b.puntos || 0) - Number(a.puntos || 0) || captureTime(a).localeCompare(captureTime(b)));
    const otherSpecies = captures
      .filter((capture) => capture.tipo === "PESAJE" && isEspecieVarias(capture.especie))
      .map((capture) => ({ ...capture, kg: getMarlinPesoKg(capture) }))
      .filter((capture) => capture.kg > 0)
      .sort((a, b) => b.kg - a.kg || captureTime(a).localeCompare(captureTime(b)));
    const pendingIds = captures.filter((capture) => capture.estado === "PENDIENTE_PUBLICACION").map((capture) => capture.id);
    return { marlines, releases, otherSpecies, pendingIds };
  }, [captures]);

  const authorize = async (ids: string[]) => {
    if (ids.length === 0) return;
    setWorking(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("capturas")
        .update({ estado: "PUBLICADO" })
        .in("id", ids)
        .eq("estado", "PENDIENTE_PUBLICACION");
      if (error) throw error;
      const { error: historyError } = await supabase
        .from("leaderboard_publicado")
        .insert(ids.map((captura_id) => ({ captura_id })));
      if (historyError) throw historyError;

      await supabase.from("audit_log").insert({
        accion: "AUTORIZAR_PUBLICACION_LEADERBOARD",
        entidad: "capturas",
        entidad_id: ids.length === 1 ? ids[0] : "BATCH",
        actor_id: user?.id,
        detalles_json: { captura_ids: ids, total: ids.length, torneo_id: torneoId },
      });

      const equiposAfectados = Array.from(
        new Set(captures.filter((c) => ids.includes(c.id)).map((c) => c.equipo_id)),
      );
      const fallidos = await notificarEquipos(equiposAfectados.map((equipoId) => ({
        equipoId,
        tipo: "exito_captura",
        titulo: "¡Captura publicada en el leaderboard!",
        mensaje: "El juez autorizó la publicación de tu captura. Revisa tu posición en el leaderboard.",
      })));

      toast.success(`${ids.length} captura(s) publicadas`);
      if (fallidos > 0) toast.error(`No se pudo avisar a ${fallidos} equipo(s)`);
      await fetchData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al publicar capturas");
    } finally {
      setWorking(false);
    }
  };

  const unpublish = async () => {
    if (!unpublishTarget || motivo.trim().length < 3) {
      toast.error("Indica un motivo");
      return;
    }
    setWorking(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("capturas")
        .update({ estado: "REPORTADO", comentario_juez: null })
        .eq("id", unpublishTarget.id);
      if (error) throw error;
      await supabase.from("leaderboard_publicado").delete().eq("captura_id", unpublishTarget.id);
      await supabase.from("audit_log").insert({
        accion: "DESPUBLICAR_CAPTURA",
        entidad: "capturas",
        entidad_id: unpublishTarget.id,
        actor_id: user?.id,
        detalles_json: { motivo: motivo.trim(), torneo_id: torneoId },
      });

      const errorAviso = await notificarEquipos([{
        equipoId: unpublishTarget.equipo_id,
        tipo: "despublicacion_captura",
        titulo: "Una captura salió del leaderboard",
        mensaje: `Tu captura de ${unpublishTarget.especie} volvió a revisión. Motivo: ${motivo.trim()}`,
      }]);

      toast.success("Captura devuelta a pendientes para nueva revisión");
      if (errorAviso > 0) toast.error("No se pudo avisar al equipo");
      setUnpublishTarget(null);
      setMotivo("");
      await fetchData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al despublicar");
    } finally {
      setWorking(false);
    }
  };

  if (loading) return <p className="py-8 text-center text-muted-foreground">Cargando vista previa…</p>;

  const statusBadge = (capture: Capture) => capture.estado === "PENDIENTE_PUBLICACION"
    ? <Badge className="bg-warning text-warning-foreground">Pendiente</Badge>
    : <Badge variant="secondary">Publicado</Badge>;

  const tableProps = {
    statusBadge,
    authorize: isJuez ? authorize : undefined,
    onEdit: isJuez ? (row: Capture) => setEditTarget(row) : undefined,
    onUnpublish: isJuez ? (row: Capture) => { setUnpublishTarget(row); setMotivo(""); } : undefined,
    working,
  };

  return (
    <div className="space-y-4">
      <Card className={pendingIds.length ? "border-warning bg-warning/5" : ""}>
        <CardContent className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            {pendingIds.length ? <AlertTriangle className="h-5 w-5 text-warning" /> : <CheckCircle2 className="h-5 w-5 text-success" />}
            <div>
              <p className="font-semibold">{pendingIds.length ? `${pendingIds.length} captura(s) pendiente(s) de autorización` : "El leaderboard está al día"}</p>
              <p className="text-xs text-muted-foreground">Los pesajes compiten por kg; solo las liberaciones generan puntos.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchData} disabled={working}><RefreshCw className="mr-2 h-4 w-4" />Refrescar</Button>
            {isJuez && pendingIds.length > 0 && <Button size="sm" onClick={() => authorize(pendingIds)} disabled={working}><CheckCircle2 className="mr-2 h-4 w-4" />Autorizar todas ({pendingIds.length})</Button>}
          </div>
        </CardContent>
      </Card>

      <RankingTable title="Leaderboard general previsto" icon={<Trophy className="h-5 w-5 text-primary" />} rows={marlines} valueLabel="Peso" value={(row) => `${(row.kg ?? 0).toFixed(1)} kg`} {...tableProps} />
      <RankingTable title="Especies varias" icon={<Fish className="h-5 w-5 text-primary" />} rows={otherSpecies} valueLabel="Peso" value={(row) => `${(row.kg ?? 0).toFixed(1)} kg`} {...tableProps} />
      <RankingTable title="Catch & release" icon={<Scale className="h-5 w-5 text-primary" />} rows={releases} valueLabel="Puntos" value={(row) => `${Number(row.puntos || 0)} pts`} {...tableProps} />

      <CapturaEditDialog
        captura={editTarget}
        equipoNombre={editTarget?.equipo?.nombre}
        modalidad="MARLIN"
        open={!!editTarget}
        onOpenChange={(o) => { if (!o) setEditTarget(null); }}
        onSuccess={fetchData}
      />

      <Dialog open={!!unpublishTarget} onOpenChange={(o) => { if (!o) { setUnpublishTarget(null); setMotivo(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Despublicar captura</DialogTitle>
            <DialogDescription>
              La captura saldrá del leaderboard y de las pollas, y volverá a la cola de pendientes hasta que la autorices de nuevo.
            </DialogDescription>
          </DialogHeader>
          <Textarea rows={3} placeholder="Motivo (obligatorio)…" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setUnpublishTarget(null); setMotivo(""); }}>Cancelar</Button>
            <Button variant="destructive" onClick={unpublish} disabled={working || motivo.trim().length < 3}>Despublicar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RankingTable({ title, icon, rows, valueLabel, value, statusBadge, authorize, onEdit, onUnpublish, working }: {
  title: string;
  icon: React.ReactNode;
  rows: Array<Capture & { kg?: number }>;
  valueLabel: string;
  value: (row: Capture & { kg?: number }) => string;
  statusBadge: (row: Capture) => React.ReactNode;
  authorize?: (ids: string[]) => Promise<void>;
  onEdit?: (row: Capture) => void;
  onUnpublish?: (row: Capture) => void;
  working: boolean;
}) {
  const showActions = !!(authorize || onEdit || onUnpublish);
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2">{icon}{title}</CardTitle></CardHeader>
      <CardContent>
        {rows.length === 0 ? <p className="py-6 text-center text-muted-foreground">Sin capturas en esta clasificación.</p> : (
          <Table>
            <TableHeader><TableRow><TableHead className="w-12">#</TableHead><TableHead>Equipo</TableHead><TableHead>Especie</TableHead><TableHead className="text-right">{valueLabel}</TableHead><TableHead>Estado</TableHead>{showActions && <TableHead className="text-right">Acciones</TableHead>}</TableRow></TableHeader>
            <TableBody>{rows.map((row, index) => <TableRow key={row.id} className={row.estado === "PENDIENTE_PUBLICACION" ? "bg-warning/10" : ""}>
              <TableCell className="font-bold">{index + 1}</TableCell><TableCell className="font-semibold">{row.equipo?.nombre || "—"}</TableCell><TableCell>{row.especie}</TableCell><TableCell className="text-right font-bold text-primary">{value(row)}</TableCell><TableCell>{statusBadge(row)}</TableCell>
              {showActions && (
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    {authorize && row.estado === "PENDIENTE_PUBLICACION" && <Button size="sm" onClick={() => authorize([row.id])} disabled={working}>Autorizar</Button>}
                    {onEdit && <Button size="sm" variant="outline" onClick={() => onEdit(row)} disabled={working}><Pencil className="mr-1 h-3 w-3" />Editar</Button>}
                    {onUnpublish && row.estado === "PUBLICADO" && <Button size="sm" variant="outline" onClick={() => onUnpublish(row)} disabled={working}><Undo2 className="mr-1 h-3 w-3" />Despublicar</Button>}
                  </div>
                </TableCell>
              )}
            </TableRow>)}</TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
