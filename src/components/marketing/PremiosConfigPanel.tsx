import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { MediaUploader } from "@/components/marketing/MediaUploader";
import { Trophy } from "lucide-react";
import { toast } from "sonner";

interface PremiosConfig {
  id: string;
  titulo: string;
  descripcion: string | null;
  imagen_url: string | null;
  activo: boolean;
}

export const PremiosConfigPanel = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<PremiosConfig | null>(null);

  const load = async () => {
    setLoading(true);
    const { data: rows, error } = await supabase
      .from("premios_config" as any)
      .select("*")
      .order("created_at", { ascending: true })
      .limit(1);
    if (error) {
      toast.error(error.message);
    } else {
      setData((rows?.[0] as any) ?? null);
    }
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const save = async () => {
    if (!data) return;
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("premios_config" as any)
      .update({
        titulo: data.titulo.trim() || "Premios",
        descripcion: data.descripcion?.trim() || null,
        imagen_url: data.imagen_url,
        activo: data.activo,
        updated_by: user?.id,
      })
      .eq("id", data.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Premios actualizados");
  };

  if (loading) return <p className="py-8 text-center text-muted-foreground">Cargando…</p>;
  if (!data) return <p className="py-8 text-center text-muted-foreground">No hay configuración.</p>;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Trophy className="h-5 w-5 text-primary" />
          Configuración de Premios
        </h3>
        <p className="text-sm text-muted-foreground">
          Sube la imagen con los premios del torneo. Será visible para todos en la sección "Premios".
        </p>
      </div>

      <Card className="space-y-4 p-4">
        <div>
          <Label>Título</Label>
          <Input value={data.titulo} onChange={(e) => setData({ ...data, titulo: e.target.value })} />
        </div>

        <div>
          <Label>Descripción (opcional)</Label>
          <Textarea
            value={data.descripcion ?? ""}
            onChange={(e) => setData({ ...data, descripcion: e.target.value })}
            rows={2}
          />
        </div>

        <div>
          <Label>Imagen de premios</Label>
          <MediaUploader
            value={data.imagen_url}
            onChange={(url) => setData({ ...data, imagen_url: url })}
            accept="image/*"
            maxSizeMB={10}
          />
        </div>

        <div className="flex items-center gap-2">
          <Switch checked={data.activo} onCheckedChange={(c) => setData({ ...data, activo: c })} />
          <Label>Visible públicamente</Label>
        </div>

        <div className="flex justify-end">
          <Button onClick={save} disabled={saving}>
            {saving ? "Guardando…" : "Guardar cambios"}
          </Button>
        </div>
      </Card>
    </div>
  );
};
