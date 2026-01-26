import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Plus, 
  Trash2, 
  Link as LinkIcon,
  Twitter,
  Instagram,
  Facebook,
  Video,
  CheckCircle,
  AlertCircle
} from "lucide-react";
import { toast } from "sonner";

type SocialPlatform = "TWITTER" | "INSTAGRAM" | "FACEBOOK" | "TIKTOK";

interface SocialAccount {
  id: string;
  platform: SocialPlatform;
  account_name: string;
  is_active: boolean;
  created_at: string;
  token_expires_at: string | null;
}

const PLATFORMS: { value: SocialPlatform; label: string; icon: React.ReactNode; color: string }[] = [
  { value: "TWITTER", label: "Twitter/X", icon: <Twitter className="h-4 w-4" />, color: "bg-black" },
  { value: "INSTAGRAM", label: "Instagram", icon: <Instagram className="h-4 w-4" />, color: "bg-gradient-to-r from-purple-500 to-pink-500" },
  { value: "FACEBOOK", label: "Facebook", icon: <Facebook className="h-4 w-4" />, color: "bg-blue-600" },
  { value: "TIKTOK", label: "TikTok", icon: <Video className="h-4 w-4" />, color: "bg-black" },
];

export const SocialAccountsPanel = () => {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    platform: "TWITTER" as SocialPlatform,
    account_name: "",
    access_token: "",
  });

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      // Use the safe view that excludes OAuth tokens for security
      const { data, error } = await supabase
        .from("social_accounts_safe")
        .select("*")
        .order("platform");

      if (error) throw error;
      setAccounts((data || []) as SocialAccount[]);
    } catch (error) {
      console.error("Error fetching accounts:", error);
      toast.error("Error al cargar cuentas");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.account_name) {
      toast.error("Ingresa el nombre de la cuenta");
      return;
    }

    try {
      const { error } = await supabase
        .from("social_accounts")
        .insert({
          platform: formData.platform,
          account_name: formData.account_name,
          access_token: formData.access_token || null,
        });

      if (error) throw error;
      
      toast.success("Cuenta conectada");
      fetchAccounts();
      setDialogOpen(false);
      setFormData({ platform: "TWITTER", account_name: "", access_token: "" });
    } catch (error: any) {
      console.error("Error saving account:", error);
      toast.error(error.message || "Error al guardar");
    }
  };

  const handleToggleActive = async (account: SocialAccount) => {
    try {
      const { error } = await supabase
        .from("social_accounts")
        .update({ is_active: !account.is_active })
        .eq("id", account.id);

      if (error) throw error;
      fetchAccounts();
      toast.success(account.is_active ? "Cuenta desactivada" : "Cuenta activada");
    } catch (error) {
      toast.error("Error al actualizar");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar esta cuenta conectada?")) return;

    try {
      const { error } = await supabase
        .from("social_accounts")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast.success("Cuenta eliminada");
      fetchAccounts();
    } catch (error) {
      toast.error("Error al eliminar");
    }
  };

  const getPlatformInfo = (platform: SocialPlatform) => {
    return PLATFORMS.find(p => p.value === platform) || PLATFORMS[0];
  };

  if (loading) {
    return <div className="text-center py-4 text-muted-foreground">Cargando...</div>;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg flex items-center gap-2">
            <LinkIcon className="h-5 w-5" />
            Cuentas Conectadas
          </CardTitle>
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Conectar
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No hay cuentas conectadas. Conecta tus redes sociales para publicar automáticamente.
          </p>
        ) : (
          <div className="space-y-3">
            {accounts.map((account) => {
              const platformInfo = getPlatformInfo(account.platform);
              return (
                <div 
                  key={account.id} 
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg text-white ${platformInfo.color}`}>
                      {platformInfo.icon}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{account.account_name}</p>
                      <p className="text-xs text-muted-foreground">{platformInfo.label}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {account.is_active ? (
                      <Badge variant="outline" className="text-green-600">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Activa
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">
                        <AlertCircle className="h-3 w-3 mr-1" />
                        Inactiva
                      </Badge>
                    )}
                    <Switch
                      checked={account.is_active}
                      onCheckedChange={() => handleToggleActive(account)}
                    />
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-8 w-8 text-destructive"
                      onClick={() => handleDelete(account.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Conectar Cuenta</DialogTitle>
              <DialogDescription>
                Agrega una cuenta de red social para publicación automática
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Plataforma</Label>
                <Select
                  value={formData.platform}
                  onValueChange={(v) => setFormData({ ...formData, platform: v as SocialPlatform })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORMS.map(p => (
                      <SelectItem key={p.value} value={p.value}>
                        <div className="flex items-center gap-2">
                          {p.icon}
                          {p.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Nombre de la cuenta *</Label>
                <Input
                  value={formData.account_name}
                  onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
                  placeholder="@tu_cuenta"
                />
              </div>

              <div className="space-y-2">
                <Label>Access Token (opcional)</Label>
                <Input
                  type="password"
                  value={formData.access_token}
                  onChange={(e) => setFormData({ ...formData, access_token: e.target.value })}
                  placeholder="Token de acceso de la API"
                />
                <p className="text-xs text-muted-foreground">
                  Requerido para publicación automática. Consulta la documentación de cada plataforma.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSave}>
                Conectar Cuenta
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};
