import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, AlertTriangle, CheckCircle, Info } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";

interface Notificacion {
  id: string;
  tipo: string;
  titulo: string;
  mensaje: string;
  leida: boolean;
  created_at: string;
}

export function NotificacionesBell() {
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedNotif, setSelectedNotif] = useState<Notificacion | null>(null);

  const fetchNotificaciones = async () => {
    try {
      const { data, error } = await supabase
        .from("notificaciones")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      setNotificaciones(data || []);
    } catch (error) {
      console.error("Error fetching notifications:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotificaciones();

    // Subscribe to realtime notifications
    const channel = supabase
      .channel("notificaciones-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notificaciones",
        },
        (payload) => {
          setNotificaciones((prev) => [payload.new as Notificacion, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const marcarComoLeida = async (id: string) => {
    try {
      await supabase
        .from("notificaciones")
        .update({ leida: true })
        .eq("id", id);

      setNotificaciones((prev) =>
        prev.map((n) => (n.id === id ? { ...n, leida: true } : n))
      );
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  const marcarTodasComoLeidas = async () => {
    try {
      const unreadIds = notificaciones.filter((n) => !n.leida).map((n) => n.id);
      if (unreadIds.length === 0) return;

      await supabase
        .from("notificaciones")
        .update({ leida: true })
        .in("id", unreadIds);

      setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })));
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  const handleNotifClick = (notif: Notificacion) => {
    if (!notif.leida) {
      marcarComoLeida(notif.id);
    }
    setSelectedNotif(notif);
  };

  const unreadCount = notificaciones.filter((n) => !n.leida).length;

  const getIconForType = (tipo: string) => {
    if (tipo.includes("rechazo")) {
      return <AlertTriangle className="h-4 w-4 text-destructive" />;
    }
    if (tipo.includes("aprobacion") || tipo.includes("exito")) {
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    }
    return <Info className="h-4 w-4 text-blue-500" />;
  };

  const getLargeIconForType = (tipo: string) => {
    if (tipo.includes("rechazo")) {
      return <AlertTriangle className="h-12 w-12 text-destructive" />;
    }
    if (tipo.includes("aprobacion") || tipo.includes("exito")) {
      return <CheckCircle className="h-12 w-12 text-green-500" />;
    }
    return <Info className="h-12 w-12 text-blue-500" />;
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="end">
          <div className="flex items-center justify-between p-3 border-b">
            <h4 className="font-semibold">Notificaciones</h4>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs"
                onClick={marcarTodasComoLeidas}
              >
                Marcar todas como leídas
              </Button>
            )}
          </div>

          <ScrollArea className="h-[300px]">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
              </div>
            ) : notificaciones.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No tienes notificaciones</p>
              </div>
            ) : (
              <div className="divide-y">
                {notificaciones.map((notif) => (
                  <div
                    key={notif.id}
                    className={`p-3 hover:bg-muted/50 transition-colors cursor-pointer ${
                      !notif.leida ? "bg-primary/5" : ""
                    }`}
                    onClick={() => handleNotifClick(notif)}
                  >
                    <div className="flex gap-3">
                      <div className="flex-shrink-0 mt-0.5">
                        {getIconForType(notif.tipo)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-sm truncate">
                            {notif.titulo}
                          </p>
                          {!notif.leida && (
                            <span className="flex-shrink-0 h-2 w-2 rounded-full bg-primary" />
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">
                          {notif.mensaje}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {formatDistanceToNow(new Date(notif.created_at), {
                            addSuffix: true,
                            locale: es,
                          })}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </PopoverContent>
      </Popover>

      {/* Dialog to view full notification */}
      <Dialog open={!!selectedNotif} onOpenChange={(open) => !open && setSelectedNotif(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedNotif && getIconForType(selectedNotif.tipo)}
              {selectedNotif?.titulo}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex justify-center">
              {selectedNotif && getLargeIconForType(selectedNotif.tipo)}
            </div>
            <p className="text-muted-foreground whitespace-pre-wrap">
              {selectedNotif?.mensaje}
            </p>
            <p className="text-xs text-muted-foreground text-center">
              {selectedNotif && formatDistanceToNow(new Date(selectedNotif.created_at), {
                addSuffix: true,
                locale: es,
              })}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}