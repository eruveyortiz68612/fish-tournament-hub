import { ReactNode, useEffect, useState } from "react";
import mastersLogo from "@/assets/masters-logo.png";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { offlineDB } from "@/lib/offlineDB";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { LogOut, Menu, User, Trophy, FileText, DollarSign, Megaphone, Settings, Users, HelpCircle, X, PiggyBank, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { OfflineBadge } from "@/components/OfflineIndicator";
import { NotificacionesBell } from "@/components/NotificacionesBell";
import { useOffline } from "@/hooks/useOffline";

interface LayoutProps {
  children: ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [hasInscription, setHasInscription] = useState<boolean>(false);
  const [checkingInscription, setCheckingInscription] = useState<boolean>(true);
  const [checkingRoles, setCheckingRoles] = useState<boolean>(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTorneoModalidad, setActiveTorneoModalidad] = useState<string | null>(null);
  const [bootstrapComplete, setBootstrapComplete] = useState(false);
  const [showSkipButton, setShowSkipButton] = useState(false);
  
  const { isOnline, cacheSession, getCachedSession, getCachedProfile, getCachedRoles, clearCachedSession } = useOffline();

  const loadActiveTorneoModalidad = async () => {
    try {
      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000));
      const queryPromise = supabase
        .from("torneos")
        .select("modalidad")
        .eq("activo", true)
        .eq("finalizado", false)
        .limit(1)
        .single();

      const { data } = await Promise.race([queryPromise, timeoutPromise]) as any;
      if (data?.modalidad) {
        setActiveTorneoModalidad(data.modalidad);
        // Cache for offline
        try { await offlineDB.cacheUserData('active_torneo_modalidad', data.modalidad); } catch {}
      } else {
        setActiveTorneoModalidad(null);
      }
    } catch {
      // Offline or timeout — try cache
      try {
        const cached = await offlineDB.getCachedUserData('active_torneo_modalidad');
        setActiveTorneoModalidad(cached ?? null);
      } catch {
        setActiveTorneoModalidad(null);
      }
    }
  };

  const withTimeout = <T,>(promise: Promise<T>, ms: number, fallback: T): Promise<T> =>
    Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);

  const hydrateAuthenticatedUser = async (session: any) => {
    if (!session?.user) return;

    setUser(session.user);
    await cacheSession(session);

    await Promise.allSettled([
      withTimeout(fetchProfile(session.user.id), 4000, undefined),
      withTimeout(fetchRoles(session.user.id), 4000, undefined),
      withTimeout(checkInscription(session.user.id), 4000, undefined),
    ]);
  };

  const loadCachedUserData = async () => {
    try {
      const cachedSession = await getCachedSession();
      if (cachedSession) {
        setUser({ id: cachedSession.userId, email: cachedSession.email });
        
        const cachedProfile = await getCachedProfile(cachedSession.userId);
        if (cachedProfile) setProfile(cachedProfile);
        
        const cachedRoles = await getCachedRoles(cachedSession.userId);
        setRoles(cachedRoles);

        // Restore cached inscription status
        try {
          const cachedInscription = await offlineDB.getCachedUserData(`has_inscription_${cachedSession.userId}`);
          if (cachedInscription !== null) setHasInscription(!!cachedInscription);
        } catch {}
      }
    } catch (e) {
      console.error('Error loading cached user data:', e);
    } finally {
      setCheckingInscription(false);
      setCheckingRoles(false);
    }
  };

  useEffect(() => {
    const skipTimer = setTimeout(() => setShowSkipButton(true), 5000);

    const bootstrapLayout = async () => {
      try {
        await withTimeout((async () => {
          const authPromise = (async () => {
            try {
              const result = await withTimeout(
                supabase.auth.getSession(),
                5000,
                { data: { session: null } } as any
              );
              const session = result?.data?.session;
              if (session?.user) {
                await hydrateAuthenticatedUser(session);
                return true;
              }
            } catch {}
            return false;
          })();

          const [authOk] = await Promise.all([
            authPromise,
            loadActiveTorneoModalidad(),
          ]);

          if (!authOk) {
            await loadCachedUserData();
          }
        })(), 8000, undefined);
      } catch {
        await loadCachedUserData();
      } finally {
        setBootstrapComplete(true);
        clearTimeout(skipTimer);
      }
    };

    void bootstrapLayout();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (session?.user) {
          void hydrateAuthenticatedUser(session);
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
          setProfile(null);
          setRoles([]);
          setHasInscription(false);
          setCheckingInscription(false);
          setCheckingRoles(false);
          void clearCachedSession();
        }
      }
    );

    return () => {
      subscription.unsubscribe();
      clearTimeout(skipTimer);
    };
  }, []);

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .single();
    setProfile(data);
  };

  const fetchRoles = async (userId: string) => {
    setCheckingRoles(true);
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (data) {
      setRoles(data.map(r => r.role));
    }
    setCheckingRoles(false);
  };

  const checkInscription = async (userId: string) => {
    setCheckingInscription(true);
    const { data } = await supabase
      .from("participantes")
      .select("equipo_id, equipos(id, inscripciones(id, estado_pago))")
      .eq("user_id", userId);

    const hasPaidInscription = data?.some(p => {
      const equipos = p.equipos as any;
      return equipos?.inscripciones?.some((i: any) => i.estado_pago === "PAGADO");
    });

    setHasInscription(!!hasPaidInscription);
    setCheckingInscription(false);

    // Cache for offline
    try { await offlineDB.cacheUserData(`has_inscription_${userId}`, !!hasPaidInscription); } catch {}
  };

  const handleSignOut = async () => {
    await clearCachedSession();
    await supabase.auth.signOut();
    toast.success("Sesión cerrada");
    navigate("/auth");
  };

  const hasRole = (role: string) => roles.includes(role);
  
  const isStaffUser = hasRole("ADMIN") || hasRole("JUEZ") || hasRole("FINANZAS") || hasRole("MARKETING");

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const MobileNavLink = ({ to, icon: Icon, children }: { to: string; icon: any; children: React.ReactNode }) => (
    <Link
      to={to}
      className="flex items-center space-x-3 px-4 py-3 text-base font-medium hover:bg-muted rounded-lg transition-colors"
      onClick={closeMobileMenu}
    >
      <Icon className="h-5 w-5 text-primary" />
      <span>{children}</span>
    </Link>
  );

  if (!bootstrapComplete) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <img src={mastersLogo} alt="Masters del Golfo" className="h-20 w-auto mb-6 animate-pulse" />
        <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
        <p className="text-lg font-medium text-foreground">Cargando información...</p>
        <p className="text-sm text-muted-foreground mt-1">Por favor espera un momento</p>
        {showSkipButton && (
          <Button
            variant="outline"
            className="mt-6"
            onClick={async () => {
              await loadCachedUserData();
              setBootstrapComplete(true);
            }}
          >
            Continuar sin conexión
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <img src={mastersLogo} alt="Masters del Golfo" className="h-10 w-auto" />
            <span className="font-heading font-bold text-xl text-primary">
              Masters del Golfo
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-6">
            <Link to="/leaderboard" className="text-sm font-medium hover:text-primary transition-colors">
              <Trophy className="inline h-4 w-4 mr-1" />
              Leaderboard
            </Link>
            {user && activeTorneoModalidad !== 'JUNIOR' && (
              <Link to="/pollas" className="text-sm font-medium hover:text-primary transition-colors">
                <PiggyBank className="inline h-4 w-4 mr-1" />
                Pollas
              </Link>
            )}
            <Link to="/ayuda" className="text-sm font-medium hover:text-primary transition-colors">
              <HelpCircle className="inline h-4 w-4 mr-1" />
              Ayuda
            </Link>
            {!checkingRoles && !checkingInscription && !hasInscription && !isStaffUser && (
              <Link to="/inscripcion" className="text-sm font-medium hover:text-primary transition-colors">
                <FileText className="inline h-4 w-4 mr-1" />
                Inscripción
              </Link>
            )}
            {!checkingRoles && (hasRole("ADMIN") || hasRole("FINANZAS") || hasRole("JUEZ")) && (
              <Link to="/equipos" className="text-sm font-medium hover:text-primary transition-colors">
                <Users className="inline h-4 w-4 mr-1" />
                Equipos
              </Link>
            )}
            {user && !checkingRoles && !isStaffUser && (
              <Link to="/registrar-captura" className="text-sm font-medium hover:text-primary transition-colors">
                <Trophy className="inline h-4 w-4 mr-1" />
                Registrar Captura
              </Link>
            )}
            {!checkingRoles && user && (
              <>
                {(hasRole("JUEZ") || hasRole("OPERACIONES") || hasRole("ADMIN")) && (
                  <Link to="/jueceo" className="text-sm font-medium hover:text-primary transition-colors">
                    <Trophy className="inline h-4 w-4 mr-1" />
                    Jueceo
                  </Link>
                )}
                {(hasRole("FINANZAS") || hasRole("ADMIN")) && (
                  <Link to="/finanzas" className="text-sm font-medium hover:text-primary transition-colors">
                    <DollarSign className="inline h-4 w-4 mr-1" />
                    Finanzas
                  </Link>
                )}
                {(hasRole("MARKETING") || hasRole("ADMIN")) && (
                  <Link to="/marketing" className="text-sm font-medium hover:text-primary transition-colors">
                    <Megaphone className="inline h-4 w-4 mr-1" />
                    Marketing
                  </Link>
                )}
                {hasRole("ADMIN") && (
                  <Link to="/admin" className="text-sm font-medium hover:text-primary transition-colors">
                    <Settings className="inline h-4 w-4 mr-1" />
                    Admin
                  </Link>
                )}
              </>
            )}
          </nav>

          <div className="flex items-center space-x-2">
            {user && <NotificacionesBell />}
            
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild className="md:hidden">
                <Button variant="ghost" size="icon">
                  <Menu className="h-6 w-6" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[300px] sm:w-[350px]">
                <SheetHeader>
                  <SheetTitle className="flex items-center space-x-2">
                    <img src={mastersLogo} alt="Masters del Golfo" className="h-8 w-auto" />
                    <span>Menú</span>
                  </SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col space-y-1 mt-6">
                  <MobileNavLink to="/leaderboard" icon={Trophy}>
                    Leaderboard
                  </MobileNavLink>
                  {user && activeTorneoModalidad !== 'JUNIOR' && (
                    <MobileNavLink to="/pollas" icon={PiggyBank}>
                      Pollas
                    </MobileNavLink>
                  )}
                  <MobileNavLink to="/ayuda" icon={HelpCircle}>
                    Ayuda
                  </MobileNavLink>
                  {!checkingRoles && !checkingInscription && !hasInscription && !isStaffUser && (
                    <MobileNavLink to="/inscripcion" icon={FileText}>
                      Inscripción
                    </MobileNavLink>
                  )}
                  {!checkingRoles && (hasRole("ADMIN") || hasRole("FINANZAS") || hasRole("JUEZ")) && (
                    <MobileNavLink to="/equipos" icon={Users}>
                      Equipos
                    </MobileNavLink>
                  )}
                  {user && !checkingRoles && !isStaffUser && (
                    <MobileNavLink to="/registrar-captura" icon={Trophy}>
                      Registrar Captura
                    </MobileNavLink>
                  )}
                  {!checkingRoles && user && (
                    <>
                      {(hasRole("JUEZ") || hasRole("OPERACIONES") || hasRole("ADMIN")) && (
                        <MobileNavLink to="/jueceo" icon={Trophy}>
                          Jueceo
                        </MobileNavLink>
                      )}
                      {(hasRole("FINANZAS") || hasRole("ADMIN")) && (
                        <MobileNavLink to="/finanzas" icon={DollarSign}>
                          Finanzas
                        </MobileNavLink>
                      )}
                      {(hasRole("MARKETING") || hasRole("ADMIN")) && (
                        <MobileNavLink to="/marketing" icon={Megaphone}>
                          Marketing
                        </MobileNavLink>
                      )}
                      {hasRole("ADMIN") && (
                        <MobileNavLink to="/admin" icon={Settings}>
                          Admin
                        </MobileNavLink>
                      )}
                    </>
                  )}

                  <div className="border-t pt-4 mt-4">
                    {user ? (
                      <>
                        <div className="px-4 py-2 mb-2">
                          <p className="text-sm font-medium">{profile?.nombre || "Usuario"}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        </div>
                        <Button
                          variant="ghost"
                          className="w-full justify-start px-4"
                          onClick={() => { handleSignOut(); closeMobileMenu(); }}
                        >
                          <LogOut className="h-5 w-5 mr-3" />
                          Cerrar Sesión
                        </Button>
                      </>
                    ) : (
                      <Button
                        className="w-full"
                        onClick={() => { navigate("/auth"); closeMobileMenu(); }}
                      >
                        Iniciar Sesión
                      </Button>
                    )}
                  </div>
                </nav>
              </SheetContent>
            </Sheet>

            {/* Desktop User Menu */}
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="hidden md:flex items-center space-x-2">
                    <User className="h-4 w-4" />
                    <span>{profile?.nombre || "Usuario"}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 bg-background z-50">
                  <div className="px-2 py-2">
                    <p className="text-sm font-medium">{profile?.nombre}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  {roles.length > 0 && !checkingRoles && (
                    <>
                      <DropdownMenuSeparator />
                      <div className="px-2 py-1">
                        <p className="text-xs font-medium text-muted-foreground mb-1">Acceso rápido por rol:</p>
                      </div>
                      {roles.includes("ADMIN") && (
                        <DropdownMenuItem onClick={() => navigate("/admin")}>
                          <Settings className="h-4 w-4 mr-2" />
                          <span className="text-sm">Admin</span>
                        </DropdownMenuItem>
                      )}
                      {(roles.includes("JUEZ") || roles.includes("OPERACIONES") || roles.includes("ADMIN")) && (
                        <DropdownMenuItem onClick={() => navigate("/jueceo")}>
                          <Trophy className="h-4 w-4 mr-2" />
                          <span className="text-sm">Jueceo</span>
                        </DropdownMenuItem>
                      )}
                      {(roles.includes("FINANZAS") || roles.includes("ADMIN")) && (
                        <DropdownMenuItem onClick={() => navigate("/finanzas")}>
                          <DollarSign className="h-4 w-4 mr-2" />
                          <span className="text-sm">Finanzas</span>
                        </DropdownMenuItem>
                      )}
                      {(roles.includes("MARKETING") || roles.includes("ADMIN")) && (
                        <DropdownMenuItem onClick={() => navigate("/marketing")}>
                          <Megaphone className="h-4 w-4 mr-2" />
                          <span className="text-sm">Marketing</span>
                        </DropdownMenuItem>
                      )}
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut}>
                    <LogOut className="h-4 w-4 mr-2" />
                    Cerrar Sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button onClick={() => navigate("/auth")} size="sm" className="hidden md:inline-flex">
                Iniciar Sesión
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t py-6 bg-muted/30">
        <div className="container text-center text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} Masters del Golfo. Sistema de gestión integral.</p>
        </div>
      </footer>

      {/* Offline Badge - Floating indicator */}
      <OfflineBadge />
    </div>
  );
};

export default Layout;
