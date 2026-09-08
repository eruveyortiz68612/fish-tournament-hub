import { useEffect, useState, useRef } from "react";
import mastersLogo from "@/assets/masters-logo.png";
import heroBg from "@/assets/hero-bg.jpg";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trophy, Users, Calendar, MapPin, Award, Waves, FileText, WifiOff } from "lucide-react";
import { DashboardStats } from "@/components/DashboardStats";
import { HomeBannerCarousel } from "@/components/anuncios/HomeBannerCarousel";
import { InstallAppButton } from "@/components/InstallAppButton";
import { toast } from "sonner";
import { useAppBootstrap } from "@/context/AppBootstrapContext";
import { fetchTorneoVigente, useTestMode } from "@/lib/testMode";

const Index = () => {
  const { user, hasInscription, torneoActivo, isOnline, usedCache, offline } = useAppBootstrap();
  
  // Use torneoActivo from bootstrap as initial data — no loading state needed if it exists
  const [torneos, setTorneos] = useState<any[]>(torneoActivo ? [torneoActivo] : []);
  const [loading, setLoading] = useState(!torneoActivo);
  const [usingCachedData, setUsingCachedData] = useState(usedCache);
  const alertShownRef = useRef(false);
  const testMode = useTestMode();

  // Secondary refresh only — with timeout, non-blocking
  useEffect(() => {
    if (!isOnline) return; // Don't attempt fetch if offline
    
    const refreshTorneos = async () => {
      try {
        let data: any[] | null = null;

        if (testMode.active) {
          const t = await fetchTorneoVigente("*");
          data = t ? [t] : [];
        } else {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4000);

          const res = await supabase
            .from("torneos")
            .select("*")
            .eq("activo", true)
            .eq("finalizado", false)
            .eq("es_prueba", false)
            .order("created_at", { ascending: false })
            .abortSignal(controller.signal);

          clearTimeout(timeoutId);
          if (res.error) throw res.error;
          data = res.data;
        }

        if (data && data.length > 0) {
          setTorneos(data);
          setUsingCachedData(false);
          for (const torneo of data) {
            void offline.cacheTorneoData(torneo);
          }
        }
      } catch (error: any) {
        // Abort or network error — silently keep bootstrap data
        console.warn("[Index] secondary fetch failed, using bootstrap data:", error?.message);
        if (!torneoActivo) {
          // No bootstrap data either, try cache
          try {
            const cached = await offline.getCachedTorneos();
            const activeCached = cached.filter(t => t.activo && !t.finalizado);
            if (activeCached.length > 0) {
              setTorneos(activeCached);
              setUsingCachedData(true);
            }
          } catch {}
        }
      } finally {
        setLoading(false);
      }
    };

    refreshTorneos();
  }, [isOnline, testMode.active, testMode.torneoId]);

  // Show inscription success notification once
  useEffect(() => {
    if (hasInscription && user && torneoActivo?.id && !alertShownRef.current) {
      alertShownRef.current = true;
      const notifiedKey = `inscription_success_notified_${torneoActivo.id}`;
      try {
        if (localStorage.getItem(notifiedKey) !== "true") {
          localStorage.setItem(notifiedKey, "true");
          toast.success("¡Tu equipo está inscrito!", {
            description: "Tu pago fue aprobado. ¡Buena suerte!",
            duration: 6000,
          });
        }
      } catch {}
    }
  }, [hasInscription, user, torneoActivo?.id]);

  const scrollToTorneos = () => {
    document.getElementById("torneos-activos")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  return (
    <Layout>
      {/* Offline data banner */}
      {(usingCachedData || usedCache) && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2">
          <div className="container flex items-center gap-2 text-sm text-amber-700">
            <WifiOff className="h-4 w-4 flex-shrink-0" />
            <span>Mostrando datos guardados localmente. Se actualizarán al recuperar conexión.</span>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative text-white overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroBg} alt="" className="w-full h-full object-cover object-[25%_center] scale-110" />
          <div className="absolute inset-0 bg-gradient-to-br from-primary/80 via-primary/65 to-primary/50" />
        </div>
        
        <div className="container relative z-10 py-20 md:py-28">
          <div className="flex flex-col items-center text-center space-y-8 max-w-4xl mx-auto">
            {/* Logo centered and prominent */}
            <img 
              src={mastersLogo} 
              alt="Masters del Golfo" 
              className="h-32 md:h-44 w-auto drop-shadow-[0_4px_20px_rgba(0,0,0,0.3)]" 
            />
            
            <div className="space-y-4">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-bold leading-tight tracking-tight">
                Masters del Golfo
              </h1>
              <p className="text-lg md:text-xl text-white/80 max-w-2xl mx-auto">
                El torneo de pesca deportiva más importante del Golfo de México
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              {hasInscription ? (
                <Button size="lg" asChild variant="secondary" className="shadow-lg hover:shadow-xl transition-all hover:scale-105 font-semibold px-8">
                  <Link to="/mi-equipo">Ver Mi Equipo</Link>
                </Button>
              ) : (
                <Button size="lg" onClick={scrollToTorneos} variant="secondary" className="shadow-lg hover:shadow-xl transition-all hover:scale-105 font-semibold px-8">
                  Inscribir Equipo
                </Button>
              )}
              <Button size="lg" asChild variant="outline" className="bg-white/10 hover:bg-white/20 border-white/40 text-white backdrop-blur-sm">
                <Link to="/leaderboard">Ver Leaderboard</Link>
              </Button>
              <Button size="lg" asChild variant="outline" className="bg-white/10 hover:bg-white/20 border-white/40 text-white backdrop-blur-sm">
                <Link to="/reglamento">
                  <FileText className="h-4 w-4 mr-2" />
                  Reglamento
                </Link>
              </Button>
              <Button size="lg" asChild variant="outline" className="bg-white/10 hover:bg-white/20 border-white/40 text-white backdrop-blur-sm">
                <a
                  href="https://tramites.ebajacalifornia.gob.mx/ventanillaunica/tramites/pesca/pesca-deportiva"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileText className="h-4 w-4 mr-2" />
                  Permiso de Pesca
                </a>
              </Button>
              <InstallAppButton />
            </div>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-background to-transparent"></div>
      </section>

      {/* Banner rotativo de patrocinadores / anuncios */}
      <section className="py-6 bg-muted/30">
        <div className="container">
          <HomeBannerCarousel />
        </div>
      </section>

      {/* Dashboard Stats Section */}
      <section className="py-12 bg-muted/30">
        <div className="container">
          <div className="mb-8">
            <h2 className="text-2xl font-bold mb-2">Estadísticas del Torneo</h2>
            <p className="text-muted-foreground">Métricas en tiempo real de la competencia</p>
          </div>
          <DashboardStats />
        </div>
      </section>

      {/* Active Tournaments */}
      <section id="torneos-activos" className="py-16 bg-muted/30">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Torneos Activos</h2>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Cargando torneos...</p>
            </div>
          ) : torneos.length > 0 ? (
            <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
              {torneos.map((torneo) => {
                const now = new Date();
                const isExpired = torneo.fecha_fin && new Date(torneo.fecha_fin + 'T23:59:59') < now;
                const isClosed = torneo.cierre_inscripciones && new Date(torneo.cierre_inscripciones) <= now;
                const canRegister = !isExpired && !isClosed;
                
                return (
                  <Card key={torneo.id} className="overflow-hidden">
                    <CardHeader className="bg-gradient-to-br from-primary/10 to-secondary/10">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-2xl mb-2">{torneo.nombre}</CardTitle>
                          <Badge variant={canRegister ? "secondary" : "outline"}>
                            {isExpired ? "Finalizado" : isClosed ? "Inscripciones cerradas" : "Activo"}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="space-y-3">
                        <div className="flex items-center text-sm">
                          <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                          {torneo.fechas}
                        </div>
                        <div className="flex items-center text-sm">
                          <MapPin className="h-4 w-4 mr-2 text-muted-foreground" />
                          {torneo.sede}
                        </div>
                        {torneo.descripcion && (
                          <p className="text-sm text-muted-foreground pt-2">{torneo.descripcion}</p>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3 mt-6">
                        {canRegister ? (
                          <Button asChild className="flex-1">
                            <Link to="/inscripcion">Inscribirse</Link>
                          </Button>
                        ) : (
                          <Button disabled className="flex-1" variant="outline">
                            Inscripciones cerradas
                          </Button>
                        )}
                        <Button asChild variant="outline" className="flex-1">
                          <Link to="/leaderboard">Ver Resultados</Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card className="max-w-2xl mx-auto">
              <CardContent className="py-12 text-center">
                <Trophy className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-xl font-semibold mb-2">No hay torneos activos</h3>
                <p className="text-muted-foreground">
                  Los torneos aparecerán aquí cuando estén disponibles
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </section>
    </Layout>
  );
};

export default Index;
