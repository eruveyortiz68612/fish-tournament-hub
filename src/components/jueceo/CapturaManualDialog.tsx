import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Loader2, AlertTriangle } from "lucide-react";
import { MultiMediaUploader, MediaFile } from "@/components/captura/MultiMediaUploader";
import { ESPECIES_JUNIOR, getPuntosJunior, esModalidadSabalo } from "@/lib/torneoConfig";
import {
  calcPesoSabaloKg,
  calcPuntosSabalo,
  medidasSabaloFueraDeRango,
  KG_TO_LB,
} from "@/lib/sabaloWeight";
import { getMarlinReleasePoints, normalizeMarlinSpecies } from "@/lib/marlinRanking";
import { equipoTienePollaCR, MENSAJE_SIN_POLLA_CR } from "@/lib/pollaCR";

interface CapturaManualDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  torneo: any;
  onSuccess: () => void;
}

type ParticipanteItem = {
  id: string;
  nombre: string;
  equipo_id: string;
  equipo_nombre: string;
  es_responsable?: boolean;
};

const calcularPuntosManual = (
  modalidad: string | undefined,
  especie: string,
  tipo: "PESAJE" | "LIBERACION",
  tag: boolean,
  pesoKgSabalo?: number,
  liberadoSabalo?: boolean,
): number => {
  if (modalidad === "JUNIOR") {
    return getPuntosJunior(especie);
  }
  if (esModalidadSabalo(modalidad)) {
    return calcPuntosSabalo(tipo, pesoKgSabalo ?? 0, tag, !!liberadoSabalo);
  }
  // MARLIN 2026
  if (tipo === "LIBERACION") {
    return getMarlinReleasePoints(especie, tag);
  }
  // PESAJE MARLIN: sin puntos, ranking por peso
  return 0;
};

// Devuelve la fecha/hora actual en formato `YYYY-MM-DDTHH:mm` (local) para
// inputs `datetime-local`.
const nowLocalDatetime = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function CapturaManualDialog({
  open,
  onOpenChange,
  torneo,
  onSuccess,
}: CapturaManualDialogProps) {
  const [loading, setLoading] = useState(false);
  const [loadingParticipantes, setLoadingParticipantes] = useState(false);
  const [participantes, setParticipantes] = useState<ParticipanteItem[]>([]);
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [formData, setFormData] = useState({
    participante_id: "",
    especie: "",
    tipo: "PESAJE" as "PESAJE" | "LIBERACION",
    peso_lb: "",
    longitud_in: "",
    largo_cm: "",
    contorno_cm: "",
    hora_captura: nowLocalDatetime(),
    tag: false,
    liberado: false,
    puntos: "",
    motivo: "",
  });

  const isJunior = torneo?.modalidad === "JUNIOR";
  const isSabalo = esModalidadSabalo(torneo?.modalidad);
  const isMarlin = torneo?.modalidad === "MARLIN";
  const [tienePollaCR, setTienePollaCR] = useState<boolean | null>(null);

  const selectedParticipante = participantes.find(
    (p) => p.id === formData.participante_id,
  );

  // ¿El equipo del participante seleccionado compró la polla Marlín C&R?
  const equipoSeleccionadoId = selectedParticipante?.equipo_id;
  useEffect(() => {
    if (!isMarlin) {
      setTienePollaCR(true);
      return;
    }
    if (!equipoSeleccionadoId || !torneo?.id) {
      setTienePollaCR(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const ok = await equipoTienePollaCR(equipoSeleccionadoId, torneo.id);
      if (cancelled) return;
      setTienePollaCR(ok);
      if (!ok) {
        setFormData((p) => (p.tipo === "LIBERACION" ? { ...p, tipo: "PESAJE", tag: false } : p));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [equipoSeleccionadoId, torneo?.id, isMarlin]);


  // Reset al cerrar
  useEffect(() => {
    if (!open) {
      mediaFiles.forEach((f) => URL.revokeObjectURL(f.preview));
      setMediaFiles([]);
      setFormData({
        participante_id: "",
        especie: isSabalo ? "Sábalo" : "",
        tipo: "PESAJE",
        peso_lb: "",
        longitud_in: "",
        largo_cm: "",
        contorno_cm: "",
        hora_captura: nowLocalDatetime(),
        tag: false,
        liberado: false,
        puntos: "",
        motivo: "",
      });
    } else if (isSabalo && !formData.especie) {
      setFormData((p) => ({ ...p, especie: "Sábalo", hora_captura: p.hora_captura || nowLocalDatetime() }));
    }
  }, [open, isSabalo]);

  // Cargar TODOS los participantes pagados del torneo activo (con su equipo)
  useEffect(() => {
    if (!open || !torneo?.id) return;
    (async () => {
      setLoadingParticipantes(true);
      try {
        const { data: inscripciones } = await supabase
          .from("inscripciones")
          .select("equipo_id, equipos(id, nombre)")
          .eq("torneo_id", torneo.id)
          .eq("estado_pago", "PAGADO");

        const equipoMap = new Map<string, string>();
        (inscripciones || []).forEach((i: any) => {
          if (i.equipos) equipoMap.set(i.equipos.id, i.equipos.nombre);
        });
        const equipoIds = Array.from(equipoMap.keys());
        if (equipoIds.length === 0) {
          setParticipantes([]);
          return;
        }

        const { data: parts } = await supabase
          .from("participantes")
          .select("id, nombre, equipo_id, estado_pago, es_responsable")
          .in("equipo_id", equipoIds)
          .eq("estado_pago", "PAGADO");

        // En MARLIN/JUNIOR el responsable no pesca; en SABALO sí (equipo individual).
        // Excepción: si un equipo no tiene ningún pescador registrado, se muestra
        // al responsable para que el equipo no desaparezca de la lista.
        const equiposConPescador = new Set(
          (parts || []).filter((p: any) => !p.es_responsable).map((p: any) => p.equipo_id),
        );
        const visibles = isSabalo
          ? parts || []
          : (parts || []).filter(
              (p: any) => !p.es_responsable || !equiposConPescador.has(p.equipo_id),
            );

        const items: ParticipanteItem[] = visibles
          .map((p: any) => ({
            id: p.id,
            nombre: p.nombre,
            equipo_id: p.equipo_id,
            equipo_nombre: equipoMap.get(p.equipo_id) || "—",
            es_responsable: !!p.es_responsable,
          }))
          .sort((a, b) =>
            a.equipo_nombre.localeCompare(b.equipo_nombre) ||
            a.nombre.localeCompare(b.nombre),
          );
        setParticipantes(items);
      } finally {
        setLoadingParticipantes(false);
      }
    })();
  }, [open, torneo?.id, isSabalo]);

  // Auto-calcular puntos
  // Peso calculado del sábalo (kg) — valor exacto, sin redondear
  const pesoKgSabalo =
    isSabalo &&
    formData.tipo === "PESAJE" &&
    formData.largo_cm &&
    formData.contorno_cm
      ? calcPesoSabaloKg(
          parseFloat(formData.largo_cm),
          parseFloat(formData.contorno_cm),
        )
      : 0;

  // Auto-calcular puntos
  useEffect(() => {
    if (!formData.especie) return;
    const calc = calcularPuntosManual(
      torneo?.modalidad,
      formData.especie,
      formData.tipo,
      formData.tag,
      pesoKgSabalo,
      formData.liberado,
    );
    setFormData((prev) => ({ ...prev, puntos: String(calc) }));
  }, [
    formData.especie,
    formData.tipo,
    formData.tag,
    formData.liberado,
    torneo?.modalidad,
    pesoKgSabalo,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!torneo) {
      toast.error("No hay torneo seleccionado");
      return;
    }
    if (!formData.participante_id || !selectedParticipante) {
      toast.error("Selecciona el participante");
      return;
    }
    if (!formData.especie) {
      toast.error("Especifica la especie");
      return;
    }
    if (!formData.motivo.trim()) {
      toast.error("Indica el motivo de la captura manual (auditoría)");
      return;
    }
    if (isMarlin && formData.tipo === "LIBERACION" && tienePollaCR === false) {
      toast.error(MENSAJE_SIN_POLLA_CR);
      return;
    }


    setLoading(true);
    let insertedCapturaId: string | null = null;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const equipoIdFinal = selectedParticipante.equipo_id;
      // En MARLIN/SABALO la captura es del equipo (no se asigna participante);
      // en JUNIOR sí se guarda el participante específico.
      const participanteIdFinal = isJunior ? formData.participante_id : null;

      // 1) Subir media (si hay)
      const uploadedFiles: { fileName: string; mediaFile: MediaFile }[] = [];
      const baseTs = Date.now();
      for (let i = 0; i < mediaFiles.length; i++) {
        const mf = mediaFiles[i];
        const ext = (mf.file.name.split(".").pop() || "bin").toLowerCase();
        const fileName = `${user.id}/manual_${baseTs}_${i}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("capturas")
          .upload(fileName, mf.file, { cacheControl: "3600", upsert: false });
        if (!upErr) {
          uploadedFiles.push({ fileName, mediaFile: mf });
        } else {
          console.warn("Error subiendo archivo manual:", upErr);
        }
      }

      // 2) Insertar captura directamente como PUBLICADO
      const puntosFinal = parseFloat(formData.puntos) || 0;
      const horaCapturaIso = formData.hora_captura
        ? new Date(formData.hora_captura).toISOString()
        : new Date().toISOString();

      const isMarlinPesaje =
        !isSabalo && !isJunior && formData.tipo === "PESAJE";
      const pesoMarlinKg = isMarlinPesaje && formData.peso_lb
        ? parseFloat(formData.peso_lb)
        : null;

      const insertPayload: any = {
        equipo_id: equipoIdFinal,
        torneo_id: torneo.id,
        especie: !isJunior && !isSabalo ? normalizeMarlinSpecies(formData.especie) : formData.especie,
        tipo: formData.tipo,
        // MARLIN pesaje 2026: el input "peso_lb" del form contiene kg → NO
        // guardar peso_lb; usar peso_kg abajo. Para JUNIOR / LIBERACION queda null.
        peso_lb: null,
        longitud_in: formData.longitud_in
          ? parseInt(formData.longitud_in)
          : null,
        tag: formData.tag,
        liberado: isSabalo && formData.tipo === "PESAJE" ? formData.liberado : false,
        puntos: puntosFinal,
        estado: "PENDIENTE_PUBLICACION",
        juez_id: user.id,
        participante_id: participanteIdFinal,
        hora_captura: horaCapturaIso,
      };

      if (isMarlinPesaje) {
        insertPayload.peso_kg = pesoMarlinKg;
        insertPayload.puntos = 0; // el leaderboard de Marlín es por kg, no por puntos
        insertPayload.largo_cm = parseFloat(formData.largo_cm) || null;
        insertPayload.contorno_cm = parseFloat(formData.contorno_cm) || null;
      }


      if (isSabalo && formData.tipo === "PESAJE") {
        const largo = parseFloat(formData.largo_cm) || 0;
        const contorno = parseFloat(formData.contorno_cm) || 0;
        insertPayload.largo_cm = largo || null;
        insertPayload.contorno_cm = contorno || null;
        insertPayload.peso_kg = pesoKgSabalo || null;
        // Respaldo interno en lb (no se muestra en UI Sábalo)
        insertPayload.peso_lb = pesoKgSabalo
          ? Math.round(pesoKgSabalo * KG_TO_LB)
          : null;
      }

      const { data: captura, error: capErr } = await supabase
        .from("capturas")
        .insert(insertPayload)
        .select()
        .single();

      if (capErr) {
        // rollback uploads
        await Promise.all(
          uploadedFiles.map((u) =>
            supabase.storage
              .from("capturas")
              .remove([u.fileName])
              .catch(() => null),
          ),
        );
        throw capErr;
      }
      insertedCapturaId = captura.id;

      // 3) Insertar captura_media
      for (const u of uploadedFiles) {
        await supabase.from("captura_media").insert({
          captura_id: captura.id,
          media_url: u.fileName,
          media_type: u.mediaFile.type,
          original_filename: u.mediaFile.file.name,
          file_size_bytes: u.mediaFile.file.size,
          original_date: u.mediaFile.originalDate?.toISOString() || null,
        });
      }

      // 4) NO publicar al leaderboard aquí: queda en cola PENDIENTE_PUBLICACION.
      //    El juez debe autorizarla desde "Vista previa Leaderboard".

      // 5) Audit log
      await supabase.from("audit_log").insert({
        accion: "CAPTURA_MANUAL_JUEZ",
        entidad: "capturas",
        entidad_id: captura.id,
        actor_id: user.id,
        detalles_json: {
          motivo: formData.motivo,
          equipo_id: equipoIdFinal,
          torneo_id: torneo.id,
          especie: formData.especie,
          puntos: puntosFinal,
          archivos_subidos: uploadedFiles.length,
        },
      });

      toast.success("Captura enviada a cola. Autorízala en 'Vista previa Leaderboard'.");
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error creando captura manual:", error);
      toast.error(error.message || "Error al crear la captura");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />
            Captura Manual (Juez)
          </DialogTitle>
          <DialogDescription>
            Registrar una captura directamente cuando hubo problemas técnicos
            (web/app) que impidieron al equipo reportarla. Quedará registrada
            en auditoría.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Participante (el equipo se infiere del participante) */}
          <div className="space-y-2">
            <Label>Participante *</Label>
            <Select
              value={formData.participante_id}
              onValueChange={(v) =>
                setFormData((p) => ({ ...p, participante_id: v }))
              }
              disabled={loadingParticipantes || participantes.length === 0}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    loadingParticipantes
                      ? "Cargando..."
                      : participantes.length === 0
                        ? "Sin participantes pagados"
                        : "Seleccionar participante"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {participantes.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nombre}{" "}
                    <span className="text-muted-foreground">
                      — {p.equipo_nombre}
                      {p.es_responsable ? " (responsable)" : ""}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedParticipante && (
              <p className="text-xs text-muted-foreground">
                Equipo: <span className="font-medium">{selectedParticipante.equipo_nombre}</span>
              </p>
            )}
          </div>

          {/* Tipo */}
          {!isJunior && (
            <div className="space-y-2">
              <Label>Tipo *</Label>
              <Select
                value={formData.tipo}
                onValueChange={(v: "PESAJE" | "LIBERACION") =>
                  setFormData((p) => ({ ...p, tipo: v }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PESAJE">Pesaje</SelectItem>
                  <SelectItem value="LIBERACION" disabled={isMarlin && tienePollaCR === false}>
                    Liberación
                  </SelectItem>
                </SelectContent>
              </Select>
              {isMarlin && tienePollaCR === false && (
                <p className="text-xs text-amber-600">{MENSAJE_SIN_POLLA_CR}</p>
              )}
            </div>
          )}


          {/* Especie */}
          <div className="space-y-2">
            <Label>Especie *</Label>
            {isJunior ? (
              <Select
                value={formData.especie}
                onValueChange={(v) =>
                  setFormData((p) => ({ ...p, especie: v }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar especie" />
                </SelectTrigger>
                <SelectContent>
                  {ESPECIES_JUNIOR.map((e) => (
                    <SelectItem key={e.especie} value={e.especie}>
                      {e.especie} ({e.puntos} pts)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : isSabalo ? (
              <Input value="Sábalo" disabled />
            ) : (
              <Select
                value={formData.especie}
                onValueChange={(value) =>
                  setFormData((p) => ({ ...p, especie: value }))
                }
              >
                <SelectTrigger><SelectValue placeholder="Seleccionar especie" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Marlín Azul">Marlín Azul</SelectItem>
                  <SelectItem value="Pez Vela">Pez Vela</SelectItem>
                  <SelectItem value="Atún Aleta Amarilla">Atún Aleta Amarilla</SelectItem>
                  <SelectItem value="Dorado">Dorado</SelectItem>
                  <SelectItem value="Wahoo">Wahoo</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Hora de captura (todas las modalidades) — desempate */}
          <div className="space-y-2">
            <Label>Hora de captura *</Label>
            <Input
              type="datetime-local"
              value={formData.hora_captura}
              onChange={(e) =>
                setFormData((p) => ({ ...p, hora_captura: e.target.value }))
              }
            />
            <p className="text-xs text-muted-foreground">
              Usada como criterio de desempate (la captura más temprana gana).
            </p>
          </div>

          {/* Sábalo PESAJE: largo + contorno en cm */}
          {formData.tipo === "PESAJE" && isSabalo && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Largo (cm)</Label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={formData.largo_cm}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, largo_cm: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Contorno (cm)</Label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={formData.contorno_cm}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        contorno_cm: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              {formData.largo_cm && formData.contorno_cm && (
                <div className="rounded-md border bg-muted/40 p-3 text-sm space-y-1">
                  <div>
                    Peso estimado:{" "}
                    <span className="font-semibold">
                      {Math.floor(pesoKgSabalo)} kg
                    </span>
                  </div>
                  <div>
                    Puntos:{" "}
                    <span className="font-semibold">
                      {calcPuntosSabalo("PESAJE", pesoKgSabalo, formData.tag, formData.liberado)}
                    </span>
                  </div>
                  {medidasSabaloFueraDeRango(
                    parseFloat(formData.largo_cm),
                    parseFloat(formData.contorno_cm),
                  ) && (
                    <div className="text-warning text-xs">
                      ⚠ Medidas fuera del rango plausible (largo 25–235 cm,
                      contorno 10–150 cm).
                    </div>
                  )}
                </div>
              )}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="liberado-sabalo"
                  checked={formData.liberado}
                  onCheckedChange={(c) =>
                    setFormData((p) => ({ ...p, liberado: !!c }))
                  }
                />
                <Label htmlFor="liberado-sabalo">¿Liberado con éxito tras el pesaje? (+100 pts)</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="tag-sabalo"
                  checked={formData.tag}
                  onCheckedChange={(c) =>
                    setFormData((p) => ({ ...p, tag: !!c }))
                  }
                />
                <Label htmlFor="tag-sabalo">¿Llevaba TAG? (+20 pts)</Label>
              </div>
            </>
          )}

          {/* Peso / Longitud (PESAJE) — Marlín 2026 en kg */}
          {formData.tipo === "PESAJE" && !isJunior && !isSabalo && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Peso (kg)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.peso_lb}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, peso_lb: e.target.value }))
                    }
                    placeholder="kg"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Longitud (in)</Label>
                  <Input
                    type="number"
                    value={formData.longitud_in}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        longitud_in: e.target.value,
                      }))
                    }
                    placeholder="mín. 99'' para Marlín Azul"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Largo (cm)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.largo_cm}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, largo_cm: e.target.value }))
                    }
                    placeholder="cm"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Ancho (cm)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.contorno_cm}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, contorno_cm: e.target.value }))
                    }
                    placeholder="cm"
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Categoría Marlín Azul: gana por mayor peso (kg), sin puntos. Talla mínima 99".
              </p>

            </>
          )}

          {/* Tag (LIBERACION) */}
          {formData.tipo === "LIBERACION" && !isJunior && (
            <div className="flex items-center space-x-2">
              <Checkbox
                id="tag-manual"
                checked={formData.tag}
                onCheckedChange={(c) =>
                  setFormData((p) => ({ ...p, tag: !!c }))
                }
              />
              <Label htmlFor="tag-manual">¿Llevaba TAG? (+10 pts)</Label>
            </div>
          )}

          {/* Puntos — no aplican en pesaje de Marlín (ranking por kg) */}
          {!(formData.tipo === "PESAJE" && !isJunior && !isSabalo) && (
            <div className="space-y-2">
              <Label>Puntos *</Label>
              <Input
                type="number"
                value={formData.puntos}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, puntos: e.target.value }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Calculado automáticamente. Puedes ajustarlo si es necesario.
              </p>
            </div>
          )}


          {/* Media opcional */}
          <div className="space-y-2">
            <Label>Foto/Video (opcional)</Label>
            <MultiMediaUploader
              files={mediaFiles}
              onFilesChange={setMediaFiles}
              maxFiles={5}
              showLabel={false}
              required={false}
            />
          </div>

          {/* Motivo */}
          <div className="space-y-2">
            <Label>Motivo de captura manual *</Label>
            <Textarea
              value={formData.motivo}
              onChange={(e) =>
                setFormData((p) => ({ ...p, motivo: e.target.value }))
              }
              placeholder="Ej. El equipo no pudo registrarla por falla en la app, validada presencialmente en báscula..."
              rows={3}
            />
            <p className="text-xs text-muted-foreground">
              Quedará en el log de auditoría.
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Registrar y publicar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
