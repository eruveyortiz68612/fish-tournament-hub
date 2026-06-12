import { useEffect, useState } from "react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Bell, BellOff, Megaphone } from "lucide-react";
import { useAvisos } from "@/hooks/useAvisos";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { AvisoCard } from "@/components/avisos/AvisoCard";
import { toast } from "@/hooks/use-toast";

export default function Avisos() {
  const { avisos, lecturas, reacciones, userId, loading, marcarLeido, toggleReaccion } = useAvisos();
  const push = usePushSubscription();

  const visibles = avisos.filter(a =>
    a.estado === "publicado" &&
    new Date(a.publicar_en) <= new Date() &&
    (!a.expira_en || new Date(a.expira_en) > new Date())
  );

  const handlePushToggle = async () => {
    if (push.subscribed) {
      await push.unsubscribe();
      toast({ title: "Notificaciones desactivadas" });
    } else {
      const r = await push.subscribe();
      if (r.ok) toast({ title: "¡Listo! Recibirás avisos importantes." });
      else toast({ title: "No se pudo activar", description: r.error, variant: "destructive" });
    }
  };

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Megaphone className="h-6 w-6" /> Avisos
          </h1>
        </div>

        {push.supported && (
          <Card className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {push.subscribed ? <Bell className="h-5 w-5 text-primary" /> : <BellOff className="h-5 w-5 text-muted-foreground" />}
              <div>
                <p className="font-medium text-sm">Notificaciones push</p>
                <p className="text-xs text-muted-foreground">
                  {push.permission === "denied"
                    ? "Bloqueadas por el navegador. Ajusta los permisos."
                    : push.subscribed
                      ? "Activadas en este dispositivo"
                      : "Recibe avisos urgentes aunque no tengas la app abierta"}
                </p>
              </div>
            </div>
            <Switch
              checked={push.subscribed}
              onCheckedChange={handlePushToggle}
              disabled={push.loading || push.permission === "denied"}
            />
          </Card>
        )}

        {loading ? (
          <p className="text-center text-muted-foreground py-12">Cargando…</p>
        ) : visibles.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">
            <Megaphone className="h-10 w-10 mx-auto mb-2 opacity-50" />
            <p>No hay avisos por ahora.</p>
          </Card>
        ) : (
          visibles.map(a => (
            <AvisoCard
              key={a.id}
              aviso={a}
              reacciones={reacciones}
              userId={userId}
              leido={lecturas.has(a.id)}
              onVisible={() => marcarLeido(a.id)}
              onReaccion={(e) => toggleReaccion(a.id, e)}
            />
          ))
        )}
      </div>
    </Layout>
  );
}
