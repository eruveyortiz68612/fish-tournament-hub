import { ReactNode, useState } from "react";
import mastersLogoColor from "@/assets/masters-logo-color.png";
import { useNavigate, Link } from "react-router-dom";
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
import { LogOut, Menu, User, Trophy, FileText, DollarSign, Megaphone, Settings, Users, HelpCircle, PiggyBank, Handshake, Award, RefreshCw } from "lucide-react";
import { forceReloadAndClearCaches } from "@/lib/appVersion";
import { toast } from "sonner";
import { OfflineBadge } from "@/components/OfflineIndicator";
import { NotificacionesBell } from "@/components/NotificacionesBell";

import { useAppBootstrap } from "@/context/AppBootstrapContext";
import { SponsorStrip } from "@/components/anuncios/SponsorStrip";
import { WelcomeModal } from "@/components/anuncios/WelcomeModal";
import { TestModeBanner } from "@/components/TestModeBanner";

interface LayoutProps {
  children: ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const {
    user,
    profile,
    roles,
    hasInscription,
    torneoModalidad,
    isStaff,
    hasRole,
    signOut,
  } = useAppBootstrap();

  const handleSignOut = async () => {
    await signOut();
    toast.success("Sesión cerrada");
    navigate("/auth");
  };

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const MobileNavLink = ({ to, icon: Icon, children: linkChildren }: { to: string; icon: any; children: React.ReactNode }) => (
    <Link
      to={to}
      className="flex items-center space-x-3 px-4 py-3 text-base font-medium hover:bg-muted rounded-lg transition-colors"
      onClick={closeMobileMenu}
    >
      <Icon className="h-5 w-5 text-primary" />
      <span>{linkChildren}</span>
    </Link>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <img src={mastersLogoColor} alt="Masters del Golfo" className="h-10 w-auto" />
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
            {user && torneoModalidad !== 'JUNIOR' && (
              <Link to="/pollas" className="text-sm font-medium hover:text-primary transition-colors">
                <PiggyBank className="inline h-4 w-4 mr-1" />
                Pollas
              </Link>
            )}
            <Link to="/ayuda" className="text-sm font-medium hover:text-primary transition-colors">
              <HelpCircle className="inline h-4 w-4 mr-1" />
              Ayuda
            </Link>
            <Link to="/avisos" className="text-sm font-medium hover:text-primary transition-colors">
              <Megaphone className="inline h-4 w-4 mr-1" />
              Avisos
            </Link>
            <Link to="/premios" className="text-sm font-medium hover:text-primary transition-colors">
              <Award className="inline h-4 w-4 mr-1" />
              Premios
            </Link>
            <Link to="/patrocinadores" className="text-sm font-medium hover:text-primary transition-colors">
              <Handshake className="inline h-4 w-4 mr-1" />
              Patrocinadores
            </Link>
            {!hasInscription && !isStaff && (
              <Link to="/inscripcion" className="text-sm font-medium hover:text-primary transition-colors">
                <FileText className="inline h-4 w-4 mr-1" />
                Inscripción
              </Link>
            )}
            {(hasRole("ADMIN") || hasRole("FINANZAS") || hasRole("JUEZ") || hasRole("OPERACIONES") || hasRole("MARKETING")) && (
              <Link to="/equipos" className="text-sm font-medium hover:text-primary transition-colors">
                <Users className="inline h-4 w-4 mr-1" />
                Equipos
              </Link>
            )}
            {user && !isStaff && torneoModalidad !== 'SABALO' && (
              <Link to="/registrar-captura" className="text-sm font-medium hover:text-primary transition-colors">
                <Trophy className="inline h-4 w-4 mr-1" />
                Registrar Captura
              </Link>
            )}
            {user && (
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
                    <img src={mastersLogoColor} alt="Masters del Golfo" className="h-8 w-auto" />
                    <span>Menú</span>
                  </SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col space-y-1 mt-6">
                  <MobileNavLink to="/leaderboard" icon={Trophy}>
                    Leaderboard
                  </MobileNavLink>
                  {user && torneoModalidad !== 'JUNIOR' && (
                    <MobileNavLink to="/pollas" icon={PiggyBank}>
                      Pollas
                    </MobileNavLink>
                  )}
                  <MobileNavLink to="/ayuda" icon={HelpCircle}>
                    Ayuda
                  </MobileNavLink>
                  <MobileNavLink to="/avisos" icon={Megaphone}>
                    Avisos
                  </MobileNavLink>
                  <MobileNavLink to="/premios" icon={Award}>
                    Premios
                  </MobileNavLink>
                  <MobileNavLink to="/patrocinadores" icon={Handshake}>
                    Patrocinadores
                  </MobileNavLink>
                  {!hasInscription && !isStaff && (
                    <MobileNavLink to="/inscripcion" icon={FileText}>
                      Inscripción
                    </MobileNavLink>
                  )}
                  {(hasRole("ADMIN") || hasRole("FINANZAS") || hasRole("JUEZ") || hasRole("OPERACIONES") || hasRole("MARKETING")) && (
                    <MobileNavLink to="/equipos" icon={Users}>
                      Equipos
                    </MobileNavLink>
                  )}
                  {user && !isStaff && torneoModalidad !== 'SABALO' && (
                    <MobileNavLink to="/registrar-captura" icon={Trophy}>
                      Registrar Captura
                    </MobileNavLink>
                  )}
                  {user && (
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
                    <Button
                      variant="ghost"
                      className="w-full justify-start px-4"
                      onClick={() => { closeMobileMenu(); forceReloadAndClearCaches(); }}
                    >
                      <RefreshCw className="h-5 w-5 mr-3" />
                      Actualizar app
                    </Button>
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
                  {roles.length > 0 && (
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
                  <DropdownMenuItem onClick={() => forceReloadAndClearCaches()}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Actualizar app
                  </DropdownMenuItem>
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

      <TestModeBanner />

      {/* Main content */}
      <main className="flex-1">
        {children}
      </main>

      {/* Tira de logos de patrocinadores */}
      <SponsorStrip />

      {/* Footer */}
      <footer className="border-t py-6 bg-muted/30">
        <div className="container text-center text-sm text-muted-foreground space-y-2">
          <p>&copy; {new Date().getFullYear()} Masters del Golfo. Sistema de gestión integral.</p>
          <p className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs">
            <Link to="/privacidad" className="hover:text-primary hover:underline">Privacidad</Link>
            <span className="opacity-50">·</span>
            <Link to="/terminos" className="hover:text-primary hover:underline">Términos</Link>
            <span className="opacity-50">·</span>
            <Link to="/privacy" className="hover:text-primary hover:underline">Privacy</Link>
            <span className="opacity-50">·</span>
            <Link to="/terms" className="hover:text-primary hover:underline">Terms</Link>
          </p>
        </div>
      </footer>

      {/* Offline Badge - Floating indicator */}
      <OfflineBadge />

      {/* Modal de bienvenida (1 vez por sesión) */}
      <WelcomeModal />
    </div>
  );
};

export default Layout;
