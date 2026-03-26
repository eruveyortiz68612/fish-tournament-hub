import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Share } from "lucide-react";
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
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIOSDialog, setShowIOSDialog] = useState(false);

  useEffect(() => {
    // Check if already installed as standalone
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as any).standalone === true;
    setIsStandalone(standalone);

    // Detect iOS
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIsIOS(ios);

    // Listen for the beforeinstallprompt event (Android/Chrome)
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Don't show if already installed
  if (isStandalone) return null;

  // Don't show on desktop (no prompt available and not iOS)
  const isMobile = /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isMobile && !deferredPrompt) return null;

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
      }
    }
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
    </>
  );
};
