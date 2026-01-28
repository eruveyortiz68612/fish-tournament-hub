import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Anchor, Trophy, Users, Calendar, MapPin, Award, Waves, FileText } from "lucide-react";
import { DashboardStats } from "@/components/DashboardStats";
import { toast } from "sonner";
const Index = () => {
  const [torneos, setTorneos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasTeam, setHasTeam] = useState(false);
  const [checkingTeam, setCheckingTeam] = useState(true);
  const alertShownRef = useRef(false);

  useEffect(() => {
    fetchTorneos();
    checkUserTeam();
  }, []);

  const checkUserTeam = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: participantes } = await supabase
          .from("participantes")
          .select(`
            equipo_id,
            equipos (
              id,
              inscripciones (
                id,
                estado_pago,
                torneo_id
              )
            )
          `)
          .eq("user_id", user.id);
        
        // Check if user has any team with PAGADO inscription
        const paidParticipante = participantes?.find(p => {
          const equipos = p.equipos as any;
          return equipos?.inscripciones?.some((i: any) => i.estado_pago === "PAGADO");
        });
        
        const hasTeamWithPaidInscription = !!paidParticipante;
        setHasTeam(hasTeamWithPaidInscription);

        // Show success alert only once EVER (persisted in localStorage)
        // Skip entirely if already shown in this session
        if (hasTeamWithPaidInscription && !alertShownRef.current) {
          const equipos = paidParticipante.equipos as any;
          const paidInscription = equipos?.inscripciones?.find((i: any) => i.estado_pago === "PAGADO");
          const inscripcionId = paidInscription?.id;
          
          if (inscripcionId) {
            // Mostrar este aviso SOLO UNA VEZ (global), no cada que el usuario entra
            const notifiedKey = "inscription_success_notified";
            let alreadyNotified = false;

            try {
              alreadyNotified = localStorage.getItem(notifiedKey) === "true";
            } catch {
              // Si el navegador bloquea storage, al menos evitamos duplicados en esta sesión
              alreadyNotified = false;
            }

            // Mark as handled immediately to prevent race conditions
            alertShownRef.current = true;

            if (!alreadyNotified) {
              // Persist immediately before any async operations
              try {
                localStorage.setItem(notifiedKey, "true");
              } catch {
                // noop
              }
              
              // Get tournament name for the message
              const { data: inscripcion } = await supabase
                .from("inscripciones")
                .select("torneo:torneos(nombre)")
                .eq("id", inscripcionId)
                .maybeSingle();
              
              const torneoNombre = (inscripcion?.torneo as any)?.nombre || "el torneo";
              
              toast.success(
                `¡Felicidades! Tu equipo está inscrito en ${torneoNombre}`,
                { 
                  description: "Tu pago fue aprobado. ¡Buena suerte!",
                  duration: 6000 
                }
              );
            }
          }
        }
      }
    } catch (error) {
      console.error("Error checking user team:", error);
    } finally {
      setCheckingTeam(false);
    }
  };

  const fetchTorneos = async () => {
    const { data } = await supabase
      .from("torneos")
      .select("*")
      .eq("activo", true)
      .eq("finalizado", false)
      .order("created_at", { ascending: false });
    
    setTorneos(data || []);
    setLoading(false);
  };

  const scrollToTorneos = () => {
    document.getElementById("torneos-activos")?.scrollIntoView({ 
      behavior: "smooth", 
      block: "start" 
    });
  };

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-primary via-primary-glow to-secondary text-primary-foreground overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <Waves className="w-full h-full" />
        </div>
        
        <div className="container relative z-10 py-24 md:py-32">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <div className="inline-flex p-4 bg-white/10 backdrop-blur-sm rounded-full mb-4">
              <Anchor className="h-16 w-16" />
            </div>
            <h1 className="text-5xl md:text-6xl font-bold leading-tight">
              Torneos de Pesca Deportiva
            </h1>
            <p className="text-xl md:text-2xl text-primary-foreground/90">
              Sistema completo de gestión para competencias profesionales
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-6">
              {!checkingTeam && (
                hasTeam ? (
                  <Button size="lg" asChild variant="secondary" className="shadow-lg hover:shadow-xl transition-shadow">
                    <Link to="/mi-equipo">
                      Ver Mi Equipo
                    </Link>
                  </Button>
                ) : (
                  <Button size="lg" onClick={scrollToTorneos} variant="secondary" className="shadow-lg hover:shadow-xl transition-shadow">
                    Inscribir Equipo
                  </Button>
                )
              )}
              <Button size="lg" asChild variant="outline" className="bg-white/10 hover:bg-white/20 border-white/30 text-white">
                <Link to="/leaderboard">
                  Ver Leaderboard
                </Link>
              </Button>
              <Button size="lg" asChild variant="outline" className="bg-white/10 hover:bg-white/20 border-white/30 text-white">
                <Link to="/reglamento">
                  <FileText className="h-4 w-4 mr-2" />
                  Ver Reglamento
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-background to-transparent"></div>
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

      {/* Features Section */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Funcionalidades</h2>
            <p className="text-muted-foreground text-lg">Todo lo que necesitas para un torneo exitoso</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <Card className="border-2 hover:border-primary transition-colors">
              <CardHeader>
                <Trophy className="h-12 w-12 text-secondary mb-4" />
                <CardTitle>Sistema de Pollas</CardTitle>
                <CardDescription>
                  Múltiples categorías con jerarquías: Mini, Media y Mamastrosa
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-2 hover:border-primary transition-colors">
              <CardHeader>
                <Users className="h-12 w-12 text-secondary mb-4" />
                <CardTitle>Jueceo en Tiempo Real</CardTitle>
                <CardDescription>
                  Validación profesional de capturas con estados y auditoría completa
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-2 hover:border-primary transition-colors">
              <CardHeader>
                <Award className="h-12 w-12 text-secondary mb-4" />
                <CardTitle>Leaderboard Público</CardTitle>
                <CardDescription>
                  Clasificación en vivo con actualización automática y por especies
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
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
              {torneos.map((torneo) => (
                <Card key={torneo.id} className="overflow-hidden">
                  <CardHeader className="bg-gradient-to-br from-primary/10 to-secondary/10">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-2xl mb-2">{torneo.nombre}</CardTitle>
                        <Badge variant="secondary">Activo</Badge>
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
                        <p className="text-sm text-muted-foreground pt-2">
                          {torneo.descripcion}
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3 mt-6">
                      <Button asChild className="flex-1">
                        <Link to="/inscripcion">Inscribirse</Link>
                      </Button>
                      <Button asChild variant="outline" className="flex-1">
                        <Link to="/leaderboard">Ver Resultados</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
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

      {/* Rules Preview */}
      <section className="py-16 bg-background">
        <div className="container max-w-4xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Puntuación Marlin</h2>
            <p className="text-muted-foreground text-lg">Sistema profesional de puntos</p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Award className="h-5 w-5 mr-2 text-secondary" />
                  Liberación
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between items-center py-2 border-b">
                  <span>Marlin Azul</span>
                  <Badge variant="secondary">300 pts</Badge>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span>Marlin Blanco</span>
                  <Badge variant="secondary">100 pts</Badge>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span>TAG (bonificación)</span>
                  <Badge>+10 pts</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Trophy className="h-5 w-5 mr-2 text-warning" />
                  Pesaje
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between items-center py-2 border-b">
                  <span>1 punto por libra</span>
                  <Badge variant="outline">Base</Badge>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span>≥ 350 lb</span>
                  <Badge className="bg-warning">+800 pts</Badge>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span>&gt; 99" y &lt; 350 lb</span>
                  <Badge className="bg-warning">+500 pts</Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="mt-6 border-destructive/50">
            <CardContent className="pt-6">
              <p className="text-sm text-center">
                <strong className="text-destructive">Penalización:</strong> Capturas &lt; 99" no pesan y reciben -100 pts
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
    </Layout>
  );
};

export default Index;
