import { useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Megaphone, Zap } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import type { Aviso, Reaccion } from "@/hooks/useAvisos";

const EMOJIS = ["👍", "❤️", "🎉", "🐟", "🏆"];

interface Props {
  aviso: Aviso;
  reacciones: Reaccion[];
  userId: string | null;
  leido: boolean;
  onVisible: () => void;
  onReaccion: (emoji: string) => void;
}

export function AvisoCard({ aviso, reacciones, userId, leido, onVisible, onReaccion }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (leido || !ref.current) return;
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { onVisible(); obs.disconnect(); } });
    }, { threshold: 0.5 });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [leido, onVisible]);

  const counts: Record<string, number> = {};
  const mine = new Set<string>();
  reacciones.filter(r => r.aviso_id === aviso.id).forEach(r => {
    counts[r.emoji] = (counts[r.emoji] ?? 0) + 1;
    if (r.user_id === userId) mine.add(r.emoji);
  });

  const PrioIcon = aviso.prioridad === "urgente" ? AlertTriangle : aviso.prioridad === "alta" ? Zap : Megaphone;
  const prioColor =
    aviso.prioridad === "urgente" ? "bg-destructive text-destructive-foreground" :
    aviso.prioridad === "alta" ? "bg-primary text-primary-foreground" :
    "bg-muted text-muted-foreground";

  return (
    <Card ref={ref} className={`p-4 space-y-3 ${!leido ? "border-primary/50 shadow-md" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge className={prioColor}>
            <PrioIcon className="h-3 w-3 mr-1" />
            {aviso.prioridad}
          </Badge>
          {!leido && <span className="h-2 w-2 rounded-full bg-primary" />}
        </div>
        <span className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(aviso.publicar_en), { addSuffix: true, locale: es })}
        </span>
      </div>

      <h3 className="font-bold text-lg leading-tight">{aviso.titulo}</h3>

      {aviso.imagen_url && (
        <img src={aviso.imagen_url} alt={aviso.titulo} className="rounded-md w-full max-h-72 object-cover" loading="lazy" />
      )}

      <p className="text-sm whitespace-pre-wrap text-foreground/90">{aviso.cuerpo}</p>

      {aviso.cta_texto && aviso.cta_url && (
        <Button asChild size="sm">
          <a href={aviso.cta_url} target={aviso.cta_url.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
            {aviso.cta_texto}
          </a>
        </Button>
      )}

      <div className="flex flex-wrap gap-1 pt-1 border-t border-border/50">
        {EMOJIS.map(e => (
          <Button
            key={e}
            variant={mine.has(e) ? "secondary" : "ghost"}
            size="sm"
            className="h-8 px-2 gap-1"
            disabled={!userId}
            onClick={() => onReaccion(e)}
          >
            <span>{e}</span>
            {counts[e] ? <span className="text-xs">{counts[e]}</span> : null}
          </Button>
        ))}
      </div>
    </Card>
  );
}
