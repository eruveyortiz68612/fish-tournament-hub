import { useState } from "react";
import Layout from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Send, Pencil, Archive, Trash2, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAvisos, type Aviso } from "@/hooks/useAvisos";
import { toast } from "@/hooks/use-toast";
import { MediaUploader } from "@/components/marketing/MediaUploader";

type FormState = Partial<Aviso> & { id?: string };

const empty: FormState = {
  titulo: "",
  cuerpo: "",
  imagen_url: "",
  cta_texto: "",
  cta_url: "",
  prioridad: "normal",
  audiencia: "global",
  estado: "borrador",
};

export default function AdminAvisos() {
  const { avisos, refetch } = useAvisos();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(empty);
  const [saving, setSaving] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const openNew = () => { setForm(empty); setOpen(true); };
  const openEdit = (a: Aviso) => { setForm(a); setOpen(true); };

  const handleSave = async (publicar = false) => {
    if (!form.titulo?.trim() || !form.cuerpo?.trim()) {
      toast({ title: "Título y cuerpo son obligatorios", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const payload: any = {
        titulo: form.titulo,
        cuerpo: form.cuerpo,
        imagen_url: form.imagen_url || null,
        cta_texto: form.cta_texto || null,
        cta_url: form.cta_url || null,
        prioridad: form.prioridad ?? "normal",
        audiencia: form.audiencia ?? "global",
        audiencia_valor: form.audiencia_valor || null,
        estado: publicar ? "publicado" : (form.estado ?? "borrador"),
        autor_id: user?.id,
      };
      let avisoId = form.id;
      if (form.id) {
        const { error } = await supabase.from("avisos").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("avisos").insert(payload).select("id").single();
        if (error) throw error;
        avisoId = data?.id;
      }
      toast({ title: publicar ? "Aviso publicado" : "Aviso guardado" });
      setOpen(false);
      await refetch();
      if (publicar && avisoId) {
        // Disparar push automáticamente
        await sendPush(avisoId);
      }
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const sendPush = async (id: string) => {
    setSendingId(id);
    try {
      const { data, error } = await supabase.functions.invoke("enviar-aviso-push", { body: { aviso_id: id } });
      if (error) throw error;
      const ok = data?.ok ?? 0;
      const fail = data?.fail ?? 0;
      const eliminadas = data?.eliminadas ?? 0;
      if (ok === 0 && fail > 0) {
        toast({
          title: "Ningún push entregado",
          description: `Fallaron ${fail}. ${eliminadas} suscripciones inválidas eliminadas. Pide a los usuarios reactivar notificaciones.`,
          variant: "destructive",
        });
      } else if (fail > 0) {
        toast({ title: "Push enviado con avisos", description: `OK: ${ok} · Fallos: ${fail} · Eliminadas: ${eliminadas}` });
      } else {
        toast({ title: "Push enviado", description: `OK: ${ok} · Fallos: ${fail}` });
      }
      await refetch();
    } catch (e: any) {
      toast({ title: "Error enviando push", description: e.message, variant: "destructive" });
    } finally {
      setSendingId(null);
    }
  };

  const archive = async (id: string) => {
    await supabase.from("avisos").update({ estado: "archivado" }).eq("id", id);
    refetch();
  };

  const remove = async (id: string) => {
    if (!confirm("¿Borrar este aviso?")) return;
    await supabase.from("avisos").delete().eq("id", id);
    refetch();
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Megaphone className="h-6 w-6" /> Administrar Avisos
          </h1>
          <Button onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Nuevo aviso</Button>
        </div>

        <div className="space-y-2">
          {avisos.length === 0 && <p className="text-muted-foreground">Aún no hay avisos.</p>}
          {avisos.map(a => (
            <Card key={a.id} className="p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-medium truncate">{a.titulo}</p>
                  <Badge variant="outline">{a.estado}</Badge>
                  <Badge variant="secondary">{a.prioridad}</Badge>
                  <Badge variant="outline">{a.audiencia}</Badge>
                  {a.push_enviado && <Badge>push ✓</Badge>}
                </div>
                <p className="text-xs text-muted-foreground line-clamp-1">{a.cuerpo}</p>
              </div>
              <div className="flex gap-1">
                {a.estado === "publicado" && (
                  <Button size="sm" variant="outline" onClick={() => sendPush(a.id)} disabled={sendingId === a.id}>
                    <Send className="h-3 w-3 mr-1" /> Push
                  </Button>
                )}
                <Button size="icon" variant="ghost" onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /></Button>
                {a.estado !== "archivado" && (
                  <Button size="icon" variant="ghost" onClick={() => archive(a.id)}><Archive className="h-4 w-4" /></Button>
                )}
                <Button size="icon" variant="ghost" onClick={() => remove(a.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </Card>
          ))}
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{form.id ? "Editar aviso" : "Nuevo aviso"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Título *</Label>
                <Input value={form.titulo ?? ""} onChange={e => setForm({ ...form, titulo: e.target.value })} />
              </div>
              <div>
                <Label>Cuerpo *</Label>
                <Textarea rows={5} value={form.cuerpo ?? ""} onChange={e => setForm({ ...form, cuerpo: e.target.value })} />
              </div>
              <div>
                <Label>Imagen (opcional)</Label>
                <MediaUploader
                  value={form.imagen_url ?? null}
                  onChange={(url) => setForm({ ...form, imagen_url: url ?? "" })}
                  accept="image/*"
                  maxSizeMB={10}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>CTA texto</Label>
                  <Input value={form.cta_texto ?? ""} onChange={e => setForm({ ...form, cta_texto: e.target.value })} />
                </div>
                <div>
                  <Label>CTA URL</Label>
                  <Input value={form.cta_url ?? ""} onChange={e => setForm({ ...form, cta_url: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Prioridad</Label>
                  <Select value={form.prioridad ?? "normal"} onValueChange={(v: any) => setForm({ ...form, prioridad: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="normal">Normal</SelectItem>
                      <SelectItem value="alta">Alta</SelectItem>
                      <SelectItem value="urgente">Urgente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Audiencia</Label>
                  <Select value={form.audiencia ?? "global"} onValueChange={(v: any) => setForm({ ...form, audiencia: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="global">Global</SelectItem>
                      <SelectItem value="modalidad">Modalidad</SelectItem>
                      <SelectItem value="equipo">Equipo</SelectItem>
                      <SelectItem value="rol">Rol</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {form.audiencia && form.audiencia !== "global" && (
                <div>
                  <Label>Valor de audiencia ({form.audiencia})</Label>
                  <Input value={form.audiencia_valor ?? ""} onChange={e => setForm({ ...form, audiencia_valor: e.target.value })} placeholder={form.audiencia === "rol" ? "ej. ADMIN" : "id o nombre"} />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => handleSave(false)} disabled={saving}>Guardar borrador</Button>
              <Button onClick={() => handleSave(true)} disabled={saving}>
                <Send className="h-4 w-4 mr-1" /> Publicar y enviar push
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
