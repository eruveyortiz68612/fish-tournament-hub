import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Clock, DollarSign, Calendar } from "lucide-react";
import { format, parseISO, isBefore, addDays } from "date-fns";
import { es } from "date-fns/locale";

interface MarketingAlert {
  type: "post_vencido" | "post_proximo" | "cobro_pendiente";
  title: string;
  description: string;
  severity: "warning" | "error";
  data?: any;
}

export const MarketingAlerts = () => {
  const [alerts, setAlerts] = useState<MarketingAlert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    try {
      const [postsRes, sponsorsRes] = await Promise.all([
        supabase.from("posts").select("*, sponsors(nombre)").neq("estatus", "publicado"),
        supabase.from("sponsors").select("*"),
      ]);

      if (postsRes.error) throw postsRes.error;
      if (sponsorsRes.error) throw sponsorsRes.error;

      const posts = postsRes.data || [];
      const sponsors = sponsorsRes.data || [];
      const now = new Date();
      const newAlerts: MarketingAlert[] = [];

      // Check for overdue posts
      posts.forEach(post => {
        const fechaCompromiso = parseISO(post.fecha_comprometida);
        const sponsorName = (post as any).sponsors?.nombre || "Sponsor";
        
        if (isBefore(fechaCompromiso, now)) {
          newAlerts.push({
            type: "post_vencido",
            title: "Post vencido",
            description: `Post para ${sponsorName} venció el ${format(fechaCompromiso, "dd MMM", { locale: es })}`,
            severity: "error",
            data: post,
          });
        } else if (isBefore(fechaCompromiso, addDays(now, 3))) {
          newAlerts.push({
            type: "post_proximo",
            title: "Post próximo a vencer",
            description: `Post para ${sponsorName} vence el ${format(fechaCompromiso, "dd MMM", { locale: es })}`,
            severity: "warning",
            data: post,
          });
        }
      });

      // Check for unpaid sponsors
      sponsors.forEach(sponsor => {
        const pendiente = (sponsor.monto_comprometido || 0) - (sponsor.cobrado || 0);
        if (pendiente > 0) {
          const porcentajePendiente = (pendiente / sponsor.monto_comprometido) * 100;
          if (porcentajePendiente >= 50) {
            newAlerts.push({
              type: "cobro_pendiente",
              title: "Cobro pendiente",
              description: `${sponsor.nombre} tiene $${(pendiente / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} pendiente (${porcentajePendiente.toFixed(0)}%)`,
              severity: porcentajePendiente >= 75 ? "error" : "warning",
              data: sponsor,
            });
          }
        }
      });

      setAlerts(newAlerts);
    } catch (error) {
      console.error("Error fetching alerts:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading || alerts.length === 0) {
    return null;
  }

  const errorAlerts = alerts.filter(a => a.severity === "error");
  const warningAlerts = alerts.filter(a => a.severity === "warning");

  return (
    <div className="space-y-4 mb-6">
      {errorAlerts.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="flex items-center gap-2">
            Alertas Críticas
            <Badge variant="destructive">{errorAlerts.length}</Badge>
          </AlertTitle>
          <AlertDescription>
            <ul className="mt-2 space-y-1">
              {errorAlerts.slice(0, 5).map((alert, idx) => (
                <li key={idx} className="flex items-center gap-2 text-sm">
                  {alert.type === "post_vencido" && <Clock className="h-3 w-3" />}
                  {alert.type === "cobro_pendiente" && <DollarSign className="h-3 w-3" />}
                  {alert.description}
                </li>
              ))}
              {errorAlerts.length > 5 && (
                <li className="text-sm text-muted-foreground">
                  ...y {errorAlerts.length - 5} más
                </li>
              )}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {warningAlerts.length > 0 && (
        <Alert className="border-warning/50 bg-warning/5">
          <Calendar className="h-4 w-4 text-warning" />
          <AlertTitle className="flex items-center gap-2 text-warning">
            Recordatorios
            <Badge variant="outline" className="border-warning text-warning">
              {warningAlerts.length}
            </Badge>
          </AlertTitle>
          <AlertDescription>
            <ul className="mt-2 space-y-1">
              {warningAlerts.slice(0, 5).map((alert, idx) => (
                <li key={idx} className="flex items-center gap-2 text-sm">
                  {alert.type === "post_proximo" && <Clock className="h-3 w-3" />}
                  {alert.type === "cobro_pendiente" && <DollarSign className="h-3 w-3" />}
                  {alert.description}
                </li>
              ))}
              {warningAlerts.length > 5 && (
                <li className="text-sm text-muted-foreground">
                  ...y {warningAlerts.length - 5} más
                </li>
              )}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};
