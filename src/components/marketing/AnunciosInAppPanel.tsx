import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { MediaUploader } from "@/components/marketing/MediaUploader";
import { Plus, Pencil, Trash2, Copy, Eye, MousePointerClick } from "lucide-react";
import { toast } from "sonner";

const TIPOS = [
  { value: "logo", label: "Logo de patrocinador" },
  { value: "promo", label: "Promoción (banner+CTA)" },
  { value: "anuncio", label: "Anuncio institucional" },
  { value: "modal", label: "Modal/popup al entrar" },
];

const UBICACIONES = [
  { value: "home", label: "Banner Home" },
  { value: "strip", label: "Tira de logos (footer)" },
  { value: "leaderboard", label: "Banner Leaderboard" },
  { value: "pantalla", label: "Pantalla Patrocinadores" },
  { value: "modal", label: "Modal al entrar" },
];

const NIVELES = ["diamante", "oro", "plata", "bronce"];

interface FormState {
  id?: string;
  tipo: string;
  titulo: string;
  descripcion: string;
  imagen_url: string | null;
  cta_texto: string;
  cta_url: string;
  sponsor_id: string | null;
  nivel_patrocinio: string | null;
  ubicaciones: string[];
  fecha_inicio: string;
  fecha_fin: string;
  prioridad: number;
  activo: boolean;
}

const empty = (): FormState => {
  const now = new Date();
  const in30 = new Date(Date.now() + 30 * 24 * 3600 * 1000);
  return {
    tipo: "promo",
    titulo: "",
    descripcion: "",
    imagen_url: null,
    cta_texto: "",
    cta_url: "",
    sponsor_id: null,
    nivel_patrocinio: null,
    ubicaciones: [],
    fecha_inicio: now.toISOString().slice(0, 16),
    fecha_fin: in30.toISOString().slice(0, 16),
    prioridad: 0,
    activo: true,
  };
};

export const AnunciosInAppPanel = () => {
  const [items, setItems] = useState<any[]>([]);
  const [sponsors, setSponsors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(empty());

  const load = async () => {
    setLoading(true);
    const [{ data: ann }, { data: sp }] = await Promise.all([
      supabase.from("anuncios_inapp" as any).select("*").order("created_at", { ascending: false }),
      supabase.from("sponsors").select("id, nombre").order("nombre"),
    ]);
    setItems(ann || []);
    setSponsors(sp || []);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const openNew = () => { setForm(empty()); setOpen(true); };
  const openEdit = (it: any) => {
    setForm({
      id: it.id,
      tipo: it.tipo,
      titulo: it.titulo,
      descripcion: it.descripcion ?? "",
      imagen_url: it.imagen_url,
      cta_texto: it.cta_texto ?? "",
      cta_url: it.cta_url ?? "",
      sponsor_id: it.sponsor_id,
      nivel_patrocinio: it.nivel_patrocinio,
      ubicaciones: it.ubicaciones || [],
      fecha_inicio: new Date(it.fecha_inicio).toISOString().slice(0, 16),
      fecha_fin: new Date(it.fecha_fin).toISOString().slice(0, 16),
      prioridad: it.prioridad,
      activo: it.activo,
    });
    setOpen(true);
  };

  const duplicate = (it: any) => {
    openEdit({ ...it, id: undefined, titulo: `${it.titulo} (copia)` });
  };

  const save = async () => {
    if (!form.titulo.trim()) { toast.error("Pon un título"); return; }
    if (!form.ubicaciones.length) { toast.error("Elige al menos una ubicación"); return; }

    const { data: { user } } = await supabase.auth.getUser();
    const payload = {
      tipo: form.tipo,
      titulo: form.titulo.trim(),
      descripcion: form.descripcion.trim() || null,
      imagen_url: form.imagen_url,
      cta_texto: form.cta_texto.trim() || null,
      cta_url: form.cta_url.trim() || null,
      sponsor_id: form.sponsor_id,
      nivel_patrocinio: form.nivel_patrocinio,
      ubicaciones: form.ubicaciones,
      fecha_inicio: new Date(form.fecha_inicio).toISOString(),
      fecha_fin: new Date(form.fecha_fin).toISOString(),
      prioridad: form.prioridad,
      activo: form.activo,
      created_by: user?.id,
    };

    const q = form.id
      ? supabase.from("anuncios_inapp" as any).update(payload).eq("id", form.id)
      : supabase.from("anuncios_inapp" as any).insert(payload);
    const { error } = await q;
    if (error) { toast.error(error.message); return; }
    toast.success(form.id ? "Anuncio actualizado" : "Anuncio creado");
    setOpen(false);
    void load();
  };

  const remove = async (id: string) => {
    if (!confirm("¿Eliminar anuncio?")) return;
    const { error } = await supabase.from("anuncios_inapp" as any).delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Eliminado");
    void load();
  };

  const togglePausa = async (it: any) => {
    const { error } = await supabase.from("anuncios_inapp" as any).update({ activo: !it.activo }).eq("id", it.id);
    if (error) { toast.error(error.message); return; }
    void load();
  };

  const estado = (it: any) => {
    if (!it.activo) return { label: "Pausado", variant: "secondary" as const };
    const now = Date.now();
    if (now < new Date(it.fecha_inicio).getTime()) return { label: "Programado", variant: "outline" as const };
    if (now > new Date(it.fecha_fin).getTime()) return { label: "Expirado", variant: "destructive" as const };
    return { label: "Activo", variant: "default" as const };
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Anuncios in-app</h3>
          <p className="text-sm text-muted-foreground">Logos de patrocinadores, promociones y anuncios visibles dentro de la app.</p>
        </div>
        <Button onClick={openNew}><Plus className="mr-2 h-4 w-4" /> Nuevo anuncio</Button>
      </div>

      {loading ? (
        <p className="py-8 text-center text-muted-foreground">Cargando…</p>
      ) : !items.length ? (
        <Card className="p-8 text-center text-muted-foreground">Aún no hay anuncios. Crea el primero.</Card>
      ) : (
        <div className="grid gap-3">
          {items.map((it) => {
            const e = estado(it);
            return (
              <Card key={it.id} className="flex items-center gap-3 p-3">
                <div className="h-14 w-20 flex-shrink-0 overflow-hidden rounded bg-muted">
                  {it.imagen_url && <img src={it.imagen_url} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{it.titulo}</p>
                    <Badge variant={e.variant}>{e.label}</Badge>
                    <Badge variant="outline">{TIPOS.find(t => t.value === it.tipo)?.label}</Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {it.ubicaciones.map((u: string) => UBICACIONES.find(x => x.value === u)?.label).join(" · ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Vigencia: {new Date(it.fecha_inicio).toLocaleDateString()} → {new Date(it.fecha_fin).toLocaleDateString()}
                  </p>
                </div>
                <div className="hidden flex-col items-end text-xs text-muted-foreground sm:flex">
                  <span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {it.impresiones}</span>
                  <span className="flex items-center gap-1"><MousePointerClick className="h-3 w-3" /> {it.clicks}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Switch checked={it.activo} onCheckedChange={() => togglePausa(it)} />
                  <Button size="icon" variant="ghost" onClick={() => openEdit(it)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => duplicate(it)}><Copy className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(it.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Editar anuncio" : "Nuevo anuncio"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Tipo</Label>
                <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TIPOS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Prioridad</Label>
                <Input type="number" value={form.prioridad} onChange={(e) => setForm({ ...form, prioridad: Number(e.target.value) })} />
              </div>
            </div>

            <div>
              <Label>Título *</Label>
              <Input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
            </div>

            <div>
              <Label>Descripción</Label>
              <Textarea value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} rows={2} />
            </div>

            <div>
              <Label>Imagen / Logo</Label>
              <MediaUploader value={form.imagen_url} onChange={(url) => setForm({ ...form, imagen_url: url })} accept="image/*" maxSizeMB={5} />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Texto del botón (CTA)</Label>
                <Input value={form.cta_texto} onChange={(e) => setForm({ ...form, cta_texto: e.target.value })} placeholder="Ver más" />
              </div>
              <div>
                <Label>URL del botón</Label>
                <Input value={form.cta_url} onChange={(e) => setForm({ ...form, cta_url: e.target.value })} placeholder="https://…" />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Patrocinador (opcional)</Label>
                <Select value={form.sponsor_id ?? "none"} onValueChange={(v) => setForm({ ...form, sponsor_id: v === "none" ? null : v })}>
                  <SelectTrigger><SelectValue placeholder="Ninguno" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Ninguno</SelectItem>
                    {sponsors.map(s => <SelectItem key={s.id} value={s.id}>{s.nombre}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Nivel de patrocinio (solo logos)</Label>
                <Select value={form.nivel_patrocinio ?? "none"} onValueChange={(v) => setForm({ ...form, nivel_patrocinio: v === "none" ? null : v })}>
                  <SelectTrigger><SelectValue placeholder="Sin nivel" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin nivel</SelectItem>
                    {NIVELES.map(n => <SelectItem key={n} value={n} className="capitalize">{n}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="mb-2 block">Ubicaciones donde se muestra *</Label>
              <div className="grid grid-cols-2 gap-2">
                {UBICACIONES.map(u => {
                  const checked = form.ubicaciones.includes(u.value);
                  return (
                    <label key={u.value} className="flex cursor-pointer items-center gap-2 rounded border p-2 hover:bg-muted">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) => {
                          setForm({
                            ...form,
                            ubicaciones: c
                              ? [...form.ubicaciones, u.value]
                              : form.ubicaciones.filter(x => x !== u.value),
                          });
                        }}
                      />
                      <span className="text-sm">{u.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Vigencia: Inicio</Label>
                <Input type="datetime-local" value={form.fecha_inicio} onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })} />
              </div>
              <div>
                <Label>Vigencia: Fin</Label>
                <Input type="datetime-local" value={form.fecha_fin} onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })} />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch checked={form.activo} onCheckedChange={(c) => setForm({ ...form, activo: c })} />
              <Label>Activo</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save}>{form.id ? "Guardar cambios" : "Crear anuncio"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
