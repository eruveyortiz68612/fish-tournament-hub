import { useEffect, useState } from "react";
import { useAnunciosActivos, trackImpresion, useTrackClick } from "@/hooks/useAnunciosActivos";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const SESSION_KEY = "welcome_modal_shown";

export const WelcomeModal = () => {
  const { anuncios } = useAnunciosActivos("modal");
  const [open, setOpen] = useState(false);
  const onClick = useTrackClick();

  useEffect(() => {
    if (!anuncios.length) return;
    const shownIds: string[] = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "[]");
    const first = anuncios.find((a) => !shownIds.includes(a.id));
    if (first) {
      setOpen(true);
      void trackImpresion(first.id);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify([...shownIds, first.id]));
    }
  }, [anuncios]);

  const a = anuncios[0];
  if (!a) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md overflow-hidden p-0">
        {a.imagen_url && (
          <img src={a.imagen_url} alt={a.titulo} className="h-48 w-full object-cover" />
        )}
        <div className="space-y-3 p-6">
          <h3 className="text-xl font-bold">{a.titulo}</h3>
          {a.descripcion && <p className="text-sm text-muted-foreground">{a.descripcion}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cerrar</Button>
            {a.cta_texto && a.cta_url && (
              <Button onClick={() => { onClick(a.id, a.cta_url); setOpen(false); }}>
                {a.cta_texto}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
