import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Trophy, RefreshCw, CheckCircle2, ChevronUp, ChevronDown, Minus, Sparkles, AlertTriangle, Undo2,
} from "lucide-react";
import { MarlinLeaderboardPreview } from "@/components/jueceo/MarlinLeaderboardPreview";
import { notificarEquipos } from "@/lib/notificarEquipo";

interface Props {
  torneoId: string;
  isJuez: boolean;
  modalidad?: string;
}

type CapturaRow = {
  id: string;
  equipo_id: string;
  participante_id: string | null;
  estado: string;
  puntos: number | null;
  especie: string;
  tipo: string;
  hora_captura: string | null;
  created_at: string;
  equipo: { id: string; nombre: string; logo_url: string | null } | null;
};

type RankRow = {
  equipo_id: string;
  nombre: string;
  logo_url: string | null;
  puntos: number;
  capturas: number;
  primera_hora: string | null;
  capturas_ids: string[];
  pendientes_ids: string[];
};

function buildRanking(capturas: CapturaRow[]): RankRow[] {
  const map = new Map<string, RankRow>();
  for (const c of capturas) {
    if (!c.equipo) continue;
    const id = c.equipo.id;
    if (!map.has(id)) {
      map.set(id, {
        equipo_id: id,
        nombre: c.equipo.nombre,
        logo_url: c.equipo.logo_url,
        puntos: 0,
        capturas: 0,
        primera_hora: null,
        capturas_ids: [],
        pendientes_ids: [],
      });
    }
    const row = map.get(id);
    if (!row) continue;
    row.puntos += c.puntos || 0;
    row.capturas += 1;
    row.capturas_ids.push(c.id);
    if (c.estado === "PENDIENTE_PUBLICACION") row.pendientes_ids.push(c.id);
    const hora = c.hora_captura || c.created_at;
    if (hora && (!row.primera_hora || hora < row.primera_hora)) row.primera_hora = hora;
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.puntos !== a.puntos) return b.puntos - a.puntos;
    if (!a.primera_hora) return 1;
    if (!b.primera_hora) return -1;
    return a.primera_hora.localeCompare(b.primera_hora);
  });
}

export function LeaderboardPreview({ torneoId, isJuez, modalidad }: Props) {
  if (modalidad === "MARLIN") {
    return <MarlinLeaderboardPreview torneoId={torneoId} isJuez={isJuez} />;
  }
  return <StandardLeaderboardPreview torneoId={torneoId} isJuez={isJuez} />;
}

function StandardLeaderboardPreview({ torneoId, isJuez }: Omit<Props, "modalidad">) {
  const [capturas, setCapturas] = useState<CapturaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [despublicarId, setDespublicarId] = useState<string | null>(null);
  const [motivoDespublicar, setMotivoDespublicar] = useState("");

  const fetchData = async () => {
    if (!torneoId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("capturas")
      .select(`
        id, equipo_id, participante_id, estado, puntos, especie, tipo,
        hora_captura, created_at,
        equipo:equipos!equipo_id ( id, nombre, logo_url )
      `)
      .eq("torneo_id", torneoId)
      .in("estado", ["PUBLICADO", "PENDIENTE_PUBLICACION"]);
    if (error) toast.error("Error al cargar capturas");
    setCapturas((data as any) || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [torneoId]);

  useEffect(() => {
    if (!torneoId) return;
    const ch = supabase
      .channel(`preview-${torneoId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "capturas" }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [torneoId]);

  const { publishedRanking, previewRanking, diffs, pendientesCount, pendientesIds } = useMemo(() => {
    const pub = capturas.filter(c => c.estado === "PUBLICADO");
    const all = capturas;
    const publishedRanking = buildRanking(pub);
    const previewRanking = buildRanking(all);
    const pubPosMap = new Map(publishedRanking.map((r, i) => [r.equipo_id, i + 1]));
    const diffs = new Map<string, { prev: number | null; curr: number; delta: number }>();
    previewRanking.forEach((r, i) => {
      const prev = pubPosMap.get(r.equipo_id) ?? null;
      const curr = i + 1;
      const delta = prev == null ? Number.POSITIVE_INFINITY : prev - curr;
      diffs.set(r.equipo_id, { prev, curr, delta });
    });
    const pendientesIds = all.filter(c => c.estado === "PENDIENTE_PUBLICACION").map(c => c.id);
    return { publishedRanking, previewRanking, diffs, pendientesCount: pendientesIds.length, pendientesIds };
  }, [capturas]);

  const autorizar = async (ids: string[]) => {
    if (ids.length === 0) return;
    setWorking(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error: upErr } = await supabase
        .from("capturas")
        .update({ estado: "PUBLICADO" })
        .in("id", ids)
        .eq("estado", "PENDIENTE_PUBLICACION");
      if (upErr) throw upErr;

      const { error: insErr } = await supabase
        .from("leaderboard_publicado")
        .insert(ids.map(captura_id => ({ captura_id })));
      if (insErr) throw insErr;

      await supabase.from("audit_log").insert({
        accion: "AUTORIZAR_PUBLICACION_LEADERBOARD",
        entidad: "capturas",
        entidad_id: ids.length === 1 ? ids[0] : "BATCH",
        actor_id: user?.id,
        detalles_json: { captura_ids: ids, total: ids.length, torneo_id: torneoId },
      });

      // Notificar a los equipos afectados (campanita + push)
      const equiposNotif = new Set<string>();
      capturas.forEach(c => { if (ids.includes(c.id) && c.equipo) equiposNotif.add(c.equipo.id); });
      const fallidos = await notificarEquipos(Array.from(equiposNotif).map(equipoId => ({
        equipoId,
        tipo: "exito_captura",
        titulo: "¡Capturas publicadas en el leaderboard!",
        mensaje: "El juez autorizó la actualización del leaderboard. Revisa tu posición.",
      })));
      if (fallidos > 0) toast.error(`No se pudo avisar a ${fallidos} equipo(s)`);

      toast.success(`${ids.length} captura(s) publicada(s) en el leaderboard`);

      await fetchData();
    } catch (e: any) {
      toast.error(e.message || "Error al autorizar publicación");
    } finally {
      setWorking(false);
    }
  };

  const despublicar = async () => {
    if (!despublicarId || motivoDespublicar.trim().length < 3) {
      toast.error("Indica un motivo");
      return;
    }
    setWorking(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error: upErr } = await supabase
        .from("capturas")
        .update({ estado: "REPORTADO", comentario_juez: null })
        .eq("id", despublicarId);
      if (upErr) throw upErr;
      await supabase.from("leaderboard_publicado").delete().eq("captura_id", despublicarId);
      await supabase.from("audit_log").insert({
        accion: "DESPUBLICAR_CAPTURA",
        entidad: "capturas",
        entidad_id: despublicarId,
        actor_id: user?.id,
        detalles_json: { motivo: motivoDespublicar.trim(), torneo_id: torneoId },
      });
      const cap = capturas.find(c => c.id === despublicarId);
      const fallidos = await notificarEquipos([{
        equipoId: cap?.equipo?.id,
        tipo: "despublicacion_captura",
        titulo: "Una captura salió del leaderboard",
        mensaje: `Tu captura${cap ? ` de ${cap.especie}` : ""} volvió a revisión. Motivo: ${motivoDespublicar.trim()}`,
      }]);
      if (fallidos > 0) toast.error("No se pudo avisar al equipo");
      toast.success("Captura devuelta a Pendientes para nueva revisión");
      setDespublicarId(null);
      setMotivoDespublicar("");
      await fetchData();
    } catch (e: any) {
      toast.error(e.message || "Error al despublicar");
    } finally {
      setWorking(false);
    }
  };

  const renderDelta = (equipo_id: string) => {
    const d = diffs.get(equipo_id);
    if (!d) return null;
    if (d.prev === null) {
      return <Badge className="bg-amber-500 text-white gap-1"><Sparkles className="h-3 w-3" />NUEVO</Badge>;
    }
    if (d.delta > 0) {
      return <span className="inline-flex items-center text-success text-xs font-semibold"><ChevronUp className="h-4 w-4" />{d.delta}</span>;
    }
    if (d.delta < 0) {
      return <span className="inline-flex items-center text-destructive text-xs font-semibold"><ChevronDown className="h-4 w-4" />{Math.abs(d.delta)}</span>;
    }
    return <span className="inline-flex items-center text-muted-foreground text-xs"><Minus className="h-4 w-4" /></span>;
  };

  if (loading) return <p className="text-muted-foreground text-center py-8">Cargando vista previa…</p>;

  return (
    <div className="space-y-4">
      <Card className={pendientesCount > 0 ? "border-warning bg-warning/5" : ""}>
        <CardContent className="py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-3">
            {pendientesCount > 0 ? (
              <AlertTriangle className="h-5 w-5 text-warning" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-success" />
            )}
            <div>
              <p className="font-semibold">
                {pendientesCount > 0
                  ? `${pendientesCount} captura(s) pendiente(s) de autorización`
                  : "No hay capturas pendientes. El leaderboard está al día."}
              </p>
              <p className="text-xs text-muted-foreground">
                Verifica que el ranking previsto sea correcto antes de publicar.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchData} disabled={working}>
              <RefreshCw className="h-4 w-4 mr-2" />Refrescar
            </Button>
            {isJuez && pendientesCount > 0 && (
              <Button onClick={() => autorizar(pendientesIds)} disabled={working}>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Autorizar y publicar todas ({pendientesCount})
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            Leaderboard previsto (publicado + pendiente)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {previewRanking.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Sin capturas validadas todavía.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">#</TableHead>
                  <TableHead>Equipo</TableHead>
                  <TableHead className="text-center">Cambio</TableHead>
                  <TableHead className="text-right">Capturas</TableHead>
                  <TableHead className="text-right">Puntos</TableHead>
                  <TableHead>Estado</TableHead>
                  {isJuez && <TableHead className="text-right">Acciones</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewRanking.map((r, i) => {
                  const hasPendientes = r.pendientes_ids.length > 0;
                  return (
                    <TableRow key={r.equipo_id} className={hasPendientes ? "bg-warning/10" : ""}>
                      <TableCell className="font-bold text-lg">{i + 1}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{r.nombre}</span>
                          {hasPendientes && (
                            <Badge variant="outline" className="border-warning text-warning text-xs">
                              {r.pendientes_ids.length} pendiente(s)
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">{renderDelta(r.equipo_id)}</TableCell>
                      <TableCell className="text-right">{r.capturas}</TableCell>
                      <TableCell className="text-right font-bold text-primary">{r.puntos}</TableCell>
                      <TableCell>
                        {hasPendientes ? (
                          <Badge className="bg-warning text-warning-foreground">Pendiente</Badge>
                        ) : (
                          <Badge variant="secondary">Publicado</Badge>
                        )}
                      </TableCell>
                      {isJuez && (
                        <TableCell className="text-right">
                          {hasPendientes && (
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => autorizar(r.pendientes_ids)}
                              disabled={working}
                            >
                              Autorizar ({r.pendientes_ids.length})
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {isJuez && publishedRanking.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Capturas publicadas (revertir si fue un error)</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Equipo</TableHead>
                  <TableHead>Especie</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Pts</TableHead>
                  <TableHead className="text-right">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {capturas.filter(c => c.estado === "PUBLICADO").map(c => (
                  <TableRow key={c.id}>
                    <TableCell>{c.equipo?.nombre || "—"}</TableCell>
                    <TableCell>{c.especie}</TableCell>
                    <TableCell><Badge variant="outline">{c.tipo}</Badge></TableCell>
                    <TableCell className="text-right font-semibold">{c.puntos ?? 0}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => setDespublicarId(c.id)}>
                        <Undo2 className="h-3 w-3 mr-1" />Despublicar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!despublicarId} onOpenChange={(o) => { if (!o) { setDespublicarId(null); setMotivoDespublicar(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Despublicar captura</DialogTitle>
            <DialogDescription>
              La captura volverá a la cola de pendientes y dejará de contar en el leaderboard público hasta que la vuelvas a autorizar.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Motivo (obligatorio)…"
            value={motivoDespublicar}
            onChange={e => setMotivoDespublicar(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDespublicarId(null); setMotivoDespublicar(""); }}>Cancelar</Button>
            <Button variant="destructive" onClick={despublicar} disabled={working || motivoDespublicar.trim().length < 3}>
              Despublicar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
