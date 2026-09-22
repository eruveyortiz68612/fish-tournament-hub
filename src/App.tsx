import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppBootstrapProvider } from "@/context/AppBootstrapContext";
import { UploadQueueProvider } from "@/contexts/UploadQueueContext";
import { UploadProgressBar } from "@/components/captura/UploadProgressBar";
import UpdateAvailableBanner from "@/components/UpdateAvailableBanner";
import ErrorBoundary from "@/components/ErrorBoundary";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Leaderboard from "./pages/Leaderboard";
import Inscripcion from "./pages/Inscripcion";
import InscripcionSuccess from "./pages/InscripcionSuccess";
import InscripcionPendiente from "./pages/InscripcionPendiente";
import VerificarInscripcion from "./pages/VerificarInscripcion";
import MiEquipo from "./pages/MiEquipo";
import RegistrarCaptura from "./pages/RegistrarCaptura";
import Equipos from "./pages/Equipos";
import Finanzas from "./pages/Finanzas";
import Jueceo from "./pages/Jueceo";
import Admin from "./pages/Admin";
import Marketing from "./pages/Marketing";
import Patrocinadores from "./pages/Patrocinadores";
import Premios from "./pages/Premios";
import Ayuda from "./pages/Ayuda";
import Pollas from "./pages/Pollas";
import UpgradeSuccess from "./pages/UpgradeSuccess";
import Reglamento from "./pages/Reglamento";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import Unsubscribe from "./pages/Unsubscribe";
import Privacidad from "./pages/Privacidad";
import Terminos from "./pages/Terminos";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Avisos from "./pages/Avisos";
import AdminAvisos from "./pages/AdminAvisos";
import OAuthConsent from "./pages/OAuthConsent";

const queryClient = new QueryClient();

const App = () => (
  <ErrorBoundary>
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <UpdateAvailableBanner />
        <AppBootstrapProvider>
          <UploadQueueProvider>
          <UploadProgressBar />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/inscripcion" element={<Inscripcion />} />
            <Route path="/inscripcion/success" element={<InscripcionSuccess />} />
            <Route path="/inscripcion-pendiente" element={<InscripcionPendiente />} />
            <Route path="/verificar-inscripcion/:inscripcionId" element={<VerificarInscripcion />} />
            <Route path="/mi-equipo" element={<MiEquipo />} />
            <Route path="/registrar-captura" element={<RegistrarCaptura />} />
            <Route path="/equipos" element={<Equipos />} />
            <Route path="/finanzas" element={<Finanzas />} />
            <Route path="/jueceo" element={<Jueceo />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/marketing" element={<Marketing />} />
            <Route path="/patrocinadores" element={<Patrocinadores />} />
            <Route path="/premios" element={<Premios />} />
            <Route path="/ayuda" element={<Ayuda />} />
            <Route path="/pollas" element={<Pollas />} />
            <Route path="/upgrade-success" element={<UpgradeSuccess />} />
            <Route path="/reglamento" element={<Reglamento />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/unsubscribe" element={<Unsubscribe />} />
            <Route path="/privacidad" element={<Privacidad />} />
            <Route path="/terminos" element={<Terminos />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/avisos" element={<Avisos />} />
            <Route path="/admin/avisos" element={<AdminAvisos />} />
            <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </UploadQueueProvider>
        </AppBootstrapProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
