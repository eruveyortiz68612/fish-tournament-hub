import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Share } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export const InstallAppButton = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isPreviewHost, setIsPreviewHost] = useState(false);
  const [showIOSDialog, setShowIOSDialog] = useState(false);
  const [showAndroidDialog, setShowAndroidDialog] = useState(false);

  useEffect(() => {
    const hostname = window.location.hostname;
    const previewHost =
      hostname.includes("id-preview--") ||
      hostname.includes("lovableproject.com") ||
      hostname.includes("preview");
    setIsPreviewHost(previewHost);

    // Detect iOS
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(ua);
    setIsIOS(ios);
    setIsAndroid(android);

    // Listen for the beforeinstallprompt event (Android/Chrome)
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const installedHandler = () => {
      setDeferredPrompt(null);
      toast.success("La app quedó instalada en este dispositivo.");
    };

    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installedHandler);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installedHandler);
    };
  }, []);

  // Always show the button regardless of standalone mode

  const openPublishedApp = () => {
    window.open("https://torneosmastersdelgolfo.lovable.app", "_blank", "noopener,noreferrer");
  };

  const handleInstall = async () => {
    if (isIOS) {
      setShowIOSDialog(true);
      return;
    }
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
      } else {
        toast.info("La instalación fue cancelada.");
      }
      return;
    }

    if (isAndroid) {
      if (isPreviewHost) {
        setShowAndroidDialog(true);
        return;
      }

      toast.info("Android no mostró el aviso de instalación todavía.", {
        description: "Puede pasar si la app se desinstaló recientemente o si Chrome aún no vuelve a habilitar el prompt.",
      });
      setShowAndroidDialog(true);
      return;
    }

    toast.info("La instalación se hace desde un navegador móvil compatible.");
  };

  return (
    <>
      <Button
        size="lg"
        onClick={handleInstall}
        variant="outline"
        className="bg-white/10 hover:bg-white/20 border-white/30 text-white"
      >
        {isIOS ? <Share className="h-4 w-4 mr-2" /> : <Download className="h-4 w-4 mr-2" />}
        Instalar App
      </Button>

      <Dialog open={showIOSDialog} onOpenChange={setShowIOSDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Instalar en iPhone / iPad</DialogTitle>
            <DialogDescription className="space-y-4 pt-4">
              <p>Para instalar la app en tu dispositivo Apple:</p>
              <ol className="list-decimal list-inside space-y-3 text-left text-foreground">
                <li className="flex items-start gap-2">
                  <span className="font-semibold shrink-0">1.</span>
                  <span>Toca el botón <Share className="inline h-4 w-4 mx-1 text-primary" /> <strong>Compartir</strong> en la barra de Safari</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold shrink-0">2.</span>
                  <span>Desplázate y selecciona <strong>"Agregar a pantalla de inicio"</strong></span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold shrink-0">3.</span>
                  <span>Toca <strong>"Agregar"</strong> en la esquina superior derecha</span>
                </li>
              </ol>
              <p className="text-sm text-muted-foreground pt-2">
                La app aparecerá como un ícono en tu pantalla de inicio.
              </p>
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <Dialog open={showAndroidDialog} onOpenChange={setShowAndroidDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Instalar en Android</DialogTitle>
            <DialogDescription className="space-y-4 pt-4">
              {isPreviewHost ? (
                <>
                  <p>
                    En esta vista de pruebas Android no puede mostrar la instalación nativa. Para instalar la app, abre la versión publicada.
                  </p>
                  <Button onClick={openPublishedApp} className="w-full">
                    Abrir versión instalable
                  </Button>
                </>
              ) : (
                <>
                  <p>
                    Si no apareció el aviso nativo, Chrome puede haber bloqueado temporalmente el prompt después de desinstalar o cancelar una instalación reciente.
                  </p>
                  <ol className="list-decimal list-inside space-y-3 text-left text-foreground">
                    <li>Abre el menú de Chrome.</li>
                    <li>Selecciona <strong>Instalar app</strong> o <strong>Agregar a pantalla principal</strong>.</li>
                    <li>Si no aparece, cierra y vuelve a abrir la página publicada y prueba otra vez.</li>
                  </ol>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </>
  );
};
