import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Megaphone, Users, Calendar, BarChart3, Link as LinkIcon, Images, Sparkles, Trophy } from "lucide-react";
import { toast } from "sonner";
import { SponsorsPanel } from "@/components/marketing/SponsorsPanel";
import { PostsCalendar } from "@/components/marketing/PostsCalendar";
import { MarketingDashboard } from "@/components/marketing/MarketingDashboard";
import { MarketingAlerts } from "@/components/marketing/MarketingAlerts";
import { SocialAccountsPanel } from "@/components/marketing/SocialAccountsPanel";
import { MediaGallery } from "@/components/marketing/MediaGallery";
import { AnunciosInAppPanel } from "@/components/marketing/AnunciosInAppPanel";
import { PremiosConfigPanel } from "@/components/marketing/PremiosConfigPanel";

const Marketing = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast.error("Debes iniciar sesión");
        navigate("/auth");
        return;
      }

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      const hasMarketingRole = roles?.some(r => r.role === 'MARKETING' || r.role === 'ADMIN');
      
      if (!hasMarketingRole) {
        toast.error("No tienes permisos para acceder a Marketing");
        navigate("/");
        return;
      }

      setHasAccess(true);
    } catch (error) {
      console.error("Error al verificar acceso:", error);
      navigate("/");
    } finally {
      setLoading(false);
    }
  };

  if (loading || !hasAccess) {
    return (
      <Layout>
        <div className="container py-12 text-center">
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
            <Megaphone className="h-8 w-8 text-primary" />
            Módulo de Marketing
          </h1>
          <p className="text-muted-foreground">
            Gestiona sponsors, posts comprometidos y métricas de patrocinios
          </p>
        </div>

        {/* Alertas de Marketing */}
        <MarketingAlerts />

        <Tabs defaultValue="dashboard" className="space-y-6">
          <TabsList className="grid w-full grid-cols-7 lg:w-[1080px]">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="premios" className="flex items-center gap-2">
              <Trophy className="h-4 w-4" />
              Premios
            </TabsTrigger>
            <TabsTrigger value="anuncios" className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              Anuncios in-app
            </TabsTrigger>
            <TabsTrigger value="sponsors" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Sponsors
            </TabsTrigger>
            <TabsTrigger value="posts" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Posts
            </TabsTrigger>
            <TabsTrigger value="galeria" className="flex items-center gap-2">
              <Images className="h-4 w-4" />
              Galería
            </TabsTrigger>
            <TabsTrigger value="cuentas" className="flex items-center gap-2">
              <LinkIcon className="h-4 w-4" />
              Cuentas
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard">
            <MarketingDashboard />
          </TabsContent>

          <TabsContent value="premios">
            <PremiosConfigPanel />
          </TabsContent>

          <TabsContent value="anuncios">
            <AnunciosInAppPanel />
          </TabsContent>

          <TabsContent value="sponsors">
            <SponsorsPanel />
          </TabsContent>

          <TabsContent value="posts">
            <PostsCalendar />
          </TabsContent>

          <TabsContent value="galeria">
            <MediaGallery />
          </TabsContent>

          <TabsContent value="cuentas">
            <div className="space-y-6">
              <SocialAccountsPanel />
              <div className="bg-muted/50 rounded-lg p-4 text-sm text-muted-foreground">
                <h4 className="font-medium text-foreground mb-2">Nota sobre integración de redes sociales</h4>
                <p>
                  Para habilitar la publicación automática en cada plataforma, necesitarás configurar las 
                  credenciales de API correspondientes (Twitter Developer, Meta Business, TikTok for Developers).
                  Una vez configuradas, los posts aprobados se publicarán automáticamente al alcanzar el 60% 
                  de aprobación del comité.
                </p>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
};

export default Marketing;
