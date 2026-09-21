import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  Image as ImageIcon,
  Video as VideoIcon,
  Download,
  Copy,
  ChevronLeft,
  ChevronRight,
  Trophy,
  Search,
  Loader2,
  Filter,
  X,
  CheckSquare,
  Square,
  Archive,
  ExternalLink,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

type Orden =
  | "recientes"
  | "antiguas"
  | "puntaje"
  | "equipo"
  | "especie";

type TipoMedia = "todos" | "image" | "video";

interface MediaRow {
  id: string;
  media_url: string;
  media_type: "image" | "video";
  original_filename: string | null;
  original_date: string | null;
  created_at: string;
  captura_id: string;
  // From join
  captura_estado: string;
  captura_especie: string;
  captura_tipo: string;
  captura_puntos: number | null;
  captura_peso_lb: number | null;
  captura_longitud_in: number | null;
  captura_created_at: string;
  torneo_id: string;
  torneo_nombre: string;
  torneo_modalidad: string;
  equipo_id: string;
  equipo_nombre: string;
  participante_id: string | null;
  participante_nombre: string;
  // Computed
  signedUrl?: string;
  isTopTen?: boolean;
}

const PAGE_SIZE = 24;

// In-memory signed URL cache
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

const STORAGE_BASE_URL = (() => {
  try {
    const url = (
      (import.meta as any)?.env?.VITE_SUPABASE_URL || ""
    ).replace(/\/$/, "");
    return url ? `${url}/storage/v1` : "";
  } catch {
    return "";
  }
})();

function normalizeSignedUrl(
  value: string | null | undefined,
): string | undefined {
  if (!value) return undefined;
  if (value.startsWith("http")) return value;
  if (value.startsWith("/") && STORAGE_BASE_URL) {
    return `${STORAGE_BASE_URL}${value}`;
  }
  if (STORAGE_BASE_URL) {
    return `${STORAGE_BASE_URL}/${value.replace(/^\/+/, "")}`;
  }
  return value;
}

async function getSignedUrl(mediaUrl: string): Promise<string | undefined> {
  let filePath = mediaUrl;
  if (filePath.includes("/capturas/")) {
    filePath = filePath.split("/capturas/")[1] || filePath;
  }
  if (filePath.startsWith("http") && filePath.includes("token=")) {
    return filePath;
  }

  const cached = signedUrlCache.get(filePath);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const { data, error } = await supabase.storage
    .from("capturas")
    .createSignedUrl(filePath, 3600);
  if (error || !data) {
    console.error("Signed URL error:", error);
    return undefined;
  }
  const raw =
    (data as any)?.signedUrl ?? (data as any)?.signedURL ?? undefined;
  const finalUrl = normalizeSignedUrl(raw);
  if (!finalUrl) {
    console.error("Signed URL response missing url", data);
    return undefined;
  }
  signedUrlCache.set(filePath, {
    url: finalUrl,
    expiresAt: Date.now() + 50 * 60 * 1000,
  });
  return finalUrl;
}

export function MediaGallery() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<MediaRow[]>([]);
  const [torneos, setTorneos] = useState<
    { id: string; nombre: string; modalidad: string }[]
  >([]);
  const [equipos, setEquipos] = useState<{ id: string; nombre: string }[]>([]);
  const [especies, setEspecies] = useState<string[]>([]);

  // Filters & sort
  const [torneoFilter, setTorneoFilter] = useState<string>("todos");
  const [tipoFilter, setTipoFilter] = useState<TipoMedia>("todos");
  const [equipoSearch, setEquipoSearch] = useState<string>("");
  const [participanteSearch, setParticipanteSearch] = useState<string>("");
  const [especieFilter, setEspecieFilter] = useState<string>("todos");
  const [soloDestacadas, setSoloDestacadas] = useState(false);
  const [orden, setOrden] = useState<Orden>("recientes");
  const [page, setPage] = useState(1);

  // Lightbox
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  // Descargas
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadPct, setDownloadPct] = useState(0);
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number } | null>(null);
  const zipCancelRef = useRef(false);
  // Track media that failed to render
  const [failedMedia, setFailedMedia] = useState<Set<string>>(new Set());

  const markFailed = (id: string) =>
    setFailedMedia((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      // Step 1: media + capturas (this single embed works because captura_media.captura_id is a real FK)
      const { data: mediaData, error: mediaError } = await supabase
        .from("captura_media")
        .select(
          `
          id,
          media_url,
          media_type,
          original_filename,
          original_date,
          created_at,
          captura_id,
          capturas!inner (
            id,
            estado,
            especie,
            tipo,
            puntos,
            peso_lb,
            longitud_in,
            created_at,
            torneo_id,
            equipo_id,
            participante_id
          )
        `,
        )
        .eq("capturas.estado", "PUBLICADO")
        .order("created_at", { ascending: false })
        .limit(1000);

      if (mediaError) throw mediaError;

      // Collect unique IDs
      const torneoIds = new Set<string>();
      const equipoIds = new Set<string>();
      const participanteIds = new Set<string>();
      (mediaData || []).forEach((m: any) => {
        const c = m.capturas;
        if (c?.torneo_id) torneoIds.add(c.torneo_id);
        if (c?.equipo_id) equipoIds.add(c.equipo_id);
        if (c?.participante_id) participanteIds.add(c.participante_id);
      });

      // Step 2: fetch reference data in parallel (flat queries — no embeds)
      const [torneosRes, equiposRes, participantesRes] = await Promise.all([
        torneoIds.size > 0
          ? supabase
              .from("torneos")
              .select("id, nombre, modalidad")
              .in("id", Array.from(torneoIds))
          : Promise.resolve({ data: [], error: null }),
        equipoIds.size > 0
          ? supabase
              .from("equipos")
              .select("id, nombre")
              .in("id", Array.from(equipoIds))
          : Promise.resolve({ data: [], error: null }),
        participanteIds.size > 0
          ? supabase
              .from("participantes")
              .select("id, nombre")
              .in("id", Array.from(participanteIds))
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (torneosRes.error) console.warn("torneos error:", torneosRes.error);
      if (equiposRes.error) console.warn("equipos error:", equiposRes.error);
      if (participantesRes.error)
        console.warn("participantes error:", participantesRes.error);

      const torneoMap = new Map<string, { nombre: string; modalidad: string }>();
      (torneosRes.data || []).forEach((t: any) =>
        torneoMap.set(t.id, { nombre: t.nombre, modalidad: t.modalidad }),
      );
      const equipoMap = new Map<string, string>();
      (equiposRes.data || []).forEach((e: any) =>
        equipoMap.set(e.id, e.nombre),
      );
      const participanteMap = new Map<string, string>();
      (participantesRes.data || []).forEach((p: any) =>
        participanteMap.set(p.id, p.nombre),
      );

      // Step 3: build MediaRow array with joined info
      const rows: MediaRow[] = (mediaData || []).map((m: any) => {
        const c = m.capturas;
        const torneo = c?.torneo_id ? torneoMap.get(c.torneo_id) : undefined;
        return {
          id: m.id,
          media_url: m.media_url,
          media_type: (m.media_type?.startsWith("video") ? "video" : "image") as
            | "image"
            | "video",
          original_filename: m.original_filename,
          original_date: m.original_date,
          created_at: m.created_at,
          captura_id: m.captura_id,
          captura_estado: c?.estado || "",
          captura_especie: c?.especie || "—",
          captura_tipo: c?.tipo || "",
          captura_puntos: c?.puntos ?? 0,
          captura_peso_lb: c?.peso_lb ?? null,
          captura_longitud_in: c?.longitud_in ?? null,
          captura_created_at: c?.created_at || m.created_at,
          torneo_id: c?.torneo_id || "",
          torneo_nombre: torneo?.nombre || "—",
          torneo_modalidad: torneo?.modalidad || "",
          equipo_id: c?.equipo_id || "",
          equipo_nombre: c?.equipo_id ? equipoMap.get(c.equipo_id) || "—" : "—",
          participante_id: c?.participante_id || null,
          participante_nombre: c?.participante_id
            ? participanteMap.get(c.participante_id) || ""
            : "",
        };
      });

      // Compute "top 10" per torneo by puntaje
      const byTorneo = new Map<string, MediaRow[]>();
      rows.forEach((r) => {
        if (!byTorneo.has(r.torneo_id)) byTorneo.set(r.torneo_id, []);
        byTorneo.get(r.torneo_id)!.push(r);
      });
      byTorneo.forEach((list) => {
        const sorted = [...list].sort(
          (a, b) => (b.captura_puntos || 0) - (a.captura_puntos || 0),
        );
        const topIds = new Set(sorted.slice(0, 10).map((r) => r.captura_id));
        list.forEach((r) => {
          r.isTopTen = topIds.has(r.captura_id);
        });
      });

      setItems(rows);

      // Build filter options
      const torneosList = new Map<string, { nombre: string; modalidad: string }>();
      const equiposList = new Map<string, string>();
      const especiesSet = new Set<string>();
      rows.forEach((r) => {
        if (r.torneo_id) {
          torneosList.set(r.torneo_id, {
            nombre: r.torneo_nombre,
            modalidad: r.torneo_modalidad,
          });
        }
        if (r.equipo_id) equiposList.set(r.equipo_id, r.equipo_nombre);
        if (r.captura_especie) especiesSet.add(r.captura_especie);
      });
      setTorneos(
        Array.from(torneosList.entries()).map(([id, torneo]) => ({
          id,
          ...torneo,
        })),
      );
      setEquipos(
        Array.from(equiposList.entries())
          .map(([id, nombre]) => ({ id, nombre }))
          .sort((a, b) => a.nombre.localeCompare(b.nombre)),
      );
      setEspecies(Array.from(especiesSet).sort());
    } catch (e: any) {
      console.error("Error cargando galería:", e);
      toast.error(e.message || "Error cargando galería");
    } finally {
      setLoading(false);
    }
  }

  // Filtered & sorted
  const filtered = useMemo(() => {
    let arr = items.slice();

    if (torneoFilter !== "todos") {
      arr = arr.filter((r) => r.torneo_id === torneoFilter);
    }
    if (tipoFilter !== "todos") {
      arr = arr.filter((r) => r.media_type === tipoFilter);
    }
    if (equipoSearch.trim()) {
      const q = equipoSearch.trim().toLowerCase();
      arr = arr.filter((r) => r.equipo_nombre.toLowerCase().includes(q));
    }
    if (participanteSearch.trim()) {
      const q = participanteSearch.trim().toLowerCase();
      arr = arr.filter((r) => r.participante_nombre.toLowerCase().includes(q));
    }
    if (especieFilter !== "todos") {
      arr = arr.filter((r) => r.captura_especie === especieFilter);
    }
    if (soloDestacadas) {
      arr = arr.filter((r) => r.isTopTen);
    }

    switch (orden) {
      case "recientes":
        arr.sort((a, b) => {
          const da = new Date(a.original_date || a.created_at).getTime();
          const db = new Date(b.original_date || b.created_at).getTime();
          return db - da;
        });
        break;
      case "antiguas":
        arr.sort((a, b) => {
          const da = new Date(a.original_date || a.created_at).getTime();
          const db = new Date(b.original_date || b.created_at).getTime();
          return da - db;
        });
        break;
      case "puntaje":
        arr.sort(
          (a, b) => (b.captura_puntos || 0) - (a.captura_puntos || 0),
        );
        break;
      case "equipo":
        arr.sort((a, b) => a.equipo_nombre.localeCompare(b.equipo_nombre));
        break;
      case "especie":
        arr.sort((a, b) => a.captura_especie.localeCompare(b.captura_especie));
        break;
    }

    return arr;
  }, [items, torneoFilter, tipoFilter, equipoSearch, participanteSearch, especieFilter, soloDestacadas, orden]);

  // Reset page on filter change
  useEffect(() => {
    setPage(1);
  }, [torneoFilter, tipoFilter, equipoSearch, participanteSearch, especieFilter, soloDestacadas, orden]);

  const visible = filtered.slice(0, page * PAGE_SIZE);
  const hasMore = visible.length < filtered.length;

  // Generate signed URLs for visible items
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const toSign = visible.filter((v) => !v.signedUrl);
      if (toSign.length === 0) return;
      const updates = await Promise.all(
        toSign.map(async (v) => ({
          id: v.id,
          url: await getSignedUrl(v.media_url),
        })),
      );
      if (cancelled) return;
      setItems((prev) =>
        prev.map((p) => {
          const u = updates.find((x) => x.id === p.id);
          return u?.url ? { ...p, signedUrl: u.url } : p;
        }),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [visible.length]);

  const clearFilters = () => {
    setTorneoFilter("todos");
    setTipoFilter("todos");
    setEquipoSearch("");
    setParticipanteSearch("");
    setEspecieFilter("todos");
    setSoloDestacadas(false);
    setOrden("recientes");
  };

  const isJuniorTorneo = (modalidad?: string | null, nombre?: string | null) => {
    const value = `${modalidad || ""} ${nombre || ""}`.toUpperCase();
    return value.includes("JUNIOR") || /\bJR\b/.test(value);
  };

  // Mostrar buscador de participante cuando el contexto visible es JUNIOR
  const showParticipanteSearch = useMemo(() => {
    if (torneoFilter !== "todos") {
      const torneo = torneos.find((t) => t.id === torneoFilter);
      const item = items.find((i) => i.torneo_id === torneoFilter);
      return isJuniorTorneo(
        torneo?.modalidad || item?.torneo_modalidad,
        torneo?.nombre || item?.torneo_nombre,
      );
    }

    const modalidadesVisibles = new Set(
      items.map((i) =>
        isJuniorTorneo(i.torneo_modalidad, i.torneo_nombre) ? "JUNIOR" : "OTRO",
      ),
    );
    return modalidadesVisibles.size === 1 && modalidadesVisibles.has("JUNIOR");
  }, [items, torneos, torneoFilter]);

  useEffect(() => {
    if (showParticipanteSearch) {
      setEquipoSearch("");
    } else {
      setParticipanteSearch("");
    }
  }, [showParticipanteSearch]);

  // Build participants list for datalist (filtered by torneo if selected)
  const participantesList = useMemo(() => {
    const set = new Map<string, string>();
    items.forEach((r) => {
      if (!r.participante_nombre) return;
      if (r.torneo_modalidad !== "JUNIOR") return;
      if (torneoFilter !== "todos" && r.torneo_id !== torneoFilter) return;
      if (r.participante_id) set.set(r.participante_id, r.participante_nombre);
    });
    return Array.from(set.values()).sort((a, b) => a.localeCompare(b));
  }, [items, torneoFilter]);

  const slugify = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "archivo";

  const buildFileName = (item: MediaRow) => {
    if (item.original_filename) return item.original_filename;
    const ext = item.media_type === "video" ? "mp4" : "jpg";
    const fecha = format(
      new Date(item.original_date || item.captura_created_at),
      "ddMMMyy-HHmm",
      { locale: es },
    );
    return `${slugify(item.equipo_nombre)}_${slugify(item.captura_especie)}_${fecha}_${item.id.slice(0, 6)}.${ext}`;
  };

  // Descarga con progreso; devuelve el Blob (o lanza error)
  const fetchWithProgress = async (
    url: string,
    onPct: (pct: number) => void,
    isCancelled?: () => boolean,
  ): Promise<Blob> => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Error ${res.status} al descargar`);
    const total = Number(res.headers.get("content-length")) || 0;
    if (!res.body || !total) {
      const blob = await res.blob();
      onPct(100);
      return blob;
    }
    const reader = res.body.getReader();
    const chunks: BlobPart[] = [];
    let received = 0;
    for (;;) {
      if (isCancelled?.()) {
        await reader.cancel().catch(() => null);
        throw new Error("__cancelado__");
      }
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      onPct(Math.min(99, Math.round((received / total) * 100)));
    }
    onPct(100);
    return new Blob(chunks, {
      type: res.headers.get("content-type") || undefined,
    });
  };

  const saveBlob = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  const handleDownload = async (item: MediaRow) => {
    if (!item.signedUrl) {
      toast.error("El archivo aún se está cargando");
      return;
    }
    if (downloadingId) return;
    setDownloadingId(item.id);
    setDownloadPct(0);
    try {
      const blob = await fetchWithProgress(item.signedUrl, setDownloadPct);
      saveBlob(blob, buildFileName(item));
      toast.success("Descarga lista");
    } catch (e: any) {
      console.error("Error al descargar:", e);
      toast.error("No se pudo descargar directamente", {
        description: "Puedes abrir el archivo en una pestaña nueva y guardarlo desde ahí.",
        action: {
          label: "Abrir",
          onClick: () => window.open(item.signedUrl, "_blank"),
        },
        duration: 10000,
      });
    } finally {
      setDownloadingId(null);
      setDownloadPct(0);
    }
  };

  const ensureSignedUrl = async (item: MediaRow): Promise<string | undefined> =>
    item.signedUrl || (await getSignedUrl(item.media_url));

  const handleZipDownload = async (list: MediaRow[], etiqueta: string) => {
    if (zipProgress) return;
    if (list.length === 0) {
      toast.error("No hay archivos para descargar");
      return;
    }
    if (list.length > 50) {
      const ok = window.confirm(
        `Vas a descargar ${list.length} archivos en un ZIP. Puede tardar varios minutos según tu conexión. ¿Continuar?`,
      );
      if (!ok) return;
    }
    zipCancelRef.current = false;
    setZipProgress({ current: 0, total: list.length });
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const usedNames = new Set<string>();
      let agregados = 0;
      for (let i = 0; i < list.length; i++) {
        if (zipCancelRef.current) throw new Error("__cancelado__");
        const item = list[i];
        setZipProgress({ current: i + 1, total: list.length });
        const url = await ensureSignedUrl(item);
        if (!url) continue;
        const blob = await fetchWithProgress(url, () => {}, () => zipCancelRef.current);
        let name = buildFileName(item);
        while (usedNames.has(name)) name = name.replace(/(\.[^.]+)$/, `_${i}$1`);
        usedNames.add(name);
        zip.file(name, blob);
        agregados++;
      }
      if (agregados === 0) throw new Error("No se pudo descargar ningún archivo");
      const content = await zip.generateAsync(
        { type: "blob", compression: "STORE" },
        () => {},
      );
      const fecha = format(new Date(), "ddMMMyy-HHmm", { locale: es });
      saveBlob(content, `galeria_${slugify(etiqueta)}_${fecha}.zip`);
      toast.success(`ZIP listo con ${agregados} archivo(s)`);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (e: any) {
      if (e?.message === "__cancelado__") {
        toast.info("Descarga cancelada");
      } else {
        console.error("Error generando ZIP:", e);
        toast.error(e.message || "No se pudo generar el ZIP");
      }
    } finally {
      setZipProgress(null);
      zipCancelRef.current = false;
    }
  };

  const toggleSelected = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleCopyUrl = async (item: MediaRow) => {
    if (!item.signedUrl) return;
    try {
      await navigator.clipboard.writeText(item.signedUrl);
      toast.success("URL copiada (válida 1 hora)");
    } catch {
      toast.error("No se pudo copiar la URL");
    }
  };

  const lightboxItem = lightboxIndex !== null ? visible[lightboxIndex] : null;
  const goPrev = () =>
    setLightboxIndex((i) =>
      i === null ? null : (i - 1 + visible.length) % visible.length,
    );
  const goNext = () =>
    setLightboxIndex((i) =>
      i === null ? null : (i + 1) % visible.length,
    );

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Filter className="h-4 w-4" />
              Filtros y orden
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="gap-1"
            >
              <X className="h-3 w-3" />
              Limpiar
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Torneo */}
            <Select value={torneoFilter} onValueChange={setTorneoFilter}>
              <SelectTrigger>
                <Trophy className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Torneo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los torneos</SelectItem>
                {torneos.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Tipo */}
            <Select
              value={tipoFilter}
              onValueChange={(v) => setTipoFilter(v as TipoMedia)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Tipo de media" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Imágenes y videos</SelectItem>
                <SelectItem value="image">Solo imágenes</SelectItem>
                <SelectItem value="video">Solo videos</SelectItem>
              </SelectContent>
            </Select>

            {/* Especie */}
            <Select value={especieFilter} onValueChange={setEspecieFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Especie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas las especies</SelectItem>
                {especies.map((e) => (
                  <SelectItem key={e} value={e}>
                    {e}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Buscar: participante en JUNIOR, equipo en otras modalidades */}
            {showParticipanteSearch ? (
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar participante..."
                  value={participanteSearch}
                  onChange={(e) => setParticipanteSearch(e.target.value)}
                  className="pl-8"
                  list="participantes-list"
                />
                <datalist id="participantes-list">
                  {participantesList.map((nombre) => (
                    <option key={nombre} value={nombre} />
                  ))}
                </datalist>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar equipo..."
                  value={equipoSearch}
                  onChange={(e) => setEquipoSearch(e.target.value)}
                  className="pl-8"
                  list="equipos-list"
                />
                <datalist id="equipos-list">
                  {equipos.map((eq) => (
                    <option key={eq.id} value={eq.nombre} />
                  ))}
                </datalist>
              </div>
            )}

            {/* Orden */}
            <Select
              value={orden}
              onValueChange={(v) => setOrden(v as Orden)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Ordenar por" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recientes">Más recientes primero</SelectItem>
                <SelectItem value="antiguas">Más antiguas primero</SelectItem>
                <SelectItem value="puntaje">Mayor puntaje</SelectItem>
                <SelectItem value="equipo">Por equipo (A-Z)</SelectItem>
                <SelectItem value="especie">Por especie</SelectItem>
              </SelectContent>
            </Select>

            {/* Top 10 toggle */}
            <Button
              variant={soloDestacadas ? "default" : "outline"}
              onClick={() => setSoloDestacadas((v) => !v)}
              className="gap-2"
            >
              <Trophy className="h-4 w-4" />
              {soloDestacadas ? "Mostrando top 10" : "Solo destacadas (top 10)"}
            </Button>
          </div>

          <div className="text-sm text-muted-foreground">
            {loading
              ? "Cargando..."
              : `${filtered.length} ${filtered.length === 1 ? "archivo" : "archivos"} encontrados`}
          </div>
        </CardContent>
      </Card>

      {/* Barra de descarga */}
      <Card>
        <CardContent className="pt-4 pb-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={selectionMode ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setSelectionMode((v) => !v);
                setSelectedIds(new Set());
              }}
              className="gap-2"
              disabled={zipProgress !== null}
            >
              {selectionMode ? (
                <CheckSquare className="h-4 w-4" />
              ) : (
                <Square className="h-4 w-4" />
              )}
              {selectionMode ? "Salir de selección" : "Seleccionar"}
            </Button>
            {selectionMode && (
              <>
                <span className="text-sm text-muted-foreground">
                  {selectedIds.size} seleccionado(s)
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  disabled={selectedIds.size === 0 || zipProgress !== null}
                  onClick={() =>
                    handleZipDownload(
                      filtered.filter((f) => selectedIds.has(f.id)),
                      "seleccion",
                    )
                  }
                >
                  <Archive className="h-4 w-4" />
                  Descargar seleccionados (ZIP)
                </Button>
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              disabled={filtered.length === 0 || zipProgress !== null}
              onClick={() => handleZipDownload(filtered, "filtrados")}
            >
              <Download className="h-4 w-4" />
              Descargar todo lo filtrado (ZIP)
            </Button>
          </div>
          {zipProgress && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Preparando ZIP: archivo {zipProgress.current} de {zipProgress.total}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    zipCancelRef.current = true;
                  }}
                >
                  Cancelar
                </Button>
              </div>
              <Progress
                value={(zipProgress.current / zipProgress.total) * 100}
                className="h-2"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-lg" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            <ImageIcon className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p>No hay archivos que coincidan con los filtros</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {visible.map((item, idx) => (
              <button
                key={item.id}
                onClick={() =>
                  selectionMode ? toggleSelected(item.id) : setLightboxIndex(idx)
                }
                className="relative aspect-square bg-muted rounded-lg overflow-hidden group ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {(() => {
                  const isFailed = failedMedia.has(item.id);
                  if (isFailed) {
                    return (
                      <div className="w-full h-full flex flex-col items-center justify-center text-center text-muted-foreground gap-2 px-3">
                        {item.media_type === "video" ? (
                          <VideoIcon className="h-8 w-8 opacity-50" />
                        ) : (
                          <ImageIcon className="h-8 w-8 opacity-50" />
                        )}
                        <p className="text-[11px] leading-tight">
                          Vista previa no disponible
                        </p>
                      </div>
                    );
                  }
                  if (!item.signedUrl) {
                    return (
                      <div className="w-full h-full flex items-center justify-center">
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      </div>
                    );
                  }
                  if (item.media_type === "video") {
                    return (
                      <>
                        <video
                          src={`${item.signedUrl}#t=0.5`}
                          className="w-full h-full object-cover"
                          preload="metadata"
                          muted
                          playsInline
                          onError={() => markFailed(item.id)}
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="bg-black/50 rounded-full p-2">
                            <VideoIcon className="h-6 w-6 text-white" />
                          </div>
                        </div>
                      </>
                    );
                  }
                  return (
                    <img
                      src={item.signedUrl}
                      alt={item.captura_especie}
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      loading="lazy"
                      onError={() => markFailed(item.id)}
                    />
                  );
                })()}

                {/* Top-left badges */}
                <div className="absolute top-2 left-2 flex gap-1">
                  <Badge
                    variant="secondary"
                    className="h-6 px-1.5 text-[10px] gap-1"
                  >
                    {item.media_type === "video" ? (
                      <>
                        <VideoIcon className="h-3 w-3" /> Video
                      </>
                    ) : (
                      <>
                        <ImageIcon className="h-3 w-3" /> Foto
                      </>
                    )}
                  </Badge>
                  {item.isTopTen && (
                    <Badge className="h-6 px-1.5 text-[10px] gap-1 bg-warning text-warning-foreground">
                      <Trophy className="h-3 w-3" /> Top
                    </Badge>
                  )}
                </div>

                {/* Checkbox de selección */}
                {selectionMode && (
                  <div className="absolute top-2 right-2 z-10">
                    <div
                      className={`rounded-md p-1 ${
                        selectedIds.has(item.id)
                          ? "bg-primary text-primary-foreground"
                          : "bg-black/50"
                      }`}
                    >
                      <Checkbox
                        checked={selectedIds.has(item.id)}
                        className="pointer-events-none border-white data-[state=checked]:border-primary-foreground"
                      />
                    </div>
                  </div>
                )}
                {selectionMode && selectedIds.has(item.id) && (
                  <div className="absolute inset-0 rounded-lg ring-2 ring-primary pointer-events-none" />
                )}

                {/* Bottom overlay */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 text-left opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-xs font-semibold text-white truncate">
                    {item.equipo_nombre}
                  </p>
                  <p className="text-[10px] text-white/80 truncate">
                    {item.captura_especie} · {item.captura_puntos ?? 0} pts
                  </p>
                </div>
              </button>
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => setPage((p) => p + 1)}
              >
                Cargar más ({filtered.length - visible.length} restantes)
              </Button>
            </div>
          )}
        </>
      )}

      {/* Lightbox */}
      <Dialog
        open={lightboxItem !== null}
        onOpenChange={(open) => !open && setLightboxIndex(null)}
      >
        <DialogContent className="max-w-5xl p-0 overflow-hidden">
          {lightboxItem && (
            <>
              <DialogHeader className="px-6 pt-6">
                <DialogTitle className="flex items-center gap-2 flex-wrap">
                  {lightboxItem.equipo_nombre}
                  <Badge variant="outline">{lightboxItem.captura_especie}</Badge>
                  <Badge>{lightboxItem.captura_puntos ?? 0} pts</Badge>
                  {lightboxItem.isTopTen && (
                    <Badge className="bg-warning text-warning-foreground gap-1">
                      <Trophy className="h-3 w-3" /> Top 10
                    </Badge>
                  )}
                </DialogTitle>
              </DialogHeader>

              <div className="relative bg-black flex items-center justify-center min-h-[60vh]">
                {failedMedia.has(lightboxItem.id) ? (
                  <div className="flex flex-col items-center justify-center gap-3 text-white/80 px-6 text-center">
                    {lightboxItem.media_type === "video" ? (
                      <VideoIcon className="h-10 w-10 opacity-70" />
                    ) : (
                      <ImageIcon className="h-10 w-10 opacity-70" />
                    )}
                    <div>
                      <p className="text-sm">No se pudo mostrar este archivo en el navegador.</p>
                      <p className="text-xs text-white/60 mt-1">
                        Intenta descargarlo para verlo en tu dispositivo.
                      </p>
                    </div>
                  </div>
                ) : lightboxItem.signedUrl ? (
                  lightboxItem.media_type === "video" ? (
                    <video
                      src={lightboxItem.signedUrl}
                      controls
                      autoPlay
                      playsInline
                      className="max-h-[70vh] w-auto"
                      onError={() => markFailed(lightboxItem.id)}
                    />
                  ) : (
                    <img
                      src={lightboxItem.signedUrl}
                      alt={lightboxItem.captura_especie}
                      className="max-h-[70vh] w-auto object-contain"
                      onError={() => markFailed(lightboxItem.id)}
                    />
                  )
                ) : (
                  <Loader2 className="h-8 w-8 animate-spin text-white" />
                )}

                {/* Nav arrows */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={goPrev}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-white hover:bg-white/20"
                >
                  <ChevronLeft className="h-6 w-6" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={goNext}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-white hover:bg-white/20"
                >
                  <ChevronRight className="h-6 w-6" />
                </Button>
              </div>

              <div className="px-6 py-4 space-y-3 text-sm">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-muted-foreground">
                  <div>
                    <span className="block text-xs">Torneo</span>
                    <span className="text-foreground font-medium">
                      {lightboxItem.torneo_nombre}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs">Tipo</span>
                    <span className="text-foreground font-medium">
                      {lightboxItem.captura_tipo}
                    </span>
                  </div>
                  {lightboxItem.captura_peso_lb !== null && (
                    <div>
                      <span className="block text-xs">Peso</span>
                      <span className="text-foreground font-medium">
                        {lightboxItem.captura_peso_lb} lb
                      </span>
                    </div>
                  )}
                  {lightboxItem.captura_longitud_in !== null && (
                    <div>
                      <span className="block text-xs">Longitud</span>
                      <span className="text-foreground font-medium">
                        {lightboxItem.captura_longitud_in} in
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="block text-xs">Fecha</span>
                    <span className="text-foreground font-medium">
                      {format(
                        new Date(
                          lightboxItem.original_date ||
                            lightboxItem.captura_created_at,
                        ),
                        "dd MMM yyyy HH:mm",
                        { locale: es },
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t">
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => handleDownload(lightboxItem)}
                    disabled={downloadingId === lightboxItem.id}
                    className="gap-2"
                  >
                    {downloadingId === lightboxItem.id ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Descargando... {downloadPct}%
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        Descargar
                      </>
                    )}
                  </Button>
                  {lightboxItem.signedUrl && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(lightboxItem.signedUrl, "_blank")}
                      className="gap-2"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Abrir en pestaña
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyUrl(lightboxItem)}
                    className="gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copiar URL (1h)
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
